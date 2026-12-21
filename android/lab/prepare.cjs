// Instrument only the lab asset. Fail the build if a hook moves.
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
module.exports=html=>{
  const original=createHash('sha256').update(html).digest('hex');
  console.log('Lab base HTML SHA-256 '+original);
  function edit(needle,insert) {
    if(html.indexOf(needle)<0 || html.indexOf(needle)!==html.lastIndexOf(needle)) throw Error('Lab hook: '+needle);
    html=html.replace(needle,()=>insert);
  }
  const load="window.addEventListener('load', () => {";
  edit(load,load+" if(Lab.mode==='gpu')return;");
  edit("if (prefs.renderer!=='hybrid') prefs.renderer='full';",
    "prefs.renderer=Lab.mode==='hybrid'?'hybrid':'full';");
  edit('const glass=createGlass(jewels,atlas,','const glass=Lab.glass(jewels,atlas,');
  edit('return tiles.draw(g,X,Y,size,rx,ry,spin,shine);',
    '{ Lab.stats.flat++; return tiles.draw(g,X,Y,size,rx,ry,spin,shine); }');
  edit('bursts.paint(now);','bursts.paint(now); Lab.end();');
  const scripts=['hybrid.js','benchmark.js'].map(name=>fs.readFileSync(path.join(__dirname,name),'utf8'));
  // The automated comparisons need identical turns in every renderer.
  const fixture=require('../../tests/cascade-board.cjs');
  edit('</body>','<script>\n'+scripts.join('\n')+"\nif(Lab.mode!=='play') Jewels.opening="+fixture+';\n</script></body>');
  return html;
};
