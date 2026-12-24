// ส่งตะกร้า/คำสั่งซื้อของลูกค้าไปเก็บที่ Google Sheet (ผ่าน Google Apps Script)
// ปลายทางมาจาก shop.json -> track_endpoint ถ้าไม่ได้ตั้งไว้ ไฟล์นี้จะไม่ทำอะไรเลย
// ต้องโหลดหลัง data/products.js และ shared.js
window.ShopTrack = (() => {
  const D = window.BPO_DATA || {};
  const URL_ = D.track || "";
  const off = { cart() {}, order() {}, enabled: false };
  if (!URL_) return off;

  // รหัสลูกค้าแบบสุ่ม เก็บในเครื่องลูกค้าเอง (ไม่มีชื่อ/เบอร์/อีเมล) ใช้แยกว่าเป็นคนละคน
  let visitor;
  try {
    visitor = localStorage.getItem("shopVisitor");
    if (!visitor) {
      visitor = Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
      localStorage.setItem("shopVisitor", visitor);
    }
  } catch {
    visitor = "ไม่ทราบ";
  }

  const page = location.pathname.endsWith("order.html") ? "หน้าสั่งรายการ" : "หน้าแคตตาล็อก";

  function send(body) {
    try {
      // no-cors: ไม่ต้องรอผลตอบกลับ และไม่ติด preflight ของ Apps Script
      fetch(URL_, {
        method: "POST",
        mode: "no-cors",
        keepalive: true,
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(body),
      }).catch(() => {});
    } catch {}
  }

  const num = (v) => { const n = parseFloat(String(v).replace(/,/g, "")); return isFinite(n) ? n : 0; };
  const lineOf = (l) => ({
    name: l.name + (String(l.variant || "").trim() ? ` (${String(l.variant).trim()})` : ""),
    qty: num(l.qty),
    price: String(l.price ?? "").trim(),
  });

  function totals(cart) {
    let pieces = 0, total = 0;
    for (const l of cart) { pieces += num(l.qty); total += num(l.qty) * num(l.price); }
    return { lines: cart.length, pieces, total };
  }

  let timer = null, pending = null;
  function flush() {
    clearTimeout(timer);
    timer = null;
    if (pending) { send(pending); pending = null; }
  }

  return {
    enabled: true,
    visitor,
    // ตะกร้าเปลี่ยน: รอ 8 วินาทีแล้วค่อยส่งทีเดียว (กดเพิ่มลดหลายครั้งติดกันจะไม่ยิงรัว)
    cart(cartLines) {
      pending = { t: "cart", shop: D.shop, visitor, page, items: cartLines.map(lineOf), ...totals(cartLines) };
      clearTimeout(timer);
      timer = setTimeout(flush, 8000);
    },
    // กดคัดลอก/ส่งไลน์ = ถือว่าสั่ง ส่งทันที
    order(cartLines, { note = "", text = "", how = "" } = {}) {
      flush();
      send({ t: "order", shop: D.shop, visitor, page, how, note, text,
             items: cartLines.map(lineOf), ...totals(cartLines) });
    },
    flush,
  };
})();

// ออกจากหน้า/สลับแท็บ: ส่งของที่ค้างอยู่ทันที ไม่ต้องรอครบ 8 วินาที
if (window.ShopTrack?.enabled) {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") window.ShopTrack.flush();
  });
  window.addEventListener("pagehide", () => window.ShopTrack.flush());
}
