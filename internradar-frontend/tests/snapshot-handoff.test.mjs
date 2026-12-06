import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";
import { crc32, deflateRawSync } from "node:zlib";
import { downloadLatestArchive, handoff, validateEmployerSnapshot } from "../scripts/snapshot-handoff.mjs";
import { MAX_SNAPSHOT_BYTES, unpackSnapshot } from "../scripts/snapshot-archive.mjs";

const NOW = "2026-12-06T10:00:00.000Z";

function listing(overrides = {}) {
  return {
    id: "a".repeat(32),
    provider: "greenhouse",
    board: "fixture",
    posting_id: "421",
    title: "Data Science Intern",
    employer: "Test employer",
    location: "Bengaluru, India",
    work_mode: null, stipend: null, compensation: null, eligibility: null, posted_at: null, deadline: null,
    final_destination: "https://job-boards.greenhouse.io/fixture/jobs/421?gh_jid=421",
    last_verified_at: NOW,
    application_status: "open",
    verification_status: "verified",
    ...overrides,
  };
}

function snapshot(listings) {
  return {
    version: 1,
    generated_at: NOW,
    sources: [{
      provider: "greenhouse", board: "fixture", employer: "Test employer", outcome: "success",
      checked_at: NOW, last_success_at: NOW, fetched: 1, accepted: 1, rejections: {}, error: null,
    }],
    listings,
  };
}

test("the handoff validator accepts a good snapshot and rejects bad ones", () => {
  assert.deepEqual(validateEmployerSnapshot(snapshot([listing()]), "test.json"), []);
  assert.ok(validateEmployerSnapshot(snapshot([listing(), listing()]), "t").some((e) => e.includes("Duplicate")));
  assert.ok(validateEmployerSnapshot(snapshot([listing({ final_destination: "http://x.test/y" })]), "t").length > 0);
  assert.ok(validateEmployerSnapshot(snapshot([listing({ last_verified_at: "2026-12-07T10:00:00.000Z" })]), "t").length > 0);
  assert.ok(validateEmployerSnapshot(snapshot([listing({ provider: "himalayas" })]), "t").length > 0);
  assert.ok(validateEmployerSnapshot(snapshot([listing({ title: "x via Himalayas" })]), "t").some((e) => e.includes("platform-restricted")));
  assert.ok(validateEmployerSnapshot({ version: 2, generated_at: NOW, listings: [] }, "t").length > 0);
});

test("a refreshed fixture snapshot installs and a failed refresh keeps the previous file", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "snapshot-handoff-"));
  const target = path.join(dir, "internships.json");
  const previous = snapshot([listing({ id: "b".repeat(32) })]);
  writeFileSync(target, JSON.stringify(previous));
  const fresh = snapshot([listing({ id: "c".repeat(32) })]);
  const freshFile = path.join(dir, "fresh.zip");
  writeFileSync(freshFile, artifactZip(JSON.stringify(fresh)));
  const count = await handoff({ snapshotUrl: pathToFileURL(freshFile).toString(), targetPath: target });
  assert.equal(count, 1);
  assert.equal(JSON.parse(readFileSync(target, "utf8")).listings[0].id, "c".repeat(32));

  const olderFile = path.join(dir, "older.zip");
  writeFileSync(olderFile, artifactZip(JSON.stringify({ ...previous, generated_at: "2026-12-05T10:00:00Z", listings: [] })));
  await assert.rejects(handoff({ snapshotUrl: pathToFileURL(olderFile).toString(), targetPath: target }), /older/);
  assert.equal(JSON.parse(readFileSync(target, "utf8")).listings[0].id, "c".repeat(32));

  const corruptFile = path.join(dir, "corrupt.json");
  writeFileSync(corruptFile, "{not json");
  await assert.rejects(handoff({ snapshotUrl: pathToFileURL(corruptFile).toString(), targetPath: target }));
  assert.equal(JSON.parse(readFileSync(target, "utf8")).listings[0].id, "c".repeat(32));
  assert.equal(
    (await import("node:fs/promises").then((fs) => fs.readdir(dir))).filter((name) => name.includes("handoff")).length,
    0,
  );
});

function artifactZip(text, filename = "internships.json", declaredSize) {
  const name = Buffer.from(filename);
  const plain = Buffer.from(text);
  const compressed = deflateRawSync(plain);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50);
  local.writeUInt16LE(8, 8);
  local.writeUInt16LE(name.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50);
  central.writeUInt16LE(8, 10);
  central.writeUInt32LE(crc32(plain), 16);
  central.writeUInt32LE(compressed.length, 20);
  central.writeUInt32LE(declaredSize ?? plain.length, 24);
  central.writeUInt16LE(name.length, 28);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(1, 8);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(central.length + name.length, 12);
  end.writeUInt32LE(local.length + name.length + compressed.length, 16);
  return Buffer.concat([local, name, compressed, central, name, end]);
}

test("artifact rejects unexpected entries, corruption and oversized extraction", () => {
  assert.throws(() => unpackSnapshot(artifactZip("{}", "../internships.json")), /invalid/);
  assert.throws(() => unpackSnapshot(artifactZip("{}", "internships.json", MAX_SNAPSHOT_BYTES + 1)), /extracted size/);
  const archive = artifactZip("{}");
  const broken = Buffer.from(archive);
  broken[broken.readUInt32LE(broken.length - 6) + 16] ^= 1;
  assert.throws(() => unpackSnapshot(broken), /invalid/);
  assert.equal(unpackSnapshot(archive).toString(), "{}");
});

test("GitHub artifact mode selects the successful branch run and keeps its token off the signed URL", async () => {
  const archive = artifactZip("{}");
  let calls = 0;
  const request = async (url, options) => {
    calls++;
    if (calls < 4) assert.equal(options.headers.Authorization, "Bearer fake-token");
    if (calls === 1) {
      assert.match(url, /refresh-internships.yml\/runs\?branch=main&status=success/);
      return Response.json({ workflow_runs: [{ id: 10, head_branch: "main", conclusion: "success", head_repository: { full_name: "owner/repo" } }] });
    }
    if (calls === 2) {
      assert.match(url, /runs\/10\/artifacts/);
      return Response.json({ artifacts: [{ id: 11, name: "internradar-public-snapshot", expired: false, size_in_bytes: archive.length }] });
    }
    if (calls === 3) {
      assert.match(url, /artifacts\/11\/zip$/);
      return new Response(null, { status: 302, headers: { Location: "https://fixture.blob.core.windows.net/archive?sig=fake" } });
    }
    assert.equal(options.headers.Authorization, undefined);
    assert.equal(String(url), "https://fixture.blob.core.windows.net/archive?sig=fake");
    return new Response(archive);
  };
  assert.deepEqual(await downloadLatestArchive({ repo: "owner/repo", branch: "main", token: "fake-token", request }), archive);
  assert.equal(calls, 4);
});
