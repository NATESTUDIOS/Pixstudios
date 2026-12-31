// Shared project storage for Home and Editor (IndexedDB holds images comfortably)
const PixStore = (() => {
  let db;
  const open = () => db ||= new Promise((ok, no) => { const r = indexedDB.open('pixstudio', 1); r.onupgradeneeded = () => r.result.createObjectStore('projects', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const run = async (mode, fn) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction('projects', mode), r = fn(t.objectStore('projects')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); };
  return { all: () => run('readonly', s => s.getAll()), get: id => run('readonly', s => s.get(id)), put: v => run('readwrite', s => s.put(v)), del: id => run('readwrite', s => s.delete(id)) };
})();
