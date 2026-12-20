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
  edit('light=tv?ctx:fx.getContext(\'2d\'),','');
  edit('const bursts=createBursts(light,prefs,tv);',
    'let light=Lab.effects(ctx,fx), bursts=createBursts(light,prefs,tv);');
  edit('const tiles=tv && createTVStones(ctx,sprites,shadows);',
    `const tiles=Lab.tiles(ctx,sprites,shadows,atlas,jewels,()=>{dirty=true;});
     Lab.onSwitch(()=>{
       light=Lab.effects(ctx,fx);
       bursts=createBursts(light,prefs,tv);
       dirty=true;
     });`);
  edit('tiles.draw(g,X,Y,size,rx,ry,spin,shine);','tiles.draw(g,X,Y,size,rx,ry,spin,shine,i);');
  edit('real=glass?.start(t,lamp);','Lab.begin(t); real=glass?.start(t,lamp);');
  edit('bursts.paint(now);','bursts.paint(now); Lab.end();');
  const scripts=['hybrid.js','benchmark.js'].map(name=>fs.readFileSync(path.join(__dirname,name),'utf8'));
  edit('</body>','<script>\n'+scripts.join('\n')+'\n</script></body>');
  return html;
};
