const C='pix-v1',F=['./','index.html','home.html','editor.html','prototype.html','preview.html','settings.html','js/app.js','manifest.json','icon.svg'];
self.oninstall=e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)));
self.onfetch=e=>e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)));
