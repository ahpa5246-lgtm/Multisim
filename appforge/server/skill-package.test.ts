import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSkillArchive } from './skill-package.ts';

function crc32(data:Buffer){
  let crc=0xffffffff;
  for(const byte of data){crc^=byte;for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
  return (crc^0xffffffff)>>>0;
}
function entries(zip:Buffer){
  const end=zip.length-22;
  assert.equal(zip.readUInt32LE(end),0x06054b50);
  const count=zip.readUInt16LE(end+10),offset=zip.readUInt32LE(end+16);
  const out=new Map<string,Buffer>();let p=offset;
  for(let i=0;i<count;i++){
    assert.equal(zip.readUInt32LE(p),0x02014b50);
    const crc=zip.readUInt32LE(p+16),size=zip.readUInt32LE(p+24);
    const nameLength=zip.readUInt16LE(p+28),extra=zip.readUInt16LE(p+30),comment=zip.readUInt16LE(p+32),local=zip.readUInt32LE(p+42);
    const name=zip.subarray(p+46,p+46+nameLength).toString('utf8');
    assert.equal(zip.readUInt32LE(local),0x04034b50);
    const localName=zip.readUInt16LE(local+26),localExtra=zip.readUInt16LE(local+28);
    const dataOffset=local+30+localName+localExtra;
    const data=zip.subarray(dataOffset,dataOffset+size);
    assert.equal(zip.readUInt16LE(p+10),0);
    assert.equal(crc32(data),crc);
    assert.equal(zip.readUInt32LE(local+14),crc);
    out.set(name,data);
    p+=46+nameLength+extra+comment;
  }
  assert.equal(p,offset+zip.readUInt32LE(end+12));
  return out;
}

test('downloadable website skill is a complete, internally consistent ZIP package', async () => {
  const archive=await createSkillArchive();
  assert.equal(archive.readUInt32LE(0),0x04034b50);
  const files=entries(archive);
  const required=[
    'appforge-website-replication/SKILL.md',
    'appforge-website-replication/README.md',
    'appforge-website-replication/references/tool-catalog.md',
    'appforge-website-replication/references/workflow.md',
    'appforge-website-replication/references/upstream-tool-index.md',
    'appforge-website-replication/LICENSE-Craft-Anything-MIT',
    'appforge-website-replication/ATTRIBUTION.md',
    'appforge-website-replication/scripts/audit-site.mjs'
  ];
  for(const name of required)assert.ok(files.has(name),name);
  const skill=files.get(required[0])!.toString('utf8');
  assert.match(skill,/^---\nname: appforge-website-replication\n/);
  assert.ok(files.size>=14);
  assert.ok(archive.length>20000);
});
