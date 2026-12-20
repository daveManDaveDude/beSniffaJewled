// Embedded only in the hosted pages. The offline HTML has no worker.
function watchForUpdates(worker,revision) {
  if(!isSecureContext || !('serviceWorker' in navigator) || location.protocol==='file:') return;
  const service=navigator.serviceWorker;
  let registration, pending=false, retry;
  function refresh() {
    clearTimeout(retry);
    if(!pending || document.hidden) return;
    // Moves are saved before Hint is enabled again. Wait for that boundary
    // even when an update arrives during a cascade or a level transition.
    if(document.getElementById('hint').disabled || document.getElementById('dialog').open) {
      retry=setTimeout(refresh,500);
      return;
    }
    pending=false;
    location.reload();
  }
  service.addEventListener('message',event=>{
    if(event.source!==service.controller || event.data?.type!=='jewels-ready') return;
    pending=event.data.revision!==revision;
    refresh();
  });
  async function check(){
    if(document.hidden) return;
    if(pending) return refresh();
    try {
      if(registration) await registration.update();
      else registration=await service.register(worker,{updateViaCache:'none'});
    } catch { /* Keep playing the last complete release while offline. */ }
  }
  window.addEventListener('load',check,{once:true});
  window.addEventListener('online',check);
  window.addEventListener('pageshow',event=>{if(event.persisted) check();});
  document.addEventListener('visibilitychange',check);
}
