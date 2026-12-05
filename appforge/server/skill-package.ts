import { readdir, readFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

type PackageFile = { name: Buffer; data: Buffer; crc: number; localOffset: number };

const root = fileURLToPath(new URL('../skills/appforge-website-replication/', import.meta.url));
const packageName = 'appforge-website-replication';

function crc32(data: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function stamp(date: Date) {
  const year = Math.max(1980, Math.min(2107, date.getFullYear()));
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
    day: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

async function collect(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isSymbolicLink()) throw Error('Skill package cannot contain symbolic links.');
    if (entry.isDirectory()) files.push(...await collect(path));
    else if (entry.isFile()) files.push(path);
  }
  return files;
}

export async function createSkillArchive(): Promise<Buffer> {
  const paths = (await collect(root)).sort();
  const required = ['SKILL.md', 'README.md', 'ATTRIBUTION.md', 'LICENSE-Craft-Anything-MIT', 'references/tool-catalog.md', 'references/upstream-tool-index.md'];
  for (const name of required) {
    if (!paths.some(path => relative(root, path).split(sep).join('/') === name)) {
      throw Error('Skill package is incomplete: ' + name);
    }
  }

  const files: PackageFile[] = [];
  let totalBytes = 0;
  for (const path of paths) {
    const data = await readFile(path);
    totalBytes += data.length;
    if (totalBytes > 2 * 1024 * 1024) throw Error('Skill package exceeds 2 MiB.');
    const name = Buffer.from(packageName + '/' + relative(root, path).split(sep).join('/'), 'utf8');
    files.push({ name, data, crc: crc32(data), localOffset: 0 });
  }
  if (files.length > 0xffff) throw Error('Too many files in skill package.');

  const now = stamp(new Date());
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let localOffset = 0;

  for (const file of files) {
    file.localOffset = localOffset;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt16LE(now.time, 10);
    local.writeUInt16LE(now.day, 12);
    local.writeUInt32LE(file.crc, 14);
    local.writeUInt32LE(file.data.length, 18);
    local.writeUInt32LE(file.data.length, 22);
    local.writeUInt16LE(file.name.length, 26);
    local.writeUInt16LE(0, 28);
    localParts.push(local, file.name, file.data);
    localOffset += local.length + file.name.length + file.data.length;

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(0x0314, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(now.time, 12);
    central.writeUInt16LE(now.day, 14);
    central.writeUInt32LE(file.crc, 16);
    central.writeUInt32LE(file.data.length, 20);
    central.writeUInt32LE(file.data.length, 24);
    central.writeUInt16LE(file.name.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE((0o100644 << 16) >>> 0, 38);
    central.writeUInt32LE(file.localOffset, 42);
    centralParts.push(central, file.name);
  }

  const centralDirectory = Buffer.concat(centralParts);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralDirectory.length, 12);
  end.writeUInt32LE(localOffset, 16);
  end.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDirectory, end]);
}
