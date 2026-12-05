import {test} from 'node:test';
import assert from 'node:assert/strict';
import {deflateRawSync} from 'node:zlib';
import {githubWebsiteRunner,unzipCapture} from './website-github.ts';

function crc32(data:Buffer){
  let crc=0xffffffff;
  for(const byte of data){crc^=byte;for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
  return (crc^0xffffffff)>>>0;
}
function makeZip(text:string,method:0|8=0,corruptCrc=false){
  const name=Buffer.from('capture.json'),data=Buffer.from(text),compressed=method===0?data:deflateRawSync(data);
  const crc=(crc32(data)+(corruptCrc?1:0))>>>0;
  const local=Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50,0);local.writeUInt16LE(20,4);local.writeUInt16LE(0x0800,6);local.writeUInt16LE(method,8);
  local.writeUInt32LE(crc,14);local.writeUInt32LE(compressed.length,18);local.writeUInt32LE(data.length,22);
  local.writeUInt16LE(name.length,26);local.writeUInt16LE(0,28);
  const central=Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50,0);central.writeUInt16LE(0x0314,4);central.writeUInt16LE(20,6);
  central.writeUInt16LE(0x0800,8);central.writeUInt16LE(method,10);central.writeUInt32LE(crc,16);
  central.writeUInt32LE(compressed.length,20);central.writeUInt32LE(data.length,24);
  central.writeUInt16LE(name.length,28);central.writeUInt16LE(0,30);central.writeUInt16LE(0,32);
  central.writeUInt16LE(0,34);central.writeUInt32LE(0,42);
  const directoryOffset=local.length+name.length+compressed.length;
  const directorySize=central.length+name.length;
  const end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);
  end.writeUInt16LE(1,8);end.writeUInt16LE(1,10);end.writeUInt32LE(directorySize,12);
  end.writeUInt32LE(directoryOffset,16);end.writeUInt16LE(0,20);
  return Buffer.concat([local,name,compressed,central,name,end]);
}

test('capture ZIP parser accepts stored and deflated payloads and validates CRC',()=>{
  const payload=JSON.stringify({kind:'website-study',target:'https://example.com'});
  assert.equal(unzipCapture(makeZip(payload,0)).toString(),payload);
  assert.equal(unzipCapture(makeZip(payload,8)).toString(),payload);
  assert.throws(()=>unzipCapture(makeZip(payload,8,true)),/CRC/);
  const wrongName=makeZip(payload);
  wrongName[30]='x'.charCodeAt(0);
  assert.throws(()=>unzipCapture(wrongName),/capture.json|local capture/);
});

test('temporary public capture branch is deleted even when polling times out',async()=>{
  const calls:{method:string;path:string}[]=[];
  const send:typeof fetch=async(input,init)=>{
    const url=new URL(String(input)),method=init?.method??'GET';
    calls.push({method,path:url.pathname});
    if(method==='GET'&&url.pathname.endsWith('/git/ref/heads/appforge/experimental-development'))
      return new Response(JSON.stringify({object:{sha:'base-sha'}}),{status:200});
    if(method==='GET'&&url.pathname.endsWith('/git/commits/base-sha'))
      return new Response(JSON.stringify({tree:{sha:'base-tree'}}),{status:200});
    if(method==='POST'&&url.pathname.endsWith('/git/trees'))
      return new Response(JSON.stringify({sha:'new-tree'}),{status:200});
    if(method==='POST'&&url.pathname.endsWith('/git/commits'))
      return new Response(JSON.stringify({sha:'new-commit'}),{status:200});
    if(method==='POST'&&url.pathname.endsWith('/git/refs'))
      return new Response(JSON.stringify({ref:'created'}),{status:201});
    if(method==='DELETE'&&url.pathname.includes('/git/refs/heads/appforge/website-capture/'))
      return new Response(null,{status:204});
    throw new Error('Unexpected mocked GitHub request: '+method+' '+url.pathname);
  };
  const run=githubWebsiteRunner('test-token',send,async()=>{},0);
  await assert.rejects(run({url:'https://example.com',single:true,states:false}),/did not finish/);
  assert.ok(calls.some(c=>c.method==='DELETE'&&c.path.includes('/git/refs/heads/appforge/website-capture/')));
});
