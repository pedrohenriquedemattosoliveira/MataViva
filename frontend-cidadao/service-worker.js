const CACHE_NAME = "mataviva-v1";
const ARQUIVOS_ESSENCIAIS = ["/", "/index.html", "/manifest.json"];

self.addEventListener("install", (evento) => {
  evento.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ARQUIVOS_ESSENCIAIS))
  );
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches.keys().then((chaves) =>
      Promise.all(chaves.filter((chave) => chave !== CACHE_NAME).map((chave) => caches.delete(chave)))
    )
  );
});

// Estratégia simples: tenta a rede primeiro (dados mudam o tempo todo),
// cai para o cache quando estiver offline. Envio de denúncia offline fica
// como melhoria futura (fila + sync), fora do MVP.
self.addEventListener("fetch", (evento) => {
  evento.respondWith(
    fetch(evento.request).catch(() => caches.match(evento.request))
  );
});
