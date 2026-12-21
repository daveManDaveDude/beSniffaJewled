// Node alone can build the portable file. Sharp optionally gives the gift
// smaller lossless-alpha WebP copies of the original artwork.
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const read=file=>fs.readFileSync(file,'utf8');
const source=read('index.html');
const archive='besniffajewled-site.tar';
async function build() {
  let codec;
  try {codec=require('sharp');} catch {/* PNGs work too. */}
  const images=new Map();
  for(const [,file] of source.matchAll(/src="(assets\/[^"]+\.png)"/g)) {
    const options=file==='assets/gems.png'?{lossless:true}:{quality:94,alphaQuality:100};
    const data=codec?await codec(file).webp(options).toBuffer():fs.readFileSync(file);
    const ext=codec?'webp':'png';
    images.set(file,{data,ext,name:file.replace(/png$/,ext)});
  }
  const page=source
    .replace('href="assets/app-192.png"','href="data:image/png;base64,'+fs.readFileSync('assets/app-192.png').toString('base64')+'"')
    .replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,file)=>'<style>'+read(file)+'</style>')
    .replace(/<script src="([^"]+)"><\/script>/g,(_,file)=>'<script>'+read(file)+'</script>')
    .replace(/src="(assets\/[^"]+\.mp3)"/g,(_,file)=>'src="data:audio/mpeg;base64,'+fs.readFileSync(file).toString('base64')+'"')
    .replace(/src="(assets\/[^"]+\.png)"/g,(_,file)=>{
      const {data,ext}=images.get(file);
      return 'src="data:image/'+ext+';base64,'+data.toString('base64')+'"';
    });
  // An Android-only build leaves both the standalone gift and website untouched.
  if (process.argv.includes('--android')) {
    await require('./android/build.cjs')(page,process.argv.slice(2));
    if (!process.argv.includes('--site')) return;
  }
  fs.writeFileSync('beSinffaJewled.html',page);
  console.log('Built beSinffaJewled.html with '+(codec?'WebP':'PNG')+' artwork.');
  if(process.argv.includes('--site')) bundle(images);
}

function bundle(images) {
  // Keep the existing site's project configuration and source PNGs intact.
  // Only the files needed at runtime are copied into the portable archive.
  const dist='site-publish/dist';
  fs.mkdirSync('work',{recursive:true});
  const out=fs.mkdtempSync('work/website-');
  const write=(where,file,data)=>{
    const dest=path.join(where,file);
    fs.mkdirSync(path.dirname(dest),{recursive:true});
    fs.writeFileSync(dest,data);
  };
  const resources=new Set();
  const put=(file,data)=>{
    write(dist,file,data);
    write(path.join(out,'dist'),file,data);
    const link=file+'?v='+createHash('sha256').update(data).digest('hex').slice(0,10);
    resources.add(link);
    return link;
  };
  const icons=[192,512].map(n=>{
    const file='assets/app-'+n+'.png';
    return {src:put(file,fs.readFileSync(file)),sizes:n+'x'+n,type:'image/png',purpose:'any'};
  });
  const manifest=put('game.webmanifest',JSON.stringify({
    name:"Rotunda's Rush",short_name:"Rotunda's Rush",description:"beSniffaJewled presents Rotunda's Rush",
    lang:'en-GB',start_url:'./',scope:'./',display:'standalone',
    background_color:'#080f2b',theme_color:'#0b1438',icons
  },null,2));
  const shell=source.replace(/(href|src)="((?:assets|src)\/[^"]+)"/g,(_,attr,file)=>{
    const image=images.get(file);
    return attr+'="'+put(image?.name || file,image?.data || fs.readFileSync(file))+'"';
  }).replace('</head>',
    '  <link rel="manifest" href="'+manifest+'">\n'+
    '  <link rel="apple-touch-icon" href="'+icons[0].src+'">\n'+
    '  <meta name="mobile-web-app-capable" content="yes">\n</head>');
  // A separate URL reaches the latest game even through older workers
  // that still serve a cached copy of the home page. Keep SVG fragment
  // links local to the document and share the same versioned game files.
  const personal=shell.replace('<html lang="en-GB">','<html lang="en-GB" data-start="pipsniff">')
    .replace(/(href|src)="((?:assets\/|src\/|game\.webmanifest\?)[^"]+)"/g,'$1="../$2"');
  const offline=read('src/offline.js'), updates=read('src/updates.js');
  const version=createHash('sha256').update(shell).update(personal).update(updates).update(offline).digest('hex').slice(0,16);
  const page=(base,relative)=>base.replace('</body>',()=>
    '  <script>\n'+updates+'\nwatchForUpdates("'+relative+'worker.js","'+version+'");\n  </script>\n</body>');
  const worker='const REVISION='+JSON.stringify(version)+';\nconst ASSETS='+JSON.stringify([...resources])+';\n'+offline;
  for(const root of [dist,path.join(out,'dist')]) {
    write(root,'index.html',page(shell,'./'));
    write(root,'pipsniff/index.html',page(personal,'../'));
    write(root,'worker.js',worker);
  }
  fs.copyFileSync('assets/ARTWORK.md',dist+'/assets/ARTWORK.md');
  const notes=read('assets/ARTWORK.md').replace(/\]\(([^/]+\.png)\)/g,(_,file)=>
    ']('+path.basename(images.get('assets/'+file)?.name || file)+')');
  write(path.join(out,'dist'),'assets/ARTWORK.md',notes);

  // The host's static root differs between the local project and its tar.
  // Reuse only the original archive's JSON, never repository internals.
  const old='previous/'+archive;
  const config='dist/.openai/hosting.json';
  if(fs.existsSync(old)) {
    const bytes=execFileSync('tar',['-xOf',old,config],{windowsHide:true});
    JSON.parse(bytes.toString());
    write(out,config,bytes);
  }
  const packed=path.join(out,archive);
  execFileSync('tar',['-cf',packed,'-C',out,'dist'],{windowsHide:true});
  fs.copyFileSync(packed,archive);
  console.log('Built '+dist+' and '+archive+' locally.');
}
build().catch(e=>{console.error(e);process.exitCode=1;});
