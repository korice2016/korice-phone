// 코라이스 업무폰 — 설치용 서비스 워커
// 크롬이 "앱으로 설치"를 허락하게 하는 것만 해요. 아무것도 저장(캐시)하지 않아요 —
// 화면은 늘 인터넷에서 새로 받고, 자료도 늘 서버에서 받아요.
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener("fetch", function (e) {
  // 화면 파일만 받아서 그대로 돌려줘요(서버 자료 요청은 건드리지 않음).
  if (e.request.mode === "navigate") e.respondWith(fetch(e.request, { cache: "no-store" }));
});
