// 코라이스 업무폰 — 설치용 서비스 워커
// 크롬이 "앱으로 설치"를 허락하게 하는 것 + (20-04) 새 주문 알림 띄우기만 해요. 아무것도 저장(캐시)하지 않아요 —
// 화면은 늘 인터넷에서 새로 받고, 자료도 늘 서버에서 받아요.
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener("fetch", function (e) {
  // 화면 파일만 받아서 그대로 돌려줘요(서버 자료 요청은 건드리지 않음).
  if (e.request.mode === "navigate") e.respondWith(fetch(e.request, { cache: "no-store" }));
});
// (20-04) 새 주문 알림 — 같은 알림은 하나로 묶어요(tag)
// (20-05 · 대표님 12-20) 서버가 거래처 이름만 잠가 보내요({ title: "○○식당 새 주문", body }) — 품목 · 수량 · 금액은 안 와요.
//   이 폰만 풀 수 있게 잠겨 와서(브라우저가 풀어 줘요) 알림 회사도 못 읽어요. 내용이 없거나(예전 서버 · 열쇠 없는 줄) 못 읽으면 예전 글 그대로.
self.addEventListener("push", function (e) {
  let title = "코라이스 업무폰", body = "받은 정보함에 새 주문이 있어요";
  try {
    const j = e.data ? e.data.json() : null;
    if (j && typeof j.title === "string" && j.title.trim()) {
      title = j.title.trim().slice(0, 60);
      body = typeof j.body === "string" && j.body.trim() ? j.body.trim().slice(0, 120) : "받은 정보함에서 확인해 주세요";
    }
  } catch (x) { /* 예전 모양 그대로 */ }
  //  (20-05 · 두 직원 검토) 아직 안 본 알림이 있으면 하나로 합쳐요 — 같은 tag 라 뒤 알림이 앞 알림을 덮어서 앞 거래처가 안 보이던 것
  //   예) "새 알림 2건" + "○○식당 새 주문 · △△식당 새 주문". 알림을 누르거나 지우면 처음부터 다시 세요.
  e.waitUntil(self.registration.getNotifications({ tag: "korice-new" }).catch(function () { return []; }).then(function (old) {
    let list = [];
    old.forEach(function (n) { const t = n.data && n.data.titles; if (Array.isArray(t)) list = list.concat(t); });
    list.push(title);
    list = list.slice(-20);
    const many = list.length > 1;
    return self.registration.showNotification(many ? "새 알림 " + list.length + "건" : title, {
      body: many ? list.slice().reverse().join(" · ").slice(0, 160) : body,
      tag: "korice-new", renotify: true, data: { titles: list },
      icon: "icon-192-mask-n1.png", badge: "icon-192-mask-n1.png"
    });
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
