// เว็บแคตตาล็อก — ข้อมูลร้านและสินค้าอยู่ใน data/products.js ที่โปรแกรมสร้างให้
(() => {
  const D = window.CATALOG;
  const $ = (id) => document.getElementById(id);
  if (!D) { $("list").innerHTML = '<div class="empty"><b>ยังไม่มีข้อมูลสินค้า</b></div>'; return; }

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (n) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  const collator = new Intl.Collator("th", { numeric: true, sensitivity: "base" });
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(`${k}:${D.shop}`)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(`${k}:${D.shop}`, JSON.stringify(v)); } catch { /* โหมดส่วนตัวเก็บไม่ได้ ใช้ต่อได้จนปิดหน้า */ } },
  };
  const NO_IMG = "data:image/svg+xml," + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><rect width='100' height='100' fill='#eef0f2'/><text x='50' y='54' font-size='10' text-anchor='middle' fill='#8a949e' font-family='sans-serif'>ไม่มีรูป</text></svg>");
  const img = (p) => p.image || NO_IMG;

  // ทุกสินค้ามี options อย่างน้อย 1 แบบ (ชื่อว่าง = ไม่มีตัวเลือก)
  const products = D.products.map((p, i) => ({ ...p, idx: i,
    hay: [p.code, p.name, p.group, p.type, p.detail, ...p.options.map((o) => o.name)].join(" ").toLowerCase() }));
  const byId = new Map(products.map((p) => [p.id, p]));
  const optOf = (p, name) => p?.options.find((o) => o.name === name);
  const lowest = (p) => p.options.reduce((m, o) => (o.price == null ? m : m == null ? o.price : Math.min(m, o.price)), null);
  const priceText = (n) => (n == null ? "สอบถามราคา" : `${money(n)} ฿`);
  function priceRange(p) {
    const list = p.options.map((o) => o.price).filter((x) => x != null);
    if (!list.length) return priceText(null);
    const lo = Math.min(...list), hi = Math.max(...list);
    return lo === hi ? priceText(lo) : `${money(lo)} – ${money(hi)} ฿`;
  }

  // ---------- สถานะ (อยู่ใน URL แชร์ลิงก์หมวดหรือคำค้นได้) ----------
  const NEW = "__new__";
  const state = { g: "", t: "", q: "", sort: "cat", v: "grid" };
  function readHash() {
    const h = new URLSearchParams(location.hash.slice(1));
    for (const k of ["g", "t", "q"]) state[k] = (h.get(k) || "").trim();
    state.sort = [...$("sort").options].some((o) => o.value === h.get("sort")) ? h.get("sort") : "cat";
    state.v = h.get("v") === "list" ? "list" : "grid";
    if (state.g && state.g !== NEW && !D.groups.some((g) => g.name === state.g)) state.g = state.t = "";
    $("q").value = state.q; $("sort").value = state.sort;
  }
  function writeHash() {
    const h = new URLSearchParams();
    for (const k of ["g", "t", "q"]) if (state[k]) h.set(k, state[k]);
    if (state.sort !== "cat") h.set("sort", state.sort);
    if (state.v !== "grid") h.set("v", state.v);
    history.replaceState(history.state, "", h.size ? "#" + h : location.pathname + location.search);
  }
  const inGroup = (p) => !state.g || (state.g === NEW ? p.isNew : p.group === state.g);
  const terms = () => state.q.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (p, ts) => ts.every((t) => p.hay.includes(t));

  // ---------- วาดหน้า ----------
  let visible = [];
  function highlight(text, ts) {
    if (!ts.length) return esc(text);
    const re = new RegExp(`(${ts.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
    return String(text).split(re).map((s, i) => (i % 2 ? `<mark>${esc(s)}</mark>` : esc(s))).join("");
  }
  function render() {
    const ts = terms(), pool = products.filter((p) => matches(p, ts));
    const tabs = [{ key: "", name: "ทั้งหมด", n: pool.length }];
    if (products.some((p) => p.isNew)) tabs.push({ key: NEW, name: "สินค้าเข้าใหม่", n: pool.filter((p) => p.isNew).length });
    for (const g of D.groups) tabs.push({ key: g.name, name: g.name, n: pool.filter((p) => p.group === g.name).length });
    $("tabs").innerHTML = tabs.map((t) => `<button class="tab" role="tab" data-g="${esc(t.key)}" aria-selected="${state.g === t.key}"${ts.length && !t.n ? ' style="opacity:.45"' : ""}>${esc(t.name)}<span class="n">${t.n}</span></button>`).join("");
    $("tabs").querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });

    const here = pool.filter(inGroup), counts = new Map();
    if (state.g && state.g !== NEW) for (const p of here) if (p.type) counts.set(p.type, (counts.get(p.type) || 0) + 1);
    $("types").innerHTML = counts.size > 1 || state.t
      ? `<button class="chip" data-t="" aria-pressed="${!state.t}">ทั้งหมด<span class="n">${here.length}</span></button>` + [...counts].map(([t, n]) =>
        `<button class="chip" data-t="${esc(t)}" aria-pressed="${state.t === t}">${esc(t)}<span class="n">${n}</span></button>`).join("") : "";

    // ลำดับปกติ = ลำดับในไฟล์ Excel เจ้าของร้านจัดเองได้
    const gi = (p) => D.groups.findIndex((g) => g.name === p.group);
    const byCat = (a, b) => gi(a) - gi(b) || a.idx - b.idx;
    visible = here.filter((p) => !state.t || p.type === state.t).sort(byCat);
    if (state.sort === "name") visible.sort((a, b) => collator.compare(a.name, b.name));
    if (state.sort.startsWith("price")) {
      const dir = state.sort === "price-desc" ? -1 : 1;
      visible.sort((a, b) => (lowest(a) == null) - (lowest(b) == null) || dir * (lowest(a) - lowest(b)) || byCat(a, b));
    }
    $("clear").hidden = !state.q;
    $("count").innerHTML = `<b>${visible.length.toLocaleString()}</b> รายการ${state.q ? ` · ค้นหา “${esc(state.q)}”` : ""}`;
    document.querySelectorAll("#view [data-v]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === state.v));

    if (!visible.length) {
      $("list").innerHTML = state.g && pool.length
        ? `<div class="empty"><b>ไม่พบในหมวดนี้</b>แต่พบ ${pool.length} รายการในหมวดอื่น<br><br><button class="chip" data-g="">ค้นหาทุกหมวด</button></div>`
        : '<div class="empty"><b>ไม่พบสินค้า</b>ลองค้นด้วยคำอื่น หรือเลือกหมวด “ทั้งหมด”</div>';
      return;
    }
    const draw = (list) => state.v === "list" ? `<div class="rows">${list.map((p) => rows(p, ts)).join("")}</div>` : `<div class="grid">${list.map((p) => card(p, ts)).join("")}</div>`;
    $("list").innerHTML = state.sort !== "cat" || (state.g && state.g !== NEW) ? draw(visible)
      : D.groups.map((g) => [g.name, visible.filter((p) => p.group === g.name)]).filter(([, l]) => l.length)
        .map(([g, l]) => `<h2 class="section-title">${esc(g)}<span>${l.length} รายการ</span></h2>${draw(l)}`).join("");
  }
  const badges = (p) => (p.out ? '<span class="badge out">หมด</span>' : p.isNew ? '<span class="badge">ใหม่</span>' : "");
  function card(p, ts) {
    const n = inCart(p.id);
    return `<div class="card${p.out ? " out" : ""}" data-i="${p.idx}" tabindex="0" role="button" aria-label="${esc(p.name)}">
      <div class="thumb"><img src="${esc(img(p))}" alt="${esc(p.name)}" loading="lazy"><div class="badges">${badges(p)}</div>
        ${p.out ? "" : `<button class="add${n ? " in" : ""}" data-add="${esc(p.id)}" aria-label="ใส่ตะกร้า ${esc(p.name)}">${n || "+"}</button>`}</div>
      <div class="info">${p.code ? `<span class="code">${highlight(p.code, ts)}</span>` : ""}<div class="name">${highlight(p.name, ts)}</div>
        <div class="price">${esc(priceRange(p))}</div></div></div>`;
  }
  const rows = (p, ts) => p.options.map((o) => `<div class="row${p.out ? " out" : ""}">
      <img src="${esc(img(p))}" alt="" loading="lazy" data-i="${p.idx}">
      <div>${p.code ? `<span class="code">${highlight(p.code, ts)}</span> ` : ""}<div>${highlight(p.name, ts)}</div>${o.name ? `<div class="l-opt">${highlight(o.name, ts)}</div>` : ""}</div>
      <div class="r-price">${esc(priceText(o.price))}</div>
      ${p.out ? '<span class="badge out">หมด</span>' : stepper(p.id, o.name, inCart(p.id, o.name))}</div>`).join("");
  const stepper = (id, opt, n) => `<div class="step" data-id="${esc(id)}" data-opt="${esc(opt)}">
      <button data-step="-1" aria-label="ลด">−</button><input value="${n}" inputmode="numeric" aria-label="จำนวน"><button data-step="1" aria-label="เพิ่ม">+</button></div>`;

  // ---------- ตะกร้า: [{ id, opt, qty }] ราคาอ่านจากข้อมูลล่าสุดเสมอ ----------
  const saved = store.get("cart", []);
  let cart = (Array.isArray(saved) ? saved : []).filter((l) => l && byId.has(l.id) && !byId.get(l.id).out && optOf(byId.get(l.id), l.opt) && l.qty > 0);
  const inCart = (id, opt) => cart.reduce((s, l) => s + (l.id === id && (opt === undefined || l.opt === opt) ? l.qty : 0), 0);
  function setQty(id, opt, qty) {
    const n = Math.min(Math.max(Math.floor(Number(qty)) || 0, 0), 99999);
    const line = cart.find((l) => l.id === id && l.opt === opt);
    if (line) { if (n) line.qty = n; else cart = cart.filter((l) => l !== line); }
    else if (n) cart.push({ id, opt, qty: n });
    store.set("cart", cart);
    drawTotals();
  }
  const lineName = (l) => [byId.get(l.id).code, byId.get(l.id).name].filter(Boolean).join(" ") + (l.opt ? ` (${l.opt})` : "");
  function order() {
    let total = 0, pieces = 0, ask = 0;
    const lines = cart.map((l, i) => {
      const price = optOf(byId.get(l.id), l.opt).price;
      pieces += l.qty;
      if (price == null) { ask++; return `${i + 1}. ${lineName(l)} x ${money(l.qty)} = รอแจ้งราคา`; }
      total += price * l.qty;
      return `${i + 1}. ${lineName(l)} x ${money(l.qty)} = ${money(price * l.qty)}`;
    });
    total = Math.round(total * 100) / 100;
    const name = $("cName").value.trim(), note = $("cNote").value.trim();
    const text = [`สั่งซื้อ ${D.shop}`, ...(name ? [`ชื่อ: ${name}`] : []), ...lines, `รวม ${money(pieces)} ชิ้น ${money(total)} บาท${ask ? ` (ยังไม่รวม ${ask} รายการที่รอแจ้งราคา)` : ""}`,
      ...(note ? [`หมายเหตุ: ${note}`] : [])].join("\n");
    return { text, total, pieces, ask };
  }
  // มี LINE OA (@ชื่อ) = เปิดแชตร้านพร้อมข้อความ ไม่มี = ให้ลูกค้าเลือกห้องแชตเอง
  const oa = /^@[\w.-]+$/.test(D.line || "") ? D.line : "";
  const lineUrl = (text) => (oa ? `https://line.me/R/oaMessage/${encodeURIComponent(oa)}/?${encodeURIComponent(text)}` : `https://line.me/R/share?text=${encodeURIComponent(text)}`);
  const TOO_LONG = 7000;            // ลิงก์ยาวกว่านี้บางเครื่องเปิดไม่ขึ้น ให้คัดลอกแทน
  function drawTotals() {
    const o = order();
    $("cFoot").hidden = !cart.length;
    $("cTotal").innerHTML = `${money(o.total)} บาท${o.ask ? `<br><small>รอแจ้งราคา ${o.ask} รายการ</small>` : ""}`;
    const url = lineUrl(o.text);
    $("cLine").href = url.length <= TOO_LONG ? url : oa ? `https://line.me/R/ti/p/${encodeURIComponent(oa)}` : "https://line.me/R/";
    $("cLine").dataset.long = url.length > TOO_LONG ? "1" : "";
    $("fab").hidden = !cart.length;
    $("fabN").textContent = money(o.pieces);
    $("fabT").textContent = o.total ? `${money(o.total)} ฿` : "";
    $("cList").querySelectorAll("[data-sum]").forEach((el) => { const l = cart[+el.dataset.sum]; if (l) el.textContent = lineSum(l); });
  }
  const lineSum = (l) => { const p = optOf(byId.get(l.id), l.opt).price; return p == null ? "รอแจ้งราคา" : `${money(p * l.qty)} ฿`; };
  function drawCart() {
    $("cList").innerHTML = cart.length ? cart.map((l, i) => {
      const p = byId.get(l.id);
      return `<div class="line"><img src="${esc(img(p))}" alt=""><div class="l-name">${esc(p.name)}${l.opt ? `<div class="l-opt">${esc(l.opt)}</div>` : ""}</div>
        <button class="l-del" data-del="${i}" aria-label="ลบ ${esc(p.name)}">×</button>
        <div class="l-row">${stepper(l.id, l.opt, l.qty)}<span class="l-opt">x ${esc(priceText(optOf(p, l.opt).price))}</span><span class="l-total" data-sum="${i}">${lineSum(l)}</span></div></div>`;
    }).join("") : '<div class="c-empty">ยังไม่มีสินค้าในตะกร้า</div>';
    drawTotals();
  }

  // ---------- หน้าต่างซ้อน: ปุ่มย้อนกลับของมือถือปิดหน้าต่าง ไม่ออกจากเว็บ ----------
  const stack = [];
  let opener = null;
  function open(id) {
    if (stack.includes(id)) return;
    if (!stack.length) opener = document.activeElement;
    stack.push(id); show();
    history.pushState({ depth: stack.length }, "");
    $(id === "cart" ? "cClose" : "vClose").focus({ preventScroll: true });
  }
  const close = () => { if (stack.length) history.back(); };
  function show() {
    $("viewer").hidden = !stack.includes("viewer");
    $("cart").hidden = $("cartBg").hidden = !stack.includes("cart");
    document.body.style.overflow = stack.length ? "hidden" : "";
  }
  addEventListener("popstate", (e) => {
    const depth = e.state?.depth || 0, had = stack.length;
    if (depth >= had) return;
    stack.length = depth; show();
    if (!depth) { writeHash(); render(); opener?.isConnected && opener.focus({ preventScroll: true }); }
  });

  // ---------- ดูสินค้า ----------
  let cur = 0, vOpt = "";
  function view(p, opt) {
    cur = visible.indexOf(p);
    vOpt = opt ?? (p.options.length === 1 ? p.options[0].name : "");
    $("vImg").src = img(p); $("vImg").alt = p.name;
    $("vName").textContent = [p.code, p.name].filter(Boolean).join("  ");
    $("vDetail").textContent = p.detail || "";
    $("vCount").textContent = `${cur + 1} / ${visible.length}`;
    $("vPrev").hidden = $("vNext").hidden = visible.length < 2;
    drawOpts(p);
    open("viewer");
  }
  function drawOpts(p) {
    const many = p.options.length > 1, sel = many && !vOpt ? null : optOf(p, vOpt);
    $("vPrice").textContent = sel ? priceText(sel.price) : priceRange(p);
    $("vOpts").innerHTML = many ? p.options.map((o) => `<button class="opt" data-o="${esc(o.name)}" aria-pressed="${o.name === vOpt}">${esc(o.name)} · ${esc(priceText(o.price))}</button>`).join("") : "";
    const n = sel ? inCart(p.id, vOpt) : 0;
    $("vAdd").disabled = p.out || !sel;
    $("vAdd").textContent = p.out ? "สินค้าหมด" : !sel ? "เลือกแบบก่อน" : n ? `ใส่ตะกร้าเพิ่ม (มี ${n})` : "ใส่ตะกร้า";
  }
  const move = (d) => { const p = visible[(cur + d + visible.length) % visible.length]; if (p) view(p); };
  function add(p, opt) { setQty(p.id, opt, inCart(p.id, opt) + 1); toast(`ใส่ตะกร้าแล้ว ${p.name}${opt ? ` (${opt})` : ""}`); }

  let toastTimer;
  function toast(msg) { const t = $("toast"); t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 2200); }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch {
      const ta = Object.assign(document.createElement("textarea"), { value: text });
      document.body.append(ta); ta.select(); const ok = document.execCommand("copy"); ta.remove(); return ok;
    }
  }

  // ---------- เหตุการณ์ ----------
  const update = (top) => { writeHash(); render(); if (top) scrollTo({ top: 0 }); };
  $("tabs").onclick = (e) => { const b = e.target.closest("[data-g]"); if (b) { state.g = b.dataset.g; state.t = ""; update(true); } };
  $("types").onclick = (e) => { const b = e.target.closest("[data-t]"); if (b) { state.t = b.dataset.t; update(); } };
  $("view").onclick = (e) => { const b = e.target.closest("[data-v]"); if (b) { state.v = b.dataset.v; update(); } };
  $("sort").onchange = (e) => { state.sort = e.target.value; update(); };
  let timer;
  $("q").oninput = () => { clearTimeout(timer); timer = setTimeout(() => { state.q = $("q").value.trim(); state.t = ""; update(); }, 180); };
  $("clear").onclick = () => { $("q").value = state.q = ""; update(); $("q").focus(); };
  document.querySelector("[data-home]").onclick = (e) => { e.preventDefault(); state.g = state.t = state.q = $("q").value = ""; update(true); };
  $("list").onclick = (e) => {
    const g = e.target.closest("[data-g]"); if (g) { state.g = state.t = ""; return update(true); }
    const a = e.target.closest("[data-add]");
    if (a) {
      const p = byId.get(a.dataset.add);
      if (p.options.length > 1) return view(p);
      add(p, p.options[0].name);
      a.textContent = inCart(p.id); a.classList.add("in"); return;
    }
    const c = e.target.closest("[data-i]"); if (c) view(products[+c.dataset.i]);
  };
  $("list").onkeydown = (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.classList.contains("card")) { e.preventDefault(); e.target.click(); } };
  // ปุ่ม − + และช่องจำนวน ใช้ร่วมกันทั้งมุมมองรายการและในตะกร้า
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-step]"); if (!b) return;
    const s = b.closest(".step"), inp = s.querySelector("input"), n = Math.max(0, (Math.floor(Number(inp.value)) || 0) + +b.dataset.step);
    inp.value = n; setQty(s.dataset.id, s.dataset.opt, n);
    if (!n && s.closest("#cart")) drawCart();
  });
  document.addEventListener("input", (e) => { const s = e.target.closest(".step"); if (s && e.target.value.trim() !== "" && Number(e.target.value) > 0) setQty(s.dataset.id, s.dataset.opt, e.target.value); });
  document.addEventListener("change", (e) => {
    const s = e.target.closest(".step"); if (!s) return;
    setQty(s.dataset.id, s.dataset.opt, e.target.value); e.target.value = inCart(s.dataset.id, s.dataset.opt);
    if (s.closest("#cart")) drawCart();
  });
  $("vOpts").onclick = (e) => { const b = e.target.closest("[data-o]"); if (b) { vOpt = b.dataset.o; drawOpts(visible[cur]); } };
  $("vAdd").onclick = () => { add(visible[cur], vOpt); drawOpts(visible[cur]); };
  $("vPrev").onclick = () => move(-1); $("vNext").onclick = () => move(1);
  $("vClose").onclick = $("cClose").onclick = $("cartBg").onclick = close;
  $("vStage").onclick = (e) => { if (e.target === $("vStage")) close(); };
  let touchX = null;
  $("vStage").addEventListener("touchstart", (e) => { touchX = e.touches[0].clientX; }, { passive: true });
  $("vStage").addEventListener("touchend", (e) => { const dx = e.changedTouches[0].clientX - (touchX ?? e.changedTouches[0].clientX); touchX = null; if (Math.abs(dx) > 50) move(dx < 0 ? 1 : -1); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
    if (stack.at(-1) === "viewer") { if (e.key === "ArrowLeft") move(-1); if (e.key === "ArrowRight") move(1); }
  });
  $("fab").onclick = () => { drawCart(); open("cart"); };
  $("cList").onclick = (e) => { const b = e.target.closest("[data-del]"); if (b) { const l = cart[+b.dataset.del]; setQty(l.id, l.opt, 0); drawCart(); } };
  $("cName").value = store.get("name", "");
  $("cName").oninput = () => { store.set("name", $("cName").value); drawTotals(); };
  $("cNote").oninput = drawTotals;
  $("cCopy").onclick = async () => toast((await copy(order().text)) ? "คัดลอกแล้ว วางในแชตร้านได้เลย" : "คัดลอกไม่ได้");
  $("cLine").onclick = () => { if ($("cLine").dataset.long) copy(order().text).then((ok) => toast(ok ? "รายการยาว คัดลอกให้แล้ว วางในแชตได้เลย" : "รายการยาวเกินไป กดคัดลอกแทน")); };
  $("cClear").onclick = () => { if (confirm("ล้างสินค้าทั้งหมดในตะกร้า?")) { cart = []; store.set("cart", cart); drawCart(); } };
  addEventListener("hashchange", () => { readHash(); render(); });
  document.addEventListener("error", (e) => { if (e.target.tagName === "IMG" && !e.target.src.startsWith("data:")) e.target.src = NO_IMG; }, true);

  // ---------- เริ่ม ----------
  if (D.logo) { $("logo").classList.add("img"); $("logo").innerHTML = `<img src="${esc(D.logo)}" alt="${esc(D.shop)}">`; } else $("logo").textContent = D.shop;
  $("tagline").textContent = D.tagline || (D.logo ? D.shop : "รายการสินค้า");
  $("subtitle").textContent = `${products.length.toLocaleString()} รายการ · ${D.groups.length} หมวด`;
  $("favicon").href = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' rx='14' fill='${D.color}'/><text x='32' y='43' font-family='sans-serif' font-weight='900' font-size='30' fill='white' text-anchor='middle'>${esc([...D.shop][0])}</text></svg>`);
  const contact = [D.phone && `โทร <a href="tel:${esc(D.phone.replace(/[^\d+]/g, ""))}">${esc(D.phone)}</a>`, D.line && `LINE ${oa ? `<a href="https://line.me/R/ti/p/${encodeURIComponent(oa)}" target="_blank" rel="noopener">${esc(oa)}</a>` : esc(D.line)}`].filter(Boolean).join(" · ");
  $("footer").innerHTML = `${contact ? `<div class="contact">${contact}</div>` : ""}${esc(D.shop)} · อัปเดต ${esc(D.updated)}${D.footer ? ` · ${esc(D.footer)}` : ""}`;
  history.replaceState(null, "", location.href);
  readHash(); render(); drawCart();
})();
