// Prepare an independent Worker tree for the existing public game.
// Reads the Site manifest, never changes the Site checkout. The local
// browser build remains usable as the standalone offline game.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const site=process.argv[2];
if(!site) throw Error('Pass the existing Site checkout directory');
const source=path.resolve(site);
const readJson=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const config=readJson(path.join(source,'.openai/hosting.json'));
if(!config.project_id || (config.d1 && config.d1!=='DB')) throw Error('Check the Site identity and existing database binding.');
delete config.static;
config.d1='DB';
const stage=fs.mkdtempSync('work/hosted-');
const dist=path.join(stage,'dist');
const client=path.join(dist,'client');
const metadata=path.join(dist,'.openai');
const host=path.join(stage,'.openai');
const migration=path.join(stage,'drizzle');
const copy=(a,b)=>fs.cpSync(a,b,{recursive:true});
const manifest=JSON.stringify(config,null,2)+'\n';
for(const dir of [metadata,host,path.join(dist,'server')])fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(path.join(host,'hosting.json'),manifest);
fs.writeFileSync(path.join(metadata,'hosting.json'),manifest);
copy('site-publish/dist',client);
// Include the original PNGs in the project as well as compressed game art.
// The game itself and its offline cache only load the versioned files.
const art=path.join(client,'assets');
const oldDir=path.join(source,'dist',...(fs.existsSync(path.join(source,'dist/client/index.html'))?['client']:[]));
for(const existing of [path.join(oldDir,'assets'),'assets']) {
  for(const item of fs.readdirSync(existing)) {
    if(!item.endsWith('.png'))continue;
    const before=path.join(existing,item),after=path.join(art,item);
    if(fs.existsSync(after)) assert.ok(fs.readFileSync(before).equals(fs.readFileSync(after)),item+' changed');
    else fs.copyFileSync(before,after);
  }
}
copy('drizzle',migration);
copy('drizzle',path.join(metadata,'drizzle'));
fs.copyFileSync('server/worker.mjs',path.join(dist,'server/index.js'));
for(const file of ['index.html','pipsniff/index.html','worker.js','game.webmanifest']) {
  assert.ok(fs.readFileSync(path.join(client,file)).equals(fs.readFileSync(path.join('site-publish/dist',file))));
}
for(const f of fs.readdirSync(dist,{recursive:true})) {
  if(/(^|[\\/])(?:\.git|AGENTS\.md|node_modules|\.env)|\.(?:pem|dpapi|p12|key|apk|ps1)$/i.test(f)) throw Error(f);
}
console.log(stage);
