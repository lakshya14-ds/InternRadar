import { crc32, inflateRawSync } from "node:zlib";

export const MAX_ARCHIVE_BYTES = 6 * 1024 * 1024;
export const MAX_SNAPSHOT_BYTES = 12 * 1024 * 1024;

// The refresh workflow uploads exactly one file. Read it in memory without
// extracting paths or accepting multi-file archives.
export function unpackSnapshot(archive) {
  const invalid = () => { throw new Error("invalid internships artifact ZIP"); };
  if (archive.length < 22 || archive.length > MAX_ARCHIVE_BYTES) invalid();
  const end = archive.length - 22;
  if (archive.readUInt32LE(end) !== 0x06054b50 ||
      archive.readUInt32LE(end + 4) !== 0 ||
      archive.readUInt16LE(end + 8) !== 1 || archive.readUInt16LE(end + 10) !== 1 ||
      archive.readUInt16LE(end + 20) !== 0) invalid();

  const central = archive.readUInt32LE(end + 16);
  if (central < 30 || central + 46 > end ||
      central + archive.readUInt32LE(end + 12) !== end ||
      archive.readUInt32LE(central) !== 0x02014b50) invalid();

  const flags = archive.readUInt16LE(central + 8);
  const method = archive.readUInt16LE(central + 10);
  const compressed = archive.readUInt32LE(central + 20);
  const expanded = archive.readUInt32LE(central + 24);
  if (expanded > MAX_SNAPSHOT_BYTES) throw new Error("snapshot exceeded the extracted size limit");
  const filename = archive.subarray(central + 46, central + 46 + archive.readUInt16LE(central + 28));
  if ((flags & ~0x80e) || ![0, 8].includes(method) ||
      archive.readUInt16LE(central + 34) !== 0 ||
      archive.readUInt32LE(central + 42) !== 0 ||
      !filename.equals(Buffer.from("internships.json")) ||
      central + 46 + filename.length + archive.readUInt16LE(central + 30) + archive.readUInt16LE(central + 32) !== end ||
      archive.readUInt32LE(0) !== 0x04034b50 ||
      archive.readUInt16LE(6) !== flags || archive.readUInt16LE(8) !== method ||
      archive.readUInt16LE(26) !== filename.length ||
      !archive.subarray(30, 30 + filename.length).equals(filename)) invalid();

  const start = 30 + filename.length + archive.readUInt16LE(28);
  if (start + compressed > central || (method === 0 && compressed !== expanded)) invalid();
  const data = archive.subarray(start, start + compressed);
  let output;
  try {
    output = method === 0 ? data : inflateRawSync(data, { maxOutputLength: MAX_SNAPSHOT_BYTES });
  } catch {
    return invalid();
  }
  if (output.length !== expanded || crc32(output) !== archive.readUInt32LE(central + 16)) invalid();
  return output;
}
