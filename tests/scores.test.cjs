const test=require('node:test');
const assert=require('node:assert/strict');
const {serve}=require('../tools/local-server.cjs');
async function setup(t) {
  const s=await serve();
  t.after(()=>s.close());
  const url=s.base+'/api/scores';
  const call=async (data,origin=s.base,method=data?'POST':'GET')=>{
    const r=await fetch(url,{method,headers:{'Content-Type':'application/json',Origin:origin},
      body:data?JSON.stringify(data):undefined});
    const result=r.status===204?null:await r.json();
    return {status:r.status,result,headers:r.headers};
  };
  return {call,env:s.env};
}
const key=n=>n.toString(16).padStart(32,'0');
test('one best per run, independent names, ordered by score with date supplied by D1',async t=>{
  const {call}=await setup(t);
  assert.deepEqual((await call()).result,{scores:[]});
  const data={key:key(1),name:'  Fox   Cub ',score:820,date:'2000-01-01'};
  const posted=await call(data);
  assert.equal(posted.status,200);
  const date=posted.result.mine.date;
  assert.match(date,/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
  assert.ok(Math.abs(Date.parse(date)-Date.now())<10000);
  assert.equal(posted.result.mine.name,'Fox Cub');
  assert.equal(posted.result.mine.rank,1);
  await call({...data,name:'Badger',score:780});
  assert.equal((await call()).result.scores[0].name,'Fox Cub');
  await call({...data,name:'Zoë',score:900});
  await call({...data,key:key(2),name:'Zoë',score:900});
  assert.equal((await call()).result.scores.length,2);
  for(let i=3;i<15;i++) await call({key:key(i),name:'Guest '+i,score:1000*i});
  const list=(await call(data)).result;
  assert.equal(list.scores.length,10);
  assert.equal(list.scores[0].score,14000);
  assert.equal(list.mine.rank,13);
  assert.equal(list.mine.score,900);
  assert.deepEqual(Object.keys(list.scores[0]).sort(),['date','name','score']);
  await call({key:key(15),remove:true});
  assert.equal((await call()).result.scores[0].score,14000);
  const removed=await call({key:key(14),remove:true});
  assert.equal(removed.result.scores[0].score,13000);
  assert.equal(removed.result.removed,true);
});
test('quiet updates only improve a posted game and never rename or revive it',async t=>{
  const {call,env}=await setup(t);
  const update={key:key(1),improve:true,score:240};
  assert.deepEqual((await call(update)).result,{scores:[],removed:true});
  await call({key:key(2),name:'Rival',score:180});
  await call({key:key(1),name:'Moon',score:120});
  env.DB.prepare("UPDATE high_scores SET posted='2025-01-01T00:00:00Z' WHERE name='Moon'").all();
  const {mine,scores}=(await call({...update,name:'Old nickname'})).result;
  assert.equal(mine.rank,1);
  assert.equal(mine.name,'Moon');
  assert.equal(mine.score,240);
  assert.ok(Math.abs(Date.parse(mine.date)-Date.now())<10000);
  assert.deepEqual(scores.map(row=>row.name),['Moon','Rival']);
  assert.deepEqual((await call({...update,score:120})).result.mine,mine);
  assert.deepEqual((await call(update)).result.mine,mine);
  assert.equal((await call({...update,score:241})).status,400);
  await call({key:key(1),remove:true});
  assert.deepEqual((await call(update)).result,{scores:scores.slice(1),removed:true});
});
test('invalid entries cannot post, API answers the TV and never caches scores',async t=>{
  const {call,env}=await setup(t);
  const data={key:key(5),name:"O'Neil",score:100};
  for(const invalid of [{key:undefined},{name:''},{name:'\u200b'},{name:'<b>test</b>'},{name:'a'.repeat(17)},
                         {score:0},{score:-10},{score:11},{score:'50'},{score:99.1},{name:'a'.repeat(5000)}]){
    assert.equal((await call({...data,...invalid})).status,400);
  }
  assert.equal((await call(data,'https://other.invalid')).status,403);
  assert.equal((await call(null,undefined,'DELETE')).status,405);
  assert.deepEqual((await call()).result.scores,[]);
  for(const origin of ['https://appassets.androidplatform.net','null']){
    const options=await call(null,origin,'OPTIONS');
    assert.equal(options.status,204);
    assert.equal(options.headers.get('access-control-allow-origin'),origin);
    const post=await call(data,origin);
    assert.equal(post.status,200);
    assert.equal(post.headers.get('access-control-allow-origin'),origin);
    assert.equal(post.headers.get('cache-control'),'no-store');
  }
  env.DB.prepare=()=>{throw Error('Connection failure');};
  assert.equal((await call(data)).status,503);
});
