// Keep the present easy to share. Node is needed only to rebuild it.
const fs = require('node:fs');
const read = file => fs.readFileSync(file,'utf8');
async function build() {
  let codec;
  try { codec = require('sharp'); } catch { /* Uncompressed PNGs also work. */ }
  const files = new Map();
  for (const [,file] of read('index.html').matchAll(/src="(assets\/[^"]+\.png)"/g)) {
    const buffer = codec ? await codec(file).webp({quality:94, alphaQuality:100}).toBuffer() : fs.readFileSync(file);
    files.set(file, 'data:image/'+(codec?'webp':'png')+';base64,'+buffer.toString('base64'));
  }
  const page = read('index.html')
  .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_,file)=>'<style>'+read(file)+'</style>')
  .replace(/<script src="([^"]+)"><\/script>/g, (_,file)=>'<script>'+read(file)+'</script>')
  .replace(/src="(assets\/[^"]+\.png)"/g, (_,file)=>'src="'+files.get(file)+'"');
  fs.writeFileSync('beSinffaJewled.html',page);
}
build();
