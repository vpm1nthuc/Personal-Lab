const cacheName='lab-usage-shell-v8';
const shell=['/','/index.html','/favicon.svg','/manifest.webmanifest','/assets/usage-icon-192.png','/assets/usage-icon-512.png','/assets/studio/lucide.svg',
  ...['main','studio','workspace','ai-usage','career','agent','report'].map(x=>'/styles/'+x+'.css'),
  ...Object.entries({
    app:['main','store','core','data','catalog','studio','ui','tabs','assets','portable','api','claude'],
    workspace:['calendar','focus','workspace','workspace-controller'],
    usage:['ai-usage','ai-usage-core','ai-usage-push','capcut-bridge','capcut-ui'],
    groups:['groups','group-ai','group-core'],income:['income'],
    assistant:['radar','agent','agent-link','agent-view','report-view'],
    career:['career',...['model','view','text','skills','import','sources','filter','match','evidence','cv','letters','tracker','ai'].map(x=>'career-'+x)]
  }).flatMap(([folder,names])=>names.map(name=>'/src/'+folder+'/'+name+'.js')),
  '/data/seed-projects.json','/data/news.json'];
const known=new Set(shell);
self.addEventListener('install',event=>event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(shell))));
self.addEventListener('activate',event=>event.waitUntil(Promise.all([
  self.clients.claim(),
  caches.keys().then(all=>Promise.all(all.filter(x=>x.startsWith('lab-usage-shell-')&&x!==cacheName).map(x=>caches.delete(x))))
])));
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==self.location.origin||url.search||!known.has(url.pathname))return;
  event.respondWith((async()=>{
    try{
      const response=await fetch(request);
      if(response.ok && response.type==='basic'){
        const cache=await caches.open(cacheName);
        try {await cache.put(request,response.clone())} catch {}
      }
      return response;
    }catch{
      return (await caches.match(request))||new Response('Không có kết nối.',{status:503});
    }
  })());
});
const inbox= new URL('/#/usage?view=notifications',self.location.origin).href;
self.addEventListener('push',event=>{
  event.waitUntil(self.registration.showNotification('Personal AI Lab',{
    body:'Bạn có lịch kiểm tra công việc. Mở Lab để xem chi tiết.',
    icon:'/assets/usage-icon-192.png',tag:'lab-usage-reminder',data:{url:inbox}
  }));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  const proposed=new URL(event.notification.data?.url||inbox);
  const target=proposed.origin===self.location.origin&&proposed.pathname==='/'&&proposed.hash.startsWith('#/usage')?proposed.href:inbox;
  event.waitUntil((async()=>{
    const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const client=windows.find(x=>x.url.startsWith(self.location.origin+'/'));
    if(client){
      const result=await client.navigate(target);
      if(result){await result.focus();return}
    }
    await self.clients.openWindow(target);
  })());
});
