import { createReadStream } from "node:fs";
import { rename, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { employerSnapshotSchema } from "../src/lib/employer-snapshot.mjs";
import { MAX_ARCHIVE_BYTES, MAX_SNAPSHOT_BYTES, unpackSnapshot } from "./snapshot-archive.mjs";

const FETCH_TIMEOUT_MS = 30000;
const WORKFLOW = "refresh-internships.yml";
const ARTIFACT = "internradar-public-snapshot";
const STALE_AFTER_MS = 48 * 60 * 60 * 1000;

export function validateEmployerSnapshot(payload) {
  const result = employerSnapshotSchema.safeParse(payload);
  if (!result.success) return result.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
  if (JSON.stringify(payload).toLowerCase().includes("himalayas")) return ["snapshot contains platform-restricted data"];
  if (!result.data.sources?.some((source) => source.outcome === "success" && source.provider !== "weworkremotely")) {
    return ["snapshot needs at least one successful employer source"];
  }
  return [];
}

async function readBounded(stream, maximum) {
  let size = 0;
  const chunks = [];
  for await (const chunk of stream) {
    size += chunk.length;
    if (size > maximum) throw new Error("snapshot download exceeded the size limit");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, size);
}

async function http(url, { headers = {}, redirect = "error", maximum = MAX_SNAPSHOT_BYTES, request = fetch } = {}) {
  const response = await request(url, { headers, redirect, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (response.status === 302 && redirect === "manual") return response.headers.get("location");
  if (!response.ok || !response.body) throw new Error(`snapshot request returned HTTP ${response.status}`);
  if (Number(response.headers.get("content-length")) > maximum) {
    await response.body.cancel();
    throw new Error("snapshot download exceeded the size limit");
  }
  return readBounded(response.body, maximum);
}

export async function downloadLatestArchive({ repo, branch, token, request = fetch }) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo ?? "") || !branch || !token) {
    throw new Error("GitHub artifact mode requires a valid repository, branch, and Actions read token");
  }
  const api = `https://api.github.com/repos/${repo}`;
  const options = { headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${token}` }, request };
  const query = new URLSearchParams({ branch, status: "success", per_page: "1" });
  const { workflow_runs: runs } = JSON.parse(await http(`${api}/actions/workflows/${WORKFLOW}/runs?${query}`, options));
  const run = runs?.[0];
  if (!Number.isSafeInteger(run?.id) || run.head_branch !== branch || run.conclusion !== "success" ||
      run.head_repository?.full_name?.toLowerCase() !== repo.toLowerCase()) {
    throw new Error("no successful refresh found for the configured repository and branch");
  }
  const { artifacts } = JSON.parse(await http(`${api}/actions/runs/${run.id}/artifacts?name=${ARTIFACT}`, options));
  const matches = artifacts?.filter((artifact) => artifact.name === ARTIFACT && artifact.expired === false);
  if (matches?.length !== 1 || !Number.isSafeInteger(matches[0].id) ||
      !Number.isSafeInteger(matches[0].size_in_bytes) || matches[0].size_in_bytes > MAX_ARCHIVE_BYTES) {
    throw new Error("refresh artifact is missing, expired, ambiguous, or too large");
  }
  const location = await http(`${api}/actions/artifacts/${matches[0].id}/zip`, { ...options, redirect: "manual", maximum: MAX_ARCHIVE_BYTES });
  if (Buffer.isBuffer(location)) return location;
  const download = new URL(location || "about:blank");
  if (download.protocol !== "https:" || download.username || download.password || download.port ||
      !(download.hostname.endsWith(".blob.core.windows.net") || download.hostname.endsWith(".actions.githubusercontent.com"))) {
    throw new Error("GitHub returned an unexpected artifact download destination");
  }
  // The signed URL authorizes its own download. The GitHub token stays on api.github.com.
  return http(download, { maximum: MAX_ARCHIVE_BYTES, request });
}

async function fetchLocalOrJson(url, token) {
  if (url.startsWith("file:")) return readBounded(createReadStream(fileURLToPath(url)), MAX_SNAPSHOT_BYTES);
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || parsed.username || parsed.password) throw new Error("snapshot URL must be https or file");
  return http(parsed, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
}

export async function handoff({ snapshotUrl, targetPath, github, baselinePath = targetPath, now = Date.now() }) {
  const input = github ? await downloadLatestArchive(github) : await fetchLocalOrJson(snapshotUrl, process.env.INTERNRADAR_SNAPSHOT_TOKEN);
  const payloadBytes = github || input.subarray(0, 2).toString() === "PK" ? unpackSnapshot(input) : input;
  let payload;
  try {
    payload = JSON.parse(payloadBytes.toString("utf8"));
  } catch {
    throw new Error("snapshot is not valid JSON");
  }
  const errors = validateEmployerSnapshot(payload);
  if (errors.length) throw new Error(`invalid snapshot: ${errors.slice(0, 5).join("; ")}`);

  const generated = Date.parse(payload.generated_at);
  if (generated > now) throw new Error("snapshot is dated in the future");
  if ((github || !snapshotUrl.startsWith("file:")) && now - generated >= STALE_AFTER_MS) {
    throw new Error("snapshot has passed the 48-hour refresh window");
  }
  for (const filename of new Set([targetPath, baselinePath])) {
    try {
      const previous = JSON.parse(await readFile(filename, "utf8"));
      if (generated < Date.parse(previous.generated_at)) throw new Error("snapshot is older than the previous good snapshot");
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }

  const tempPath = `${targetPath}.handoff-${process.pid}.tmp`;
  try {
    await writeFile(tempPath, `${JSON.stringify(payload, null, 2)}\n`, { flag: "wx" });
    await rename(tempPath, targetPath);
  } catch (error) {
    if (error.code !== "EEXIST") await rm(tempPath, { force: true });
    throw error;
  }
  return payload.listings.length;
}

async function main() {
  const snapshotUrl = process.env.INTERNRADAR_SNAPSHOT_URL;
  const repo = process.env.INTERNRADAR_GITHUB_REPOSITORY;
  const baselinePath = path.join(process.cwd(), "data", "internships.json");
  if (!snapshotUrl && !repo) {
    console.log("snapshot-handoff: no remote source configured; using the committed snapshot");
    return;
  }
  try {
    if (snapshotUrl && repo) throw new Error("choose either snapshot URL or GitHub artifact mode");
    const github = repo ? { repo, branch: process.env.INTERNRADAR_GITHUB_BRANCH, token: process.env.INTERNRADAR_SNAPSHOT_TOKEN } : undefined;
    const count = await handoff({ snapshotUrl, github, baselinePath, targetPath: process.env.INTERNRADAR_SNAPSHOT_PATH || baselinePath });
    console.log(`snapshot-handoff: installed ${count} listings from the validated snapshot`);
  } catch (error) {
    console.error(`snapshot-handoff: keeping the previous snapshot: ${error.message}`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
