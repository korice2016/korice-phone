// 코라이스 업무폰 — 설치용 서비스 워커
// 크롬이 "앱으로 설치"를 허락하게 하는 것 + (20-04) 새 주문 알림 + (20-12 · 백조 3단계) 앱 화면 파일 하나만 폰에 남겨 두기.
// (20-12) 화면 파일(앱 껍데기)은 폰에 한 벌 두고, 켤 때 작은 판 번호(ver.txt)만 물어봐요:
//   같은 판 = 폰에 있는 것으로 바로(1.9MB 를 다시 안 받아요) · 다른 판 = 인터넷에서 새로 · 신호가 없거나 1.2초 넘게 답이 없으면 = 폰에 있는 것으로
//   주소에 ?v= 가 붙으면([새 판 받기]) 늘 인터넷에서. ver.txt 가 없으면(예전 판으로 되돌렸을 때) 예전처럼 늘 인터넷에서.
//   자료(전표 · 거래처)는 여기 남기지 않아요 — 서버 요청은 건드리지 않아요.
const SHELL = "korice-shell-1", SHELL_KEY = "./__app";
self.addEventListener("install", function (e) {
  self.skipWaiting();
  e.waitUntil(within(20000, fetch("./?v=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.ok ? r.text() : ""; }).then(shellPut)).catch(function () { /* 다음에 켤 때 */ }));   // 처음 깔 때부터 한 벌
});
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });
function shellVer(t) { const m = /^\s*const\s+APP_VER\s*=\s*"([^"]+)"/m.exec(t); return m && /<\/html>\s*$/i.test(t) ? m[1] : ""; }   // 끝까지 온 화면만
function shellOut(t) { return new Response(t, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } }); }
async function shellGet() { try { const c = await caches.open(SHELL), r = await c.match(SHELL_KEY); if (!r) return null; const t = await r.text(), v = shellVer(t); return v ? { t: t, v: v } : null; } catch (e) { return null; } }
async function shellPut(t) { try { if (!shellVer(t)) return; const c = await caches.open(SHELL); await c.put(SHELL_KEY, shellOut(t)); } catch (e) { /* 폰 자리가 없으면 예전처럼 */ } }
function within(ms, p) { return new Promise(function (ok, no) { const t = setTimeout(function () { no(new Error("late")); }, ms); p.then(function (v) { clearTimeout(t); ok(v); }, function (e) { clearTimeout(t); no(e); }); }); }
async function shellNet(req) {
  const r = await fetch(req, { cache: "no-store" });
  if (!r.ok || r.redirected || r.type === "opaqueredirect") return { r: r };
  const t = await r.text(), v = shellVer(t);
  if (!v) { const h = await shellGet(); if (h) return { r: shellOut(h.t), v: h.v }; }   // 반쪽만 온 화면 — 있는 것으로
  await shellPut(t);
  return { r: shellOut(t), v: v };
}
async function shellNav(req) {
  const u = new URL(req.url), root = new URL("./", self.location.href).pathname;
  if (u.pathname !== root && u.pathname !== root + "index.html") return fetch(req, { cache: "no-store" });
  if (u.searchParams.has("v")) { try { const r = (await shellNet(req)).r; if (r.ok) return r; const h = await shellGet(); return h ? shellOut(h.t) : r; } catch (e) { const h = await shellGet(); if (h) return shellOut(h.t); throw e; } }
  const have = await shellGet();
  if (!have) return (await shellNet(req)).r;
  let v = null;
  try { v = await within(1200, fetch("ver.txt?t=" + Date.now(), { cache: "no-store", credentials: "omit" }).then(async function (r) { return r.ok ? (await r.text()).trim() : ""; })); }
  catch (e) { return shellOut(have.t); }   // 신호가 없거나 약함
  if (v && v === have.v) return shellOut(have.t);
  //  다른 판 — 새로 받아요(12초 안에 못 받으면 있는 것으로. 앱 안의 '새 판' 띠가 다시 알려 줘요)
  try { const r = (await within(12000, shellNet(v ? root + "?v=" + encodeURIComponent(v) : req))).r; return r.ok ? r : shellOut(have.t); }
  catch (e) { return shellOut(have.t); }
}
self.addEventListener("fetch", function (e) {
  if (e.request.mode === "navigate" && e.request.method === "GET") e.respondWith(shellNav(e.request));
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
