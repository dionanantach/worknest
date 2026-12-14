/* Public static worker only. No credential, workspace cache, offline edits or background sync. */
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('push',event=>{
 let kind;try{kind=event.data?.json()?.kind;}catch{}
 const test=kind==='test';
 event.waitUntil(self.registration.showNotification(test?'Worknest — notifikasi aktif':'Worknest — pengingat tugas',{
  body:test?'Perangkat ini siap menerima pengingat.':'Ada tugas yang mencapai tenggat. Buka Worknest untuk melihatnya.',
  icon:'/worknest/icons/icon-192.png',badge:'/worknest/icons/icon-192.png',tag:test?'worknest-test':'worknest-task-reminder',
  data:{url:'/?view=Tasks'},
 }));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 // Fixed same-origin destination; never follow a URL from a push payload.
 const target=new URL('/?view=Tasks',self.location.origin).href;
 event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(async clients=>{
  const client=clients.find(c=>new URL(c.url).origin===self.location.origin);
  if(client){await client.navigate(target);return client.focus();}return self.clients.openWindow(target);
 }));
});
