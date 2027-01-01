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
//  (20-22 · 써니 12-24 '현장알림') 배송 완료 · 사진 · 현장 수금 · 답장 — 서버 field-push 가 { k, title, body, s, q, slip, row } 로 보내요. 새 주문 알림(아래 예전 길)과 묶음이 따로예요.
//   묶음 셋: korice-ship(완료 · 사진) · korice-cash(수금) · korice-ans(답장). 같은 배송지(s)는 뒤엣것이 앞 글을 바꿔요.
//   q = 1 이면 소리 없이. 앱을 보고 있으면 앱이 종류마다 다른 짧은 소리를 내고(냈다고 답하면) 배너는 조용히 — 앱이 못 내면 폰 알림 소리로.
//  (20-45 · 대표님 12-30 '최대한 빨리') 알림 그림을 이 파일 안에 넣어 둬요 — 폰은 그림을 다 받을 때까지 알림을 안 띄워서(그림이 0.6초면 0.6초 늦게), 신호가 약할수록 늦었어요
//   icon-192-mask-n1.png · badge-96-n1.png 을 작게 줄인 것. 로고가 바뀌면 여기도 같이 바꿔요
const BELL_ICON = "data:image/webp;base64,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";
const BELL_BADGE = "data:image/webp;base64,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";
const FIELD_TAG = { done: "korice-ship", late: "korice-ship", photo: "korice-ship", cash: "korice-cash", ans: "korice-ans", ask: "korice-ask", pre: "korice-pre", test: "korice-test" }, FIELD_NAME = { "korice-ship": "배송 알림", "korice-cash": "현장 수금", "korice-ans": "답장", "korice-ask": "문의 문자", "korice-pre": "미리 받은 주문" };
//  업무폰 앱 창만 — 같은 주소 아래의 다른 화면(지도 · 식당 앱)을 열어 둔 채 알림을 눌러도 엉뚱한 창으로 안 가게
function fieldWin(l) { const root = new URL("./", self.location.href).pathname; return l.filter(function (c) { try { const p = new URL(c.url).pathname; return p === root || p === root + "index.html"; } catch (e) { return false; } }); }
function fieldPlay(k) {
  return self.clients.matchAll({ type: "window" }).then(function (l) {
    const c = fieldWin(l).filter(function (x) { return x.visibilityState === "visible"; })[0];
    if (!c) return false;
    return new Promise(function (ok) { const ch = new MessageChannel(), t = setTimeout(function () { ok(false); }, 500); ch.port1.onmessage = function (m) { clearTimeout(t); ok(!!(m.data && m.data.ok)); }; c.postMessage({ field: 1, play: k }, [ch.port2]); });
  }).catch(function () { return false; });
}
//  (폰 20-45 · 대표님 12-30) 소리 없는 알림도 — 보고 있는 [오늘 배송] 화면은 바로 새로 보게(더 자주 묻지 않고, 알림이 온 그때만)
function fieldLook(k) { return self.clients.matchAll({ type: "window" }).then(function (l) { const c = fieldWin(l).filter(function (x) { return x.visibilityState === "visible"; })[0]; if (c) c.postMessage({ field: 1, look: k }); }).catch(function () { /* 다음 물음에 */ }); }
let fieldLine = Promise.resolve();   // 두 알림이 한꺼번에 와도 차례로(서로 지우지 않게)
function fieldShow(j) {
  const tag = FIELD_TAG[j.k], cut = function (v, n) { return typeof v === "string" ? v.trim().slice(0, n) : ""; }, num = function (v) { return /^[0-9]{1,18}$/.test(String(v || "")) ? String(v) : ""; };
  const it = { s: cut(j.s, 60) || String(Date.now()), t: cut(j.title, 80), b: cut(j.body, 160), go: tag === "korice-cash" || tag === "korice-ask" ? "inbox" : j.k === "photo" ? "photo" : j.k === "ans" ? "req" : tag === "korice-ship" ? "ship" : "", slip: num(j.slip), row: num(j.row) };
  return self.registration.getNotifications({ tag: tag }).catch(function () { return []; }).then(async function (old) {
    if (j.q) fieldLook(j.k);
    let list = []; old.forEach(function (n) { const x = n.data && n.data.items; if (Array.isArray(x)) list = list.concat(x); });
    list = list.filter(function (x) { return x && x.s !== it.s; }).concat([it]).slice(-20);
    const many = list.length > 1, played = !j.q && await fieldPlay(j.k), quiet = !!j.q || played;
    return self.registration.showNotification(many ? FIELD_NAME[tag] + " " + list.length + "건" : it.t, {
      body: many ? list.slice().reverse().map(function (x) { return x.t; }).join("\n").slice(0, 300) : it.b,
      tag: tag, renotify: !quiet, silent: quiet, data: { items: list, field: 1, go: many && it.go === "photo" ? "ship" : it.go, slip: many ? "" : it.slip, row: many ? "" : it.row },
      icon: BELL_ICON, badge: BELL_BADGE
    });
  });
}
self.addEventListener("push", function (e) {
  { let j = null; try { j = e.data ? e.data.json() : null; } catch (x) { j = null; }
    if (j && Object.prototype.hasOwnProperty.call(FIELD_TAG, j.k) && typeof j.title === "string" && j.title.trim()) { const p = fieldLine.then(function () { return fieldShow(j); }); fieldLine = p.catch(function () { /* 다음 것은 그대로 */ }); e.waitUntil(p); return; } }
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
      icon: BELL_ICON, badge: BELL_BADGE
    });
  }));
});
// 알림을 누르면 — 열린 앱이 있으면 그 창으로, 없으면 새로 열어 받은 정보함으로
self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  { const d = e.notification.data || {};
    if (d.field) {   // (20-22) 현장 알림 — 그 집 · 그 사진 · 그 줄로
      const m = { field: 1, go: d.go || "", slip: d.slip || "", row: d.row || "" };
      e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (l) {
        l = fieldWin(l);
        for (let i = 0; i < l.length; i++) if ("focus" in l[i]) { if (m.go) l[i].postMessage(m); return l[i].focus(); }
        return self.clients.openWindow("./" + (m.go ? "?go=" + m.go + (m.slip ? "&slip=" + m.slip : "") + (m.row ? "&row=" + m.row : "") : ""));
      }));
      return;
    } }
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
    for (let i = 0; i < list.length; i++) { const c = list[i]; if ("focus" in c) { c.postMessage({ go: "inbox" }); return c.focus(); } }
    return self.clients.openWindow("./?go=inbox");
  }));
});
