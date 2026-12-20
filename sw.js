// 코라이스 업무폰 — 설치용 서비스 워커
// 크롬이 "앱으로 설치"를 허락하게 하는 것 + (20-04) 새 주문 알림 띄우기만 해요. 아무것도 저장(캐시)하지 않아요 —
// 화면은 늘 인터넷에서 새로 받고, 자료도 늘 서버에서 받아요.
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener("fetch", function (e) {
  // 화면 파일만 받아서 그대로 돌려줘요(서버 자료 요청은 건드리지 않음).
  if (e.request.mode === "navigate") e.respondWith(fetch(e.request, { cache: "no-store" }));
});
// (20-04) 새 주문 알림 — 서버가 내용 없이 보내요(거래처 · 금액이 잠금 화면에 안 보이게). 같은 알림은 하나로 묶어요(tag)
self.addEventListener("push", function (e) {
  e.waitUntil(self.registration.showNotification("코라이스 업무폰", {
    body: "받은 정보함에 새 주문이 있어요",
    tag: "korice-new", renotify: true,
    icon: "icon-192-mask-n1.png", badge: "icon-192-mask-n1.png"
  }));
});
// 알림을 누르면 — 열린 앱이 있으면 그 창으로, 없으면 새로 열어 받은 정보함으로
self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
    for (let i = 0; i < list.length; i++) { const c = list[i]; if ("focus" in c) { c.postMessage({ go: "inbox" }); return c.focus(); } }
    return self.clients.openWindow("./?go=inbox");
  }));
});
