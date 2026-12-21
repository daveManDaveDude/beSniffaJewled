// Local Cloudflare smoke test for a staged Worker directory. Requires
// Miniflare (the version bundled with Wrangler 4) on the Node module path.
const {Miniflare}=require('miniflare');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
async function main() {
  if(!process.argv[2]) throw Error('Supply the directory from server/stage.cjs');
  const root=path.resolve(process.argv[2]),dist=path.join(root,'dist');
  const meta=path.join(dist,'.openai');
  const config=JSON.parse(fs.readFileSync(path.join(meta,'hosting.json'),'utf8'));
  assert.equal(config.d1,'DB');assert.equal(config.static,undefined);
  const runtime=new Miniflare({modules:true,scriptPath:path.join(dist,'server/index.js'),
    compatibilityDate:'2025-11-01',d1Databases:['DB'],host:'127.0.0.1',
    assets:{directory:path.join(dist,'client'),binding:'ASSETS',routerConfig:{has_user_worker:true}}});
  try {
    const db=await runtime.getD1Database('DB');
    for(const f of fs.readdirSync(path.join(meta,'drizzle')).filter(n=>n.endsWith('.sql')).sort()) {
      const file=fs.readFileSync(path.join(meta,'drizzle',f),'utf8');
      assert.equal(file,fs.readFileSync(path.join(root,'drizzle',f),'utf8'));
      for(const sql of file.split('--> statement-breakpoint')) await db.prepare(sql.trim()).run();
    }
    const origin='https://game.example';
    const send=(route,input)=>runtime.dispatchFetch(origin+route,input);
    for(const route of ['/','/pipsniff/','/worker.js','/src/play.js','/assets/lantern.webp','/game.webmanifest']) {
      const r=await send(route);
      assert.equal(r.status,200,route);
      if(route.endsWith('/')) assert.match(await r.text(),/Rotunda's Rush/);
      else await r.arrayBuffer();
    }
    const post=async data=>{
      const res=await send('/api/scores',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://appassets.androidplatform.net'},body:JSON.stringify(data)});
      assert.equal(res.headers.get('access-control-allow-origin'),'https://appassets.androidplatform.net');
      const reply=await res.json();
      assert.equal(res.status,200,reply.error);
      return reply;
    };
    const key='a'.repeat(32);
    const low=await post({key,name:'Player',score:460});
    assert.equal(low.mine.rank,1);
    await post({key:key.replace('a','b'),name:'Another',score:1900});
    const best=await post({key,improve:true,score:2220});
    assert.equal(best.mine.rank,1);
    assert.deepEqual((await post({key,improve:true,score:510})).mine,best.mine);
    const {scores}=await (await send('/api/scores')).json();
    assert.equal(scores.length,2);assert.equal(scores[0].score,2220);
    assert.equal(scores[0].name,'Player');assert.ok(scores[0].date.endsWith('Z'));
    const after=await post({key,remove:true});
    assert.equal(after.scores.length,1);
    assert.equal(after.scores[0].name,'Another');
    assert.deepEqual(await post({key,improve:true,score:3330}),after);
    console.log('Cloudflare runtime, both entry points, assets, D1 migration, ranking, updates, TV origin and removal passed.');
  } finally {
    await runtime.dispose();
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
