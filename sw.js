/* Anima – service worker : fonctionne hors-ligne.
   - Page, polices, icônes : mis en cache à l’installation.
   - Page HTML : réseau d’abord (mises à jour), cache si hors-ligne.
   - Sons (sons/*.mp3) : mis en cache à l’écoute ou via « Écoute hors-ligne » ; jamais envoyés ailleurs.
   Aucune donnée personnelle ne transite par ce fichier. */
var CORE='anima-core-v1', SONS='anima-sons-v1';
var FILES=['./','index.html','confidentialite.html','manifest.webmanifest',
 'icons/icon.svg','icons/favicon-32.png','icons/apple-touch-icon.png','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable-512.png',
 'fonts/nunito-400.woff2','fonts/nunito-600.woff2','fonts/nunito-700.woff2',
 'fonts/cormorant-500.woff2','fonts/cormorant-600.woff2','fonts/cormorant-500-italic.woff2'];

self.addEventListener('install',function(e){
  e.waitUntil(caches.open(CORE).then(function(c){
    return Promise.all(FILES.map(function(u){return c.add(u).catch(function(){})}));
  }).then(function(){return self.skipWaiting()}));
});

self.addEventListener('activate',function(e){
  e.waitUntil(caches.keys().then(function(ks){
    return Promise.all(ks.filter(function(k){return k!==CORE&&k!==SONS}).map(function(k){return caches.delete(k)}));
  }).then(function(){return self.clients.claim()}));
});

function isPage(req,url){return req.mode==='navigate'||/\.html$/.test(url.pathname)||/\/$/.test(url.pathname)}

self.addEventListener('fetch',function(e){
  var req=e.request,url=new URL(req.url);
  if(url.origin!==location.origin)return;
  // Sons : la sonde HEAD de l’appli est servie depuis le cache quand on est hors-ligne
  if(req.method==='HEAD'){
    e.respondWith(fetch(req).catch(function(){return caches.match(req,{ignoreMethod:true}).then(function(r){return r?new Response(null,{status:200,headers:r.headers}):Response.error()})}));
    return;
  }
  if(req.method!=='GET'||req.headers.has('range'))return;
  if(isPage(req,url)){
    e.respondWith(fetch(req).then(function(r){
      if(r&&r.ok){var cp=r.clone();caches.open(CORE).then(function(c){c.put(req,cp)})}
      return r;
    }).catch(function(){
      return caches.match(req,{ignoreSearch:true}).then(function(r){return r||caches.match('index.html')||caches.match('./')});
    }));
    return;
  }
  // Le reste : cache d’abord, réseau ensuite (et mise en cache)
  e.respondWith(caches.match(req).then(function(hit){
    if(hit)return hit;
    return fetch(req).then(function(r){
      if(r&&r.ok&&r.status===200){
        var cp=r.clone(),name=/\/sons\//.test(url.pathname)?SONS:CORE;
        caches.open(name).then(function(c){c.put(req,cp)});
      }
      return r;
    });
  }));
});
