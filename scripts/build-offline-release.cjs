/* Generate the verified runtime package only after Vite has built its published
 * release. Retain original online assets, sourcemaps and promo art in dist;
 * they do not have to be downloaded to play offline. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const site=path.resolve(process.argv[2]||'dist');
function files(dir){
 return fs.readdirSync(path.join(site,dir),{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(dir+'/'+e.name):[dir+'/'+e.name]);
}
const build=files('build').filter(p=>!p.endsWith('.map'));
const bundle=build.filter(p=>/\.(?:js|css)$/.test(p)).map(p=>fs.readFileSync(path.join(site,p),'utf8')).join('\n');
const art=files('assets').filter(p=>/\.png$/.test(p)&&bundle.includes(p.slice('assets/'.length)));
// Artwork paths in the engine and content packs are literal, including the
// cinematic fallback art. Public app icon and catalogue cover are referenced
// by index/Hub metadata rather than the JS bundle. Audio IDs are constructed
// at runtime: include both OGG and MP3 fallback formats, plus WAV cues.
const audio=files('assets/audio').filter(p=>/\.(?:ogg|mp3|wav)$/.test(p));
const roots=['index.html','hub.config.json','LICENSE','CREDITS.md','THREE-LICENSE.txt','assets/branding/app_icon.png','assets/branding/itch_cover.png','vendor/narbe-choice-voice.js','vendor/narbe-graphics-quality.js',...build,...art,...audio];
// Fail the build if an authored literal artwork reference has no real file.
// Ignore source maps and non-file regex/DOM descriptions.
for(const m of bundle.matchAll(/(?:assets\/)?((?:events|portraits|backgrounds|branding|ships|icons|fx|rooms|textures)\/[a-zA-Z0-9_-]+\.png)/g)){
 if(!fs.existsSync(path.join(site,'assets',m[1])))throw Error('Missing runtime art '+m[1]);
}
const run=spawnSync(process.execPath,[path.join(__dirname,'generate-offline-manifest.cjs'),site,'deadsignal',...roots],{stdio:'inherit'});
if(run.error)throw run.error;
if(run.status!==0)process.exit(run.status??1);
