// Shared guest leaderboard. The private edit key lives with the saved board.
// Never send a run key, account details or request metadata in the public list.
const leaders='SELECT name, score, posted AS date FROM high_scores ORDER BY score DESC, posted, id LIMIT 10';
const origins=['https://appassets.androidplatform.net','https://besniffajewled.davemandave.chatgpt.site','null'];
const upsert=`INSERT INTO high_scores(run,name,score)
  SELECT ?1,?2,?3 WHERE EXISTS (SELECT 1 FROM high_scores WHERE run=?1)
    OR (SELECT count(*) FROM high_scores WHERE posted>=strftime('%Y-%m-%dT%H:%M:%SZ','now','-1 minute'))<90
  ON CONFLICT(run) DO UPDATE SET score=excluded.score,name=excluded.name,
    posted=CASE WHEN excluded.score>score THEN excluded.posted ELSE posted END
  WHERE excluded.score>=score`;
// A background update can only raise an existing score. Even a delayed
// request cannot recreate a withdrawn entry or overwrite a newer nickname.
const improve=`UPDATE high_scores SET score=?2,posted=strftime('%Y-%m-%dT%H:%M:%SZ','now')
  WHERE run=?1 AND score<?2`;
const placement=`SELECT entry.name,entry.score,entry.posted AS date,
  1+(SELECT count(*) FROM high_scores AS rival WHERE rival.score>entry.score OR
    (rival.score=entry.score AND (rival.posted<entry.posted OR
      (rival.posted=entry.posted AND rival.id<entry.id)))) AS rank
  FROM high_scores AS entry WHERE run=?1`;

async function readInput(request) {
  if(!/^application\/json(?:;|$)/i.test(request.headers.get('content-type')||'') ||
     Number(request.headers.get('content-length'))>512 || !request.body) return;
  const reader=request.body.getReader(), buffer=new Uint8Array(512);
  let length=0;
  while(true) {
    const {done,value}=await reader.read();
    if(done) break;
    if(length+value.length>buffer.length) {await reader.cancel();return;}
    buffer.set(value,length);
    length+=value.length;
  }
  try {return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer.subarray(0,length)));}
  catch {return;}
}

async function scores(request,db) {
  const origin=request.headers.get('origin');
  const headers=new Headers({'content-type':'application/json; charset=utf-8','cache-control':'no-store',
    'x-content-type-options':'nosniff','vary':'Origin'});
  const reply=(data,status=200)=>new Response(JSON.stringify(data),{headers,status});
  if(origin && origin!==new URL(request.url).origin && !origins.includes(origin)) {
    return reply({error:'Use the game to visit the high scores.'},403);
  }
  if(origin) headers.set('access-control-allow-origin',origin);
  if(request.method==='OPTIONS') {
    headers.set('access-control-allow-methods','GET, POST, OPTIONS');
    headers.set('access-control-allow-headers','Content-Type');
    headers.set('access-control-max-age','3600');
    return new Response(null,{headers,status:204});
  }
  try {
    if(request.method==='GET') return reply({scores:(await db.prepare(leaders).all()).results});
    if(request.method!=='POST') return reply({error:'Unsupported request.'},405);
    const body=await readInput(request);
    if(typeof body?.key!=='string' || !/^[0-9a-f]{32}$/.test(body.key)) {
      return reply({error:'This game needs a valid score key.'},400);
    }
    const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body.key));
    const run=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
    if(body.remove===true) {
      const [,list]=await db.batch([db.prepare('DELETE FROM high_scores WHERE run=?').bind(run),
        db.prepare(leaders)]);
      return reply({scores:list.results,removed:true});
    }
    const name=typeof body.name==='string'?body.name.normalize('NFC').trim().replace(/ +/g,' '):'';
    if(body.improve!==true && !/^[\p{L}\p{N}][\p{L}\p{M}\p{N} .'’_-]{0,15}$/u.test(name)) {
      return reply({error:'Use 1–16 characters, starting with a letter or number.'},400);
    }
    const score=body.score;
    if(!Number.isSafeInteger(score) || score<30 || score>999999999990 || score%10!==0) {
      return reply({error:'Play a move to earn a valid score.'},400);
    }
    const write=body.improve===true?db.prepare(improve).bind(run,score):db.prepare(upsert).bind(run,name,score);
    const [,place,list]=await db.batch([write,
      db.prepare(placement).bind(run),db.prepare(leaders)]);
    const mine=place.results[0];
    if(!mine && body.improve===true) return reply({scores:list.results,removed:true});
    if(!mine) return reply({error:'Lots of scores just arrived. Try again in a minute.'},429);
    return reply({scores:list.results,mine});
  } catch {
    return reply({error:'The high scores are resting. Try again in a moment.'},503);
  }
}

export default {
  fetch(request,env) {
    const url=new URL(request.url);
    if(url.pathname==='/api/scores') return scores(request,env.DB);
    // Sites serves the built client directory. Also support an explicit
    // Workers assets binding in local and standalone deployments.
    return env.ASSETS?env.ASSETS.fetch(request):new Response('Not found',{status:404});
  }
};
