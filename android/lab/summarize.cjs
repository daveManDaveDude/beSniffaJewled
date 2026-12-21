// Aggregate only complete runs. Pass either the individual PS logs or a
// single text file containing their LAB lines in order.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const files=process.argv.slice(2);
assert(files.length,'Pass one or more benchmark logs');
const groups=new Map();
for(const file of files) {
  const bytes=fs.readFileSync(file);
  const text=bytes.toString(bytes[0]===255?'utf16le':'utf8').replace(/^\uFEFF/,'');
  const runs=text.split(/^LAB RUN /m).slice(1);
  assert(runs.length,'No runs in '+file);
  for(const run of runs) {
    const mode=run.split(' ')[0];
    assert.match(run,/^LAB DONE/m);
    assert.doesNotMatch(run,/^LAB FAIL/m);
    if(mode==='gpu') continue;
    assert.match(run,/LAB CHECK scores=30,860 losses=0/);
    const phases=new Set();
    for(const line of run.split(/\r?\n/)) {
      if(!/^LAB RESULT \w+ (simple|cascade)\d+ /.test(line)) continue;
      const [,,type,phase,...values]=line.split(' ');
      assert.equal(type,mode);
      assert(!phases.has(phase));
      phases.add(phase);
      const key=mode+' '+phase.replace(/\d+$/,'');
      const row=Object.fromEntries(values.map(v=>v.split('=')));
      const [windowFrames,windowMs]=row.window.split('/').map(n=>parseInt(n,10));
      assert(+row.ms>0 && +row.frames>0 && windowFrames>0 && windowMs>0);
      if(mode==='full') {
        assert.equal(+row.peak,64);
        assert.equal(+row.flat,0);
      }
      if(mode==='hybrid')assert(+row.meshes>0 && +row.flat>0);
      if(!groups.has(key)) groups.set(key,[]);
      groups.get(key).push({...row,windowFrames,windowMs});
    }
    assert.deepEqual(phases,new Set(['simple1','simple2','cascade1','cascade2']));
  }
}
const results={};
for(const [name,rows] of groups) {
  const sum=k=>rows.reduce((a,r)=>a+Number(r[k]),0);
  const rates=rows.map(r=>1000*r.frames/r.ms).sort((a,b)=>a-b);
  const n=rows.length;
  results[name]={
    runs:n, fps:(1000*sum('frames')/sum('ms')).toFixed(1),
    median:((rates[n/2-1]+rates[n/2])/2).toFixed(1),
    windowFps:(1000*sum('windowFrames')/sum('windowMs')).toFixed(1),
    over50:sum('over50')+'/'+sum('frames'), missingReports:sum('missing'),
    meanMs:Math.round(sum('ms')/n)
  };
}
console.table(results);
