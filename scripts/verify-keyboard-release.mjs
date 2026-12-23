import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

// Compare the actual Pages artifact, not a separate rebuild, with production.
// Hashed entry and chunk files cover the native receiver and its dependencies.
const root = 'dist';
const url = 'https://southernadd-cmyk.github.io/deadsignal/';
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const manifest = JSON.parse(await readFile(join(root,'hub.config.json'),'utf8'));
assert.equal(manifest.keyboardNavigation,1);
assert.equal(manifest.profileSaves,1);
assert.equal(manifest.standalone,true);
assert.deepEqual(manifest.hubs,{switch:true,benny:false});
const build = (await readdir(join(root,'build'),{recursive:true,withFileTypes:true}))
  .filter(entry=>entry.isFile() && /\.(js|css)$/.test(entry.name))
  .map(entry=>join(entry.parentPath,entry.name).replace(/^dist\//,''));
assert.ok(build.some(path=>path.endsWith('.js')),'missing bundled game');
assert.ok(build.some(path=>path.endsWith('.css')),'missing bundled styles');
const files = ['hub.config.json','index.html','vendor/narbe-choice-voice.js',...build];
const expected = Object.fromEntries(await Promise.all(files.map(async file=>[file,digest(await readFile(join(root,file)))])));

if(process.argv.includes('--built-only')){
  console.log('Verified complete built keyboard release inventory ('+files.length+' files).');
  process.exit(0);
}

let pending=files;
const deadline=Date.now()+300000;
for(let attempt=1;Date.now()<deadline;attempt++){
  const result=await Promise.all(files.map(async file=>{
    try {
      const address=new URL(file,url);
      address.searchParams.set('release',process.env.GITHUB_SHA||'manual');
      address.searchParams.set('probe',String(attempt));
      const response=await fetch(address,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
      if(!response.ok)return file+': HTTP '+response.status;
      return digest(Buffer.from(await response.arrayBuffer()))===expected[file]?null:file+': different published build';
    } catch(error){return file+': '+error.message}
  }));
  pending=result.filter(Boolean);
  if(!pending.length){
    console.log('Published Dead Signal manifest, entry, bundled code/styles and vendor match the exact Pages artifact.');
    break;
  }
  console.log('Waiting for publish:',pending.join('; '));
  await delay(10000);
}
assert.deepEqual(pending,[],'Published Dead Signal release did not converge');
