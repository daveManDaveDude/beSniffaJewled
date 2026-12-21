// Loopback only. Run the actual Worker against SQLite on Node 22.13+.
// The preview has its own ephemeral score table. It never connects to D1.
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {DatabaseSync}=require('node:sqlite');
const {pathToFileURL}=require('node:url');
function database() {
  const sql=new DatabaseSync(':memory:');
  for(const file of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort()) {
    for(const statement of fs.readFileSync('drizzle/'+file,'utf8').split('--> statement-breakpoint')) {
      sql.exec(statement);
    }
  }
  return {
    close:()=>sql.close(),
    prepare(query) {
      const args=[];
      return {
        bind(...values){args.push(...values);return this;},
        all(){
          const numbered=/\?\d/.test(query);
          const params=numbered?[Object.fromEntries(args.map((v,i)=>['?'+(i+1),v]))]:args;
          return {results:sql.prepare(query).all(...params)};
        }
      };
    },
    batch(statements) {
      sql.exec('BEGIN');
      try {
        const result=statements.map(s=>s.all());
        sql.exec('COMMIT');
        return result;
      } catch(err) {sql.exec('ROLLBACK');throw err;}
    }
  };
}
const mime={'.css':'text/css','.js':'application/javascript','.webp':'image/webp','.png':'image/png',
  '.mp3':'audio/mpeg','.html':'text/html; charset=utf-8','.webmanifest':'application/manifest+json'};
function assets(dir){
  return {fetch(request) {
    const url=new URL(request.url),p=url.pathname;
    const file=p==='/'?'index.html':p==='/pipsniff/' || p==='/pipsniff'?'pipsniff/index.html':p.slice(1);
    const ext=path.extname(file);
    if(!mime[ext] || !/^(?:(?:pipsniff|assets|src)\/)?[a-zA-Z0-9_-]+\.[a-zA-Z0-9]+$/.test(file) ||
       !fs.existsSync(path.join(dir,file))) return new Response(null,{status:p==='/favicon.ico'?204:404});
    const bytes=fs.readFileSync(path.join(dir,file)),headers={'content-type':mime[ext],
      'cache-control':'no-cache','accept-ranges':'bytes'};
    const range=/^bytes=(\d+)-(\d*)$/.exec(request.headers.get('range')||'');
    if(range){
      const start=Number(range[1]),end=range[2]?Math.min(bytes.length-1,Number(range[2])):bytes.length-1;
      if(start>end) return new Response(null,{status:416});
      headers['content-range']='bytes '+start+'-'+end+'/'+bytes.length;
      return new Response(bytes.subarray(start,end+1),{headers,status:206});
    }
    return new Response(bytes,{headers});
  }};
}
async function serve(port=0,dir='site-publish/dist',file='server/worker.mjs') {
  const worker=(await import(pathToFileURL(path.resolve(file)).href)).default;
  const env={DB:database(),ASSETS:assets(dir)};
  const server=http.createServer(async(req,res)=>{
    try {
      const init={method:req.method,headers:req.headers};
      if(req.method==='POST') Object.assign(init,{body:req,duplex:'half'});
      const response=await worker.fetch(new Request(base+req.url,init),env);
      res.writeHead(response.status,Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch(e) {
      console.error(e.message);
      res.writeHead(500).end();
    }
  });
  await new Promise((resolve,reject)=>server.once('error',reject).listen(port,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+server.address().port;
  return {base,env,close(){server.close();server.closeAllConnections();env.DB.close();}};
}
module.exports={database,serve};
if(require.main===module) serve(Number(process.argv[2]||8876)).then(s=>console.log('Local',s.base+'/'));
