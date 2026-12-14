const CACHE = "kalethon-shell-v3";
const OFFLINE = "/kalethon-offline.html";
const PRECACHE = [OFFLINE, "/favicon.svg", "/apple-touch-icon.png", "/kalethon-mark.svg"];
const publicNavigation = (path) => path === "/" || /^\/(install|divisions|collections|products|sport|journal|search|measurements|delivery-to)(\/|$)/.test(path);
const shellAsset = (path) => PRECACHE.includes(path) && path !== OFFLINE;

self.addEventListener("install", (event) => {
  // Cache only static, identity-free files. Do not follow a gateway sign-in redirect,
  // send credentials, or cache personalised Next.js page HTML.
  const requests=PRECACHE.map(path=>new Request(new URL(path,self.location.origin),{credentials:"omit",redirect:"error",cache:"reload"}));
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(requests)).then(()=>self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("kalethon-shell-")&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const request=event.request;
  if(request.method!=="GET")return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin||url.search||request.headers.has("authorization"))return;
  // Everything private, transactional, or personalised remains network-only.
  if(request.mode==="navigate"&&publicNavigation(url.pathname)){
    event.respondWith(fetch(request).catch(async()=>(await caches.match(OFFLINE,{cacheName:CACHE}))||new Response("Offline",{status:503})));
    return;
  }
  if(shellAsset(url.pathname)&&request.destination==="image"){
    event.respondWith(caches.match(request,{cacheName:CACHE}).then(cached=>cached||fetch(request)));
  }
});
