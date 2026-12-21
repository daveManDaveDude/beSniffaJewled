// A real-time run from the opening board, using normal touch and the visible
// wand. No saved state, score editing, shortened animation or network access.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const J=require('../src/game.js');
const goal=Number(process.argv[2]||13);
const key='beSinffaJewled.v1.board';
const game=pathToFileURL('beSinffaJewled.html').href;
(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER||'chrome'});
  const p=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,
    hasTouch:true,isMobile:true,offline:true});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const shots=process.argv.includes('--screens');
  if(shots) fs.mkdirSync('work/playthrough',{recursive:true});
  try{
    await p.goto(game);await p.waitForSelector('body.ready');
    const read=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    const tap=async i=>{
      const r=await p.locator('#grid').boundingBox();
      await p.touchscreen.tap(r.x+(J.col(i)+.5)*r.width/8,r.y+(J.row(i)+.5)*r.height/8);
    };
    const settle=async()=>{
      await p.waitForSelector('#hint:disabled',{timeout:4000});
      await p.waitForSelector('#hint:enabled',{timeout:40000});
      assert.deepEqual(errors,[]);
    };
    const shot=async tag=>{
      if(shots) await p.screenshot({path:'work/playthrough/'+tag+'.png'});
    };
    const start=Date.now();
    let total=0,level=1,turns=0,casts=0,spent=0,after=0,points=0,gameState=await read();
    while(level<goal){
      if(++turns>90) throw Error('Unusually long level '+level);
      if(turns===1) await shot('level'+level);
      if(gameState?.starlight && !casts && turns>=2) {
        const spell=J.spells.slice().reverse().find(s=>s.level<=level && s.cost<=gameState.starlight);
        const i=spell && J.suggest(gameState,spell.power);
        if(i>=0) {
          await p.tap('#magic');
          await p.tap('[data-power='+spell.power+']');
          assert.equal(await p.textContent('#balance'),'×');
          await tap(i);await settle();
          const prev=gameState;
          gameState=await read();
          assert.equal(gameState.starlight,prev.starlight-spell.cost);
          assert.equal(gameState.board[i].power,spell.power==='wildfire'?'flame':spell.power);
          casts++;spent++;
        }
      }
      if(gameState?.progress>=J.goal(level)) after++;
      const {a,b}=total%4?J.hint(gameState):J.bestMove(gameState.board);
      if(!(total%5)) await p.tap('#hint');
      await tap(a);await tap(b);
      await settle();
      gameState=await read();
      total++;
      assert.ok(gameState.score>points);
      points=gameState.score;
      assert.equal(J.runs(gameState.board).length,0);
      if(J.boardStatus(gameState).over) {
        assert.ok(level>J.lastShuffle);
        assert.equal(await p.innerText('#finalScore'),points.toLocaleString('en-GB'));
        await shot('finish');
        console.log('Game over at level',gameState.level,'after',total,'legal turns with',points,'points.');
        return;
      }
      assert.ok(J.bestMove(gameState.board));
      if(level!==gameState.level) {
        assert.equal(gameState.level,level+1);
        assert.equal(await p.innerText('#level'),'Level '+gameState.level);
        assert.match(await p.textContent('#toast'),/starlight/);
        console.log('Level',level,J.quest(level)?.kind||'points',turns,'moves,',after,'after bar,',
          gameState.score,'points,',gameState.starlight,'starlight,',Math.round((Date.now()-start)/1000)+'s');
        level=gameState.level;turns=casts=after=0;
        await shot('arrival'+level);
        if(level%4===0) {
          await p.reload();await p.waitForSelector('body.ready');
          assert.deepEqual(await read(),gameState);
        }
      }
    }
    console.log(total,'legal turns and',spent,'casts. Arrived at level',level,'with',points,'points.');
  } catch(e) {
    console.error(errors);
    await p.screenshot({path:'work/playthrough-error.png'});
    throw e;
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
