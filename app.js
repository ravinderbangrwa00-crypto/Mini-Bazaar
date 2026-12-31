(function (MB) {
  "use strict";

  MB.render = function () {
    const active = document.activeElement, aid = active?.id || null;
    const sel = (active && typeof active.selectionStart === "number") ? active.selectionStart : null;
    const A = MB.APP;
    const langOpt = MB.SUPPORTED_LANGUAGES.find(l => l.code === A.lang) || MB.SUPPORTED_LANGUAGES[0];
    document.documentElement.dir = langOpt.isRtl ? "rtl" : "ltr";

    const shell = document.getElementById("shell");
    if (A.screen === "OWNER") {
      shell.innerHTML = MB.renderOwner();
      if (A.ownerJarvisOpen) setTimeout(() => MB.Jarvis.drawLoop(), 20);
      if (A.ownerTab === "REPORTS") setTimeout(() => MB.drawReportChart(), 20);
    } else {
      const calc = MB.calcCart();
      const showHdr = A.screen === "HOME" || A.screen === "CATEGORIES";
      const showNav = ["HOME", "CATEGORIES", "SUPPORT", "ORDERS"].includes(A.screen);
      const notifs = A.orders.filter(o => o.status !== "delivered" && o.status !== "cancelled").length;
      shell.innerHTML = `${showHdr ? MB.renderHeader(calc, notifs) : ""}<main class="main">${MB.renderShopScreen(calc)}</main>${showNav ? MB.renderBottomNav(calc) : ""}`;
    }

    if (aid) {
      const el = document.getElementById(aid);
      if (el) { el.focus(); if (sel !== null && el.setSelectionRange) try { el.setSelectionRange(sel, sel); } catch (_) {} }
    }
    const wm = document.getElementById("waMsgs"); if (wm) wm.scrollTop = wm.scrollHeight;
  };

  document.addEventListener("click", async e => {
    const btn = e.target.closest("[data-act]"); if (!btn) return;
    const act = btn.dataset.act, A = MB.APP, t = MB.t, esc = MB.esc;

    switch (act) {
      case "close-modal": MB.closeModal(); break;
      case "go-own": A.screen = "OWNER"; MB.render(); break;
      case "exit-own": MB.refreshMerged(); A.screen = "HOME"; MB.render(); break;
      case "nav": A.screen = btn.dataset.sc; MB.render(); break;
      case "retry": MB.loadLive(false); break;
      case "cat": A.selectedCategory = btn.dataset.c; MB.render(); break;
      case "pick-cat": A.selectedCategory = btn.dataset.c; A.screen = "HOME"; MB.render(); break;
      case "clear-off": A.activeOfferFilterId = null; MB.render(); break;
      case "filter-off": A.activeOfferFilterId = Number(btn.dataset.id); MB.render(); break;
      case "add-combo": {
        const o = A.offers.find(x => x.id === Number(btn.dataset.id));
        if (o) {
          o.comboProductIds.forEach(pid => {
            const p = A.products.find(x => x.id === pid);
            if (p) { const sz = p.sizes?.find(s => s.qty > 0)?.size || ""; const k = `${p.id}|${sz}`; A.cart[k] = { key: k, productId: p.id, size: sz, qty: (A.cart[k]?.qty || 0) + 1 }; }
          });
          MB.Storage.set("cart", A.cart); A.screen = "CART"; MB.showToast(t("addedCart")); MB.render();
        }
        break;
      }
      case "clr-srch": A.searchQuery = ""; A.photoFilterLabel = ""; MB.render(); break;
      case "avail": A.onlyAvailable = !A.onlyAvailable; MB.render(); break;
      case "wish-f": A.onlyWishlist = !A.onlyWishlist; MB.render(); break;
      case "hero": if (Number(btn.dataset.oid)) { A.activeOfferFilterId = Number(btn.dataset.oid); MB.render(); } break;
      case "wish": {
        e.stopPropagation();
        const id = Number(btn.dataset.id), p = A.products.find(x => x.id === id);
        if (p) { if (A.wishlist[id] != null) delete A.wishlist[id]; else A.wishlist[id] = p.sellPrice; MB.Storage.set("wishlist", A.wishlist); MB.render(); }
        break;
      }
      case "open-prod": {
        const id = Number(btn.dataset.id), p = A.products.find(x => x.id === id);
        if (p) {
          A.detailProductId = id; A.detailQty = 1; A.detailPhotoIdx = 0; A.detailPinMsg = "";
          const av = (p.sizes || []).filter(s => s.qty > 0);
          A.detailSize = av.length === 1 ? av[0].size : "";
          A.recentViewedIds = [id, ...A.recentViewedIds.filter(x => x !== id)].slice(0, 10);
          MB.Storage.set("recent", A.recentViewedIds); A.screen = "DETAIL"; MB.render();
        }
        break;
      }
      case "thumb": A.detailPhotoIdx = Number(btn.dataset.i); MB.render(); break;
      case "share-prod": {
        const p = A.products.find(x => x.id === Number(btn.dataset.id));
        if (p) { const txt = `${p.name} — ${MB.formatMoney(p.sellPrice)} | ${A.settings.shopName}, ${A.settings.shopAddress}`; if (navigator.share) navigator.share({ title: p.name, text: txt }).catch(() => {}); else { navigator.clipboard?.writeText(txt); MB.showToast("Details copied ✓"); } }
        break;
      }
      case "chk-pin": {
        const p = (document.getElementById("detPinInp")?.value || "").replace(/\D/g, "").slice(0, 6);
        if (!/^[1-9]\d{5}$/.test(p)) return MB.showToast(t("errPin"), true);
        A.deliverPin = p; MB.Storage.set("deliver_pin", p);
        A.detailPinMsg = `✓ ${t("pinOk", { pin: p, d: A.settings.deliveryTime })}`; MB.render();
        break;
      }
      case "notify-stock": {
        const ph = MB.cleanPhone(document.getElementById("notifyPhone").value), nm = document.getElementById("notifyName").value.trim();
        if (ph.length !== 10) return MB.showToast(t("errMobile"), true);
        const p = A.products.find(x => x.id === Number(btn.dataset.id));
        try { if (p && !p.isLocalOwnerItem) await MB.SB.rpc("mb_notify_stock", { p_product_id: p.id, p_product_name: p.name, p_size: A.detailSize, p_color: p.color, p_name: nm, p_phone: ph }); } catch (_) {}
        MB.showToast(t("notifyDone")); break;
      }
      case "pick-sz": A.detailSize = btn.dataset.sz; A.detailQty = 1; MB.render(); break;
      case "dqty": { const p = A.products.find(x => x.id === A.detailProductId); if (p) { const mx = A.detailSize ? MB.qtyForSize(p, A.detailSize) : p.qty, nx = A.detailQty + Number(btn.dataset.d); if (nx >= 1 && nx <= mx) { A.detailQty = nx; MB.render(); } } break; }
      case "add-cart": case "buy-now": {
        const p = A.products.find(x => x.id === Number(btn.dataset.id)); if (!p) break;
        if (p.sizes?.length && !A.detailSize) return MB.showToast(t("pickSize"), true);
        const k = `${p.id}|${A.detailSize}`, cur = A.cart[k]?.qty || 0, mx = MB.qtyForSize(p, A.detailSize);
        if (cur + A.detailQty > mx) return MB.showToast(t("onlyLeft", { n: mx }), true);
        A.cart[k] = { key: k, productId: p.id, size: A.detailSize, qty: cur + A.detailQty }; MB.Storage.set("cart", A.cart);
        if (act === "buy-now") A.screen = "CHECKOUT"; else MB.showToast(t("addedCart")); MB.render(); break;
      }
      case "cqty": { const k = btn.dataset.k, d = Number(btn.dataset.d), it = A.cart[k], p = it && A.products.find(x => x.id === it.productId); if (it && p) { const n = it.qty + d; if (n <= 0) delete A.cart[k]; else if (n <= MB.qtyForSize(p, it.size)) A.cart[k].qty = n; MB.Storage.set("cart", A.cart); MB.render(); } break; }
      case "crem": delete A.cart[btn.dataset.k]; MB.Storage.set("cart", A.cart); MB.render(); break;
      case "cwish": { const it = A.cart[btn.dataset.k], p = it && A.products.find(x => x.id === it.productId); if (p) A.wishlist[p.id] = p.sellPrice; delete A.cart[btn.dataset.k]; MB.Storage.set("cart", A.cart); MB.Storage.set("wishlist", A.wishlist); MB.showToast("Moved to Wishlist 🤍"); MB.render(); break; }
      case "apply-cp": A.appliedCouponCode = (document.getElementById("couponInp")?.value || "").trim().toUpperCase() || null; MB.render(); break;
      case "confirm-ord": {
        const nm = document.getElementById("coName").value.trim(), ph = MB.cleanPhone(document.getElementById("coPhone").value);
        const ad = document.getElementById("coAddr").value.trim(), vil = document.getElementById("coVillage").value.trim();
        const pin = document.getElementById("coPin").value.replace(/\D/g, "").slice(0, 6), nt = document.getElementById("coNote").value.trim();
        const pm = document.querySelector("input[name='payMode']:checked")?.value || "UPI";
        if (nm.length < 2) return MB.showToast(t("errName"), true); if (ph.length !== 10) return MB.showToast(t("errMobile"), true);
        if (ad.length < 5) return MB.showToast(t("errAddress"), true); if (pin.length !== 6) return MB.showToast(t("errPin"), true);
        const calc = MB.calcCart(), code = "MB-" + (1000 + Math.floor(Math.random() * 9000)) + "-" + Math.random().toString(36).slice(2, 8).toUpperCase();
        const ord = { orderCode: code, name: nm, phone: ph, address: ad, village: vil, pincode: pin, note: nt, status: "new", paymentStatus: "pending", paymentMode: pm, items: calc.items.map(r => ({ productId: r.product.id, name: r.product.name, size: r.item.size, qty: r.item.qty, price: r.product.sellPrice })), subtotal: calc.subtotal, discount: calc.offerDiscount + calc.couponDiscount + calc.coinsDiscount, deliveryCharge: calc.deliveryCharge, grandTotal: calc.total, proof: "local", createdAt: new Date().toISOString() };
        if (pm === "UPI" && A.settings.upiId && !calc.items.some(r => r.product.isLocalOwnerItem)) {
          try { const srv = await MB.SB.rpc("mb_place_order", { p_order: { order_code: code, name: nm, phone: ph, address: ad, village: vil, pincode: pin, payment_mode: "UPI", note: nt }, p_items: calc.items.map(r => ({ product_id: r.product.id, size: r.item.size, qty: r.item.qty })) }); Object.assign(ord, MB.SB.parseOrder(srv, "placed")); } catch (_) {}
        }
        MB.upsertOrder(ord);
        A.profile = { ...A.profile, name: nm, phone: ph, address: ad, village: vil, pincode: pin, note: nt, miniCoins: Math.max(0, (A.profile.miniCoins || 0) - calc.coinsUsed + calc.coinsEarned) };
        MB.Storage.set("profile", A.profile); A.cart = {}; MB.Storage.set("cart", {}); A.activePayOrderCode = ord.orderCode; A.screen = "PAY"; MB.render(); break;
      }
      case "pay-claim": { const o = A.orders.find(x => x.orderCode === btn.dataset.code); if (o) { o.paymentPayerName = (document.getElementById("payPayerInp")?.value || o.name).trim(); o.paymentUtr = (document.getElementById("payUtrInp")?.value || "").trim(); o.paymentTimeIso = new Date().toISOString(); if (o.paymentStatus !== "paid") o.paymentStatus = "claimed"; MB.upsertOrder(o); MB.showToast("Payment details saved ✓"); MB.render(); } break; }
      case "wa-pay": { const o = A.orders.find(x => x.orderCode === btn.dataset.code); if (o) MB.openWhatsApp(A.settings.whatsappNumber, `⚠️ Payment Issue\nOrder: ${o.orderCode}\nPaid by: ${o.paymentPayerName || o.name}\nAmount: ${MB.formatMoney(o.grandTotal)}\nUTR: ${o.paymentUtr}`); break; }
      case "open-pay": A.activePayOrderCode = btn.dataset.code; A.screen = "PAY"; MB.render(); break;
      case "cancel-ord": { const o = A.orders.find(x => x.orderCode === btn.dataset.code); if (o && confirm(t("cancelAsk"))) { if (o.proof !== "local") try { await MB.SB.rpc("mb_cancel_order", { p_code: o.orderCode, p_phone: o.phone }); } catch (_) {} o.status = "cancelled"; MB.upsertOrder(o); MB.showToast(t("cancelledDone")); MB.render(); } break; }
      case "trk-ord": { const ph = MB.cleanPhone(document.getElementById("trkPhone").value), cd = document.getElementById("trkCode").value.trim().toUpperCase(); if (ph.length !== 10) return MB.showToast(t("errMobile"), true); if (cd) { try { const srv = await MB.SB.rpc("mb_track_order", { p_code: cd, p_phone: ph }); if (srv) MB.upsertOrder(MB.SB.parseOrder(srv, "tracked")); } catch (_) {} } A.orderFilterPhone = ph; A.focusOrderCode = cd || null; MB.render(); break; }
      case "clr-ord-f": A.orderFilterPhone = ""; MB.render(); break;
      case "open-lang": MB.openModal(`<div class="modal-bg" data-act="close-modal"><div class="modal-sheet" onclick="event.stopPropagation()"><h3>🌐 ${esc(t("langTitle"))}</h3>${MB.SUPPORTED_LANGUAGES.map(l => `<div data-act="set-lang" data-l="${l.code}" style="padding:12px;border-bottom:1px solid #f0f0f0;font-weight:700;cursor:pointer">${l.code === A.lang ? "✓ " : ""}${esc(l.label)} <span style="color:#6B7280;font-weight:400">(${esc(l.english)})</span></div>`).join("")}</div></div>`); break;
      case "set-lang": A.lang = btn.dataset.l; MB.Storage.set("pref_lang", A.lang); MB.closeModal(); MB.render(); break;
      case "open-pin": MB.openModal(`<div class="dialog-bg" data-act="close-modal"><div class="dialog-card" onclick="event.stopPropagation()"><h3>📍 ${esc(t("deliverTo"))}</h3><input id="pinDlgInp" class="field" type="tel" maxlength="6" placeholder="${esc(t("pinPh"))}" value="${esc(A.deliverPin)}"/><button class="btn-primary" style="margin-top:10px" data-act="save-pin">${esc(t("save"))}</button></div></div>`); break;
      case "save-pin": { const p = (document.getElementById("pinDlgInp")?.value || "").replace(/\D/g, "").slice(0, 6); if (!/^[1-9]\d{5}$/.test(p)) return MB.showToast(t("errPin"), true); A.deliverPin = p; MB.Storage.set("deliver_pin", p); MB.closeModal(); MB.render(); const area = await MB.SB.lookupPin(p); if (area) { A.deliverArea = area; MB.Storage.set("deliver_area", area); MB.render(); } break; }
      case "size-guide": MB.openModal(`<div class="modal-bg" data-act="close-modal"><div class="modal-sheet" onclick="event.stopPropagation()"><h3>📏 Size Guide</h3><p>S: 36" | M: 38" | L: 40" | XL: 42" | XXL: 44"</p><p>Jeans Waist: 28, 30, 32, 34, 36, 38</p></div></div>`); break;
      case "voice-srch": { const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return MB.showToast("Voice search unavailable", true); const r = new SR(); r.lang = "hi-IN"; r.onresult = ev => { A.searchQuery = ev.results?.[0]?.[0]?.transcript || ""; A.screen = "HOME"; MB.render(); }; r.start(); break; }
      case "start-sup": { const nm = document.getElementById("supName").value.trim(), ph = MB.cleanPhone(document.getElementById("supPhone").value); if (nm.length < 2) return MB.showToast(t("errName"), true); if (ph.length !== 10) return MB.showToast(t("errMobile"), true); A.supportStarted = true; A.supportName = nm; A.supportPhone = ph; MB.Storage.set("sup", { s: 1, n: nm, p: ph }); MB.render(); break; }
      case "chip-send": case "chat-send": {
        const txt = act === "chip-send" ? btn.dataset.txt : (document.getElementById("chatInp")?.value || "").trim(); if (!txt) break;
        A.supportMessages.push({ sender: "customer", text: txt, photo: "", recs: [] }); A.goluTyping = true; MB.render();
        setTimeout(() => { const g = MB.Golu.reply(txt, false); A.supportMessages.push({ sender: "golu", text: g.text, photo: "", recs: g.recs }); A.goluTyping = false; MB.Storage.set("sup_msgs", A.supportMessages.slice(-60)); MB.render(); }, 450);
        break;
      }
      // Owner Handlers
      case "own-pm": A.ownerUsePin = btn.dataset.v === "1"; MB.render(); break;
      case "own-lpass": { const r = MB.Sec.isConfigured() ? await MB.Sec.verifyPass(document.getElementById("ownUserInp").value, document.getElementById("ownPassInp").value) : await MB.Sec.setup(document.getElementById("ownUserInp").value, document.getElementById("ownPassInp").value, document.getElementById("ownPinSetup")?.value || ""); if (r.ok) { A.ownerAuth = true; A.ownerAuthErr = ""; MB.logAudit("LOGIN_OK", "Password login"); MB.refreshMerged(); } else A.ownerAuthErr = r.locked ? `Locked ${r.locked}s` : (r.err || `Wrong (${r.left} left)`); MB.render(); break; }
      case "own-lpin": { const r = await MB.Sec.verifyPin(document.getElementById("ownPinInp").value); if (r.ok) { A.ownerAuth = true; A.ownerAuthErr = ""; MB.logAudit("LOGIN_PIN", "PIN login"); MB.refreshMerged(); } else A.ownerAuthErr = r.locked ? `Locked ${r.locked}s` : `Wrong PIN (${r.left} left)`; MB.render(); break; }
      case "ologout": A.ownerAuth = false; MB.logAudit("LOGOUT", "Locked"); MB.render(); break;
      case "otab": {
        const tb = btn.dataset.t;
        if (tb !== "JARVIS" && tb !== "DASHBOARD") MB.Jarvis.observe("tab_" + tb.toLowerCase(), tb);
        if (tb === "JARVIS") { A.ownerJarvisOpen = true; A.ownerJarvisHud = false; MB.render(); setTimeout(() => { const d = MB.Jarvis.scanDoctor(); MB.Jarvis.speak(`Hello Sir, main Jarvis hoon. ${d.healthy ? "App bilkul healthy hai." : "Ek check mila hai."} Boliye aaj kya karein?`); }, 200); }
        else { A.ownerTab = tb; MB.render(); }
        break;
      }
      case "sadj": { const id = Number(btn.dataset.id), d = Number(btn.dataset.d), l = MB.Storage.get("owner_products", []), i = l.findIndex(x => x.id === id); if (i >= 0) { l[i].qty = Math.max(0, l[i].qty + d); MB.Storage.set("owner_products", l); MB.refreshMerged(); MB.render(); } break; }
      case "oai": { const rp = MB.getReport(); A.ownerAiAnswer = MB.Golu.ownerAnswer(document.getElementById("ownAiInp").value, A.products, rp.totalRevenue, rp.totalCogs, rp.totalExpenses); MB.render(); break; }
      case "save-prod": {
        const nm = document.getElementById("opName").value.trim(), sell = Number(document.getElementById("opSell").value || 0), qty = Math.max(0, Number(document.getElementById("opQty").value || 0));
        if (!nm || sell <= 0) return MB.showToast("नाम और बिक्री कीमत भरें", true);
        const szs = document.getElementById("opSizes").value.split(",").map(s => s.trim()).filter(Boolean);
        const sizes = szs.map((s, ix) => ({ size: s, qty: Math.floor(qty / szs.length) + (ix === 0 ? qty % szs.length : 0) }));
        const l = MB.Storage.get("owner_products", []), id = A.ownerEditingId || Date.now(), ex = l.find(x => x.id === id);
        const obj = { id, name: nm, category: document.getElementById("opCat").value.trim() || "Shirt", color: document.getElementById("opColor").value.trim(), costPrice: Number(document.getElementById("opCost").value || 0), mrp: Math.max(sell, Number(document.getElementById("opMrp").value || sell)), sellPrice: sell, qty, sizes, sku: document.getElementById("opSku").value.trim(), gstPercent: Number(document.getElementById("opGst").value || 5), trending: document.getElementById("opTrend").checked, featured: document.getElementById("opFeat").checked, photos: A.ownerPickedPhoto ? [A.ownerPickedPhoto] : (ex?.photos || []), isLocalOwnerItem: true, soldQty: ex?.soldQty || 0, createdAt: new Date().toISOString() };
        const ix = l.findIndex(x => x.id === id); if (ix >= 0) l[ix] = obj; else l.unshift(obj);
        MB.Storage.set("owner_products", l); A.ownerEditingId = null; A.ownerPickedPhoto = ""; MB.logAudit("SAVE_PRODUCT", nm); MB.refreshMerged(); MB.showToast("प्रोडक्ट सेव हुआ ✓"); MB.render(); break;
      }
      case "clr-prod": A.ownerEditingId = null; A.ownerPickedPhoto = ""; MB.render(); break;
      case "edit-p": A.ownerEditingId = Number(btn.dataset.id); MB.render(); break;
      case "del-p": MB.Storage.set("owner_products", MB.Storage.get("owner_products", []).filter(p => p.id !== Number(btn.dataset.id))); MB.refreshMerged(); MB.render(); break;
      case "smode": A.ownerSaleMode = Number(btn.dataset.m); MB.render(); break;
      case "add-sale": {
        const pid = Number(document.getElementById("saleProd").value), p = A.products.find(x => x.id === pid), q = Number(document.getElementById("saleQty").value || 1), pr = Number(document.getElementById("salePrice").value || p?.sellPrice || 0), pm = document.getElementById("salePay").value, cn = document.getElementById("saleCust").value.trim(), cp = MB.cleanPhone(document.getElementById("salePhone").value);
        if (!p || q < 1 || q > p.qty) return MB.showToast("पर्याप्त स्टॉक नहीं है", true);
        const tot = q * pr, gst = p.gstPercent > 0 ? tot - (tot / (1 + p.gstPercent / 100)) : 0, sl = MB.Storage.get("owner_sales", []);
        sl.unshift({ id: Date.now(), billNo: "INV-" + (sl.length + 1001), productName: p.name, qty: q, unitPrice: pr, unitCost: p.costPrice || 0, total: tot, gstAmount: gst, paymentMode: pm, customerName: cn, customerPhone: cp, dateIso: new Date().toISOString() });
        MB.Storage.set("owner_sales", sl);
        const own = MB.Storage.get("owner_products", []), ix = own.findIndex(x => x.id === pid);
        if (ix >= 0) { own[ix].qty = Math.max(0, own[ix].qty - q); own[ix].soldQty = (own[ix].soldQty || 0) + q; MB.Storage.set("owner_products", own); }
        if (pm === "Udhaar" && cn) { const pts = MB.Storage.get("owner_parties", []); const pi = pts.findIndex(x => x.name.toLowerCase() === cn.toLowerCase()); if (pi >= 0) pts[pi].balance += tot; else pts.unshift({ id: Date.now() + 1, name: cn, phone: cp, type: "customer", balance: tot }); MB.Storage.set("owner_parties", pts); }
        MB.refreshMerged(); MB.showToast("बिक्री दर्ज हुई ✓"); MB.render(); break;
      }
      case "wa-bill": { const s = A.sales.find(x => x.id === Number(btn.dataset.id)); if (s) MB.openWhatsApp(s.customerPhone, `🧾 *${A.settings.shopName} Bill*\nBill: ${s.billNo}\nItem: ${s.productName} × ${s.qty}\nTotal: ${MB.formatMoney(s.total)}`); break; }
      case "del-sale": MB.Storage.set("owner_sales", MB.Storage.get("owner_sales", []).filter(s => s.id !== Number(btn.dataset.id))); MB.refreshMerged(); MB.render(); break;
      case "add-pur": { const pid = Number(document.getElementById("purProd").value), q = Number(document.getElementById("purQty").value || 0), c = Number(document.getElementById("purCost").value || 0), sup = document.getElementById("purSup").value.trim(), pm = document.getElementById("purPay").value; const own = MB.Storage.get("owner_products", []), ix = own.findIndex(x => x.id === pid); if (ix >= 0) { own[ix].qty += q; own[ix].costPrice = c; MB.Storage.set("owner_products", own); } const pl = MB.Storage.get("owner_purchases", []); pl.unshift({ id: Date.now(), productName: own[ix]?.name || "Item", supplierName: sup || "Supplier", qty: q, total: q * c, paymentMode: pm }); MB.Storage.set("owner_purchases", pl); MB.refreshMerged(); MB.showToast("स्टॉक बढ़ गया ✓"); MB.render(); break; }
      case "add-exp": { const ti = document.getElementById("expTitle").value.trim(), am = Number(document.getElementById("expAmt").value || 0); if (ti && am > 0) { const l = MB.Storage.get("owner_expenses", []); l.unshift({ id: Date.now(), title: ti, amount: am }); MB.Storage.set("owner_expenses", l); MB.refreshMerged(); MB.render(); } break; }
      case "del-exp": MB.Storage.set("owner_expenses", MB.Storage.get("owner_expenses", []).filter(x => x.id !== Number(btn.dataset.id))); MB.refreshMerged(); MB.render(); break;
      case "add-party": { const nm = document.getElementById("khName").value.trim(); if (nm) { const l = MB.Storage.get("owner_parties", []); l.unshift({ id: Date.now(), name: nm, phone: MB.cleanPhone(document.getElementById("khPhone").value), type: document.getElementById("khType").value, balance: 0, entries: [] }); MB.Storage.set("owner_parties", l); MB.refreshMerged(); MB.render(); } break; }
      case "open-pt": {
        const pt = A.parties.find(x => x.id === Number(btn.dataset.id));
        if (pt) MB.openModal(`<div class="dialog-bg" data-act="close-modal"><div class="dialog-card" onclick="event.stopPropagation()"><h3>${esc(pt.name)} (${esc(MB.formatMoney(Math.abs(pt.balance)))})</h3><input id="txAmt" class="field" type="number" placeholder="रकम ₹"/><input id="txNote" class="field" style="margin-top:6px" placeholder="नोट"/><div style="display:flex;gap:8px;margin-top:10px"><button class="btn-orange" style="background:#D92D20" data-act="pt-tx" data-id="${pt.id}" data-t="give">उधार दिया</button><button class="btn-green" data-act="pt-tx" data-id="${pt.id}" data-t="got">जमा मिला</button></div>${(pt.entries || []).slice(0, 5).map(x => `<div style="font-size:12px;color:#6B7280;margin-top:6px">${x.t === "give" ? "↑ दिया" : "↓ मिला"} ${esc(MB.formatMoney(x.a))} ${esc(x.n)}</div>`).join("")}<button class="btn-outline" style="width:100%;margin-top:10px;color:#D92D20" data-act="del-pt" data-id="${pt.id}">खाता हटाएँ</button></div></div>`);
        break;
      }
      case "pt-tx": { const amt = Number(document.getElementById("txAmt").value || 0), nt = document.getElementById("txNote").value.trim(); if (amt > 0) { const l = MB.Storage.get("owner_parties", []), ix = l.findIndex(x => x.id === Number(btn.dataset.id)); if (ix >= 0) { l[ix].balance += (btn.dataset.t === "give" ? amt : -amt); l[ix].entries = [{ t: btn.dataset.t, a: amt, n: nt }, ...(l[ix].entries || [])]; MB.Storage.set("owner_parties", l); MB.refreshMerged(); MB.closeModal(); MB.render(); } } break; }
      case "del-pt": MB.Storage.set("owner_parties", MB.Storage.get("owner_parties", []).filter(x => x.id !== Number(btn.dataset.id))); MB.refreshMerged(); MB.closeModal(); MB.render(); break;
      case "wa-pt": { const pt = A.parties.find(x => x.id === Number(btn.dataset.id)); if (pt) MB.openWhatsApp(pt.phone, `नमस्ते ${pt.name} जी, ${A.settings.shopName} में आपका बाकी हिसाब ${MB.formatMoney(Math.abs(pt.balance))} है।`); break; }
      case "start-sale": { const h = Math.max(1, Number(document.getElementById("saleHrs").value || 24)), os = MB.Storage.get("owner_settings", A.settings); os.saleName = document.getElementById("saleNm").value || "Flash Sale"; os.saleEndsAt = new Date(Date.now() + h * 3600000).toISOString(); MB.Storage.set("owner_settings", os); MB.refreshMerged(); MB.showToast("सेल टाइमर चालू 🔥"); MB.render(); break; }
      case "stop-sale": { const os = MB.Storage.get("owner_settings", A.settings); os.saleName = ""; os.saleEndsAt = ""; MB.Storage.set("owner_settings", os); MB.refreshMerged(); MB.render(); break; }
      case "add-off": { const ti = document.getElementById("ofTitle").value.trim(); if (ti) { const l = MB.Storage.get("owner_offers", []); l.unshift({ id: Date.now(), title: ti, kind: document.getElementById("ofKind").value, value: Number(document.getElementById("ofVal").value || 0), active: true, buyProductIds: [], comboProductIds: [] }); MB.Storage.set("owner_offers", l); MB.refreshMerged(); MB.showToast("ऑफ़र लाइव ✓"); MB.render(); } break; }
      case "wa-off": { const o = MB.Storage.get("owner_offers", []).find(x => x.id === Number(btn.dataset.id)); if (o) MB.openWhatsApp("", `🎁 *${A.settings.shopName} Offer!*\n${o.title}`); break; }
      case "del-off": MB.Storage.set("owner_offers", MB.Storage.get("owner_offers", []).filter(x => x.id !== Number(btn.dataset.id))); MB.refreshMerged(); MB.render(); break;
      case "add-cp": { const cd = document.getElementById("cpCode").value.trim().toUpperCase(); if (cd) { const l = MB.Storage.get("owner_coupons", []); l.unshift({ code: cd, value: Number(document.getElementById("cpVal").value || 0), minOrder: Number(document.getElementById("cpMin").value || 0), kind: "flat", active: true }); MB.Storage.set("owner_coupons", l); MB.refreshMerged(); MB.showToast("कूपन सेव ✓"); MB.render(); } break; }
      case "del-cp": MB.Storage.set("owner_coupons", MB.Storage.get("owner_coupons", []).filter(x => x.code !== btn.dataset.code)); MB.refreshMerged(); MB.render(); break;
      case "ord-u": { const o = A.orders.find(x => x.orderCode === btn.dataset.c); if (o) { o.status = btn.dataset.s; o.paymentStatus = btn.dataset.p; MB.upsertOrder(o); MB.logAudit("ORDER_UPDATE", `${o.orderCode} -> ${o.status}`); MB.showToast("ऑर्डर अपडेट ✓"); MB.render(); } break; }
      case "view-shot": { const o = A.orders.find(x => x.orderCode === btn.dataset.code); if (o?.paymentScreenshot) MB.openModal(`<div class="dialog-bg" data-act="close-modal"><div class="dialog-card" onclick="event.stopPropagation()"><h3>पेमेंट स्क्रीनशॉट</h3><img src="${esc(o.paymentScreenshot)}" style="width:100%;max-height:70vh;object-fit:contain"/></div></div>`); break; }
      case "wa-ord": { const o = A.orders.find(x => x.orderCode === btn.dataset.code); if (o) MB.openWhatsApp(o.phone, `नमस्ते ${o.name}, आपका ऑर्डर ${o.orderCode} (${o.status}) — ${MB.formatMoney(o.grandTotal)}`); break; }
      case "gr-copy": navigator.clipboard?.writeText(btn.dataset.txt); MB.showToast("कैप्शन कॉपी ✓"); break;
      case "gr-wa": MB.openWhatsApp("", btn.dataset.txt); break;
      case "gr-wa-p": MB.openWhatsApp(btn.dataset.ph, btn.dataset.txt); break;
      case "backup": { const blob = new Blob([JSON.stringify({ products: MB.Storage.get("owner_products", []), sales: A.sales, expenses: A.expenses, parties: A.parties }, null, 2)], { type: "application/json" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "mini-bazaar-backup.json"; a.click(); break; }
      case "del-qr": { const os = MB.Storage.get("owner_settings", A.settings); os.shopQrImage = ""; MB.Storage.set("owner_settings", os); MB.refreshMerged(); MB.render(); break; }
      case "save-set": { const os = MB.Storage.get("owner_settings", A.settings); os.shopName = document.getElementById("stName").value || "Mini Bazaar"; os.shopAddress = document.getElementById("stAddr").value; os.whatsappNumber = MB.cleanPhone(document.getElementById("stWa").value); os.upiId = document.getElementById("stUpi").value.trim(); os.gstNumber = document.getElementById("stGst").value.trim(); os.deliveryCharge = Number(document.getElementById("stDel").value || 0); os.freeDeliveryAbove = Number(document.getElementById("stFree").value || 0); os.deliveryTime = document.getElementById("stDays").value || "2-3"; os.announcement = document.getElementById("stAnn").value; MB.Storage.set("owner_settings", os); MB.logAudit("SETTINGS", "Updated"); MB.refreshMerged(); MB.showToast("सेटिंग्स सेव ✓"); MB.render(); break; }
      case "upd-sec": { const r = await MB.Sec.setup(document.getElementById("secUser").value, document.getElementById("secPass").value, document.getElementById("secPin").value); if (r.ok) { MB.logAudit("SEC_UPDATE", "Password/PIN changed"); MB.showToast("सुरक्षा अपडेट ✓"); } else MB.showToast(r.err, true); MB.render(); break; }
      case "clr-all": if (confirm("सारा लोकल डेटा मिटा दें?")) { ["owner_products", "owner_sales", "owner_expenses", "owner_purchases", "owner_parties", "owner_offers", "owner_coupons"].forEach(k => MB.Storage.set(k, [])); MB.refreshMerged(); MB.showToast("डेटा साफ हो गया"); MB.render(); } break;
      case "j-exit": A.ownerJarvisOpen = false; window.speechSynthesis?.cancel(); MB.render(); break;
      case "j-mute": MB.Jarvis.muted = !MB.Jarvis.muted; if (MB.Jarvis.muted) window.speechSynthesis?.cancel(); MB.render(); break;
      case "j-orb": MB.Jarvis.listen(); break;
      case "j-hud": A.ownerJarvisHud = true; MB.render(); break;
      case "j-hud-close": A.ownerJarvisHud = false; MB.render(); break;
      case "j-htab": MB.Jarvis.hudTab = btn.dataset.t; MB.render(); break;
      case "j-add-mem": { const v = document.getElementById("jMemInp").value.trim(); if (v) { MB.Jarvis.addMem(v); MB.render(); } break; }
      case "j-bkp-mem": navigator.clipboard?.writeText(JSON.stringify(MB.Jarvis.getMems(), null, 2)); MB.showToast("Memory JSON copied ✓"); break;
      case "j-del-mem": MB.Storage.set("jarvis_memories_v2", MB.Jarvis.getMems().filter(x => x.id !== Number(btn.dataset.id))); MB.render(); break;
      case "j-add-rem": { const v = document.getElementById("jRemInp").value.trim(); if (v) { MB.Jarvis.addRem(v); MB.render(); } break; }
      case "j-tog-rem": MB.Storage.set("jarvis_reminders_v2", MB.Jarvis.getRems().map(x => x.id === Number(btn.dataset.id) ? { ...x, done: !x.done } : x)); MB.render(); break;
      case "j-del-rem": MB.Storage.set("jarvis_reminders_v2", MB.Jarvis.getRems().filter(x => x.id !== Number(btn.dataset.id))); MB.render(); break;
      case "j-scan": MB.Jarvis.scanDoctor(); MB.showToast("Scan complete ✓"); MB.render(); break;
      case "j-fix": MB.showToast(`Fixed ${MB.Jarvis.repair()} items ✓`); MB.render(); break;
      case "j-save-cfg": { const p = MB.Jarvis.getProf(); p.ownerName = document.getElementById("jOwnName").value.trim(); p.preferredVoiceName = document.getElementById("jVoiceSel").value; MB.Jarvis.saveProf(p); MB.showToast("Saved ✓"); MB.render(); break; }
      case "j-test-v": MB.Jarvis.speak("Good evening Sir. Main Jarvis hoon. All systems are online and ready."); break;
    }
  });

  document.addEventListener("input", e => { if (e.target.id === "globalSearch") { MB.APP.searchQuery = e.target.value; MB.render(); } });

  document.addEventListener("change", async e => {
    const id = e.target.id, A = MB.APP;
    if (id === "sortSel") { A.sortMode = e.target.value; MB.render(); }
    if (id === "sizeSel") { A.sizeFilter = e.target.value; MB.render(); }
    if (id === "priceSel") { A.priceFilter = e.target.value; MB.render(); }
    if (id === "coinsChk") { A.useMiniCoins = e.target.checked; MB.render(); }
    if (id === "grProd") { A.ownerGrowthProdId = Number(e.target.value); MB.render(); }
    if (id === "photoSearchInp" && e.target.files[0]) { A.searchQuery = e.target.files[0].name.replace(/\.[a-z0-9]+$/i, "").split(/[^a-z\u0900-\u097f]+/i).find(w => w.length > 2) || ""; A.photoFilterLabel = A.searchQuery; MB.render(); }
    if (id === "payShotInp" && e.target.files[0]) { const d = await MB.compressImageFile(e.target.files[0]); const o = A.orders.find(x => x.orderCode === e.target.dataset.code); if (d && o) { o.paymentScreenshot = d; o.paymentStatus = "claimed"; MB.upsertOrder(o); MB.showToast(MB.t("shotDone")); MB.render(); } }
    if (id === "chatPhotoInp" && e.target.files[0]) { const d = await MB.compressImageFile(e.target.files[0]); if (d) { A.supportMessages.push({ sender: "customer", text: "", photo: d, recs: [] }); const g = MB.Golu.reply("", true); A.supportMessages.push({ sender: "golu", text: g.text, recs: g.recs }); MB.render(); } }
    if (id === "ownProdPhotoInp" && e.target.files[0]) { A.ownerPickedPhoto = await MB.compressImageFile(e.target.files[0]) || ""; MB.showToast("Photo ready ✓"); }
    if (id === "ownQrInp" && e.target.files[0]) { const d = await MB.compressImageFile(e.target.files[0]); if (d) { const os = MB.Storage.get("owner_settings", A.settings); os.shopQrImage = d; MB.Storage.set("owner_settings", os); MB.refreshMerged(); MB.showToast("Shop QR Saved ✓"); MB.render(); } }
    if (id === "restoreInp" && e.target.files[0]) { try { const j = JSON.parse(await e.target.files[0].text()); if (Array.isArray(j.products)) MB.Storage.set("owner_products", j.products); if (Array.isArray(j.sales)) MB.Storage.set("owner_sales", j.sales); if (Array.isArray(j.expenses)) MB.Storage.set("owner_expenses", j.expenses); if (Array.isArray(j.parties)) MB.Storage.set("owner_parties", j.parties); MB.refreshMerged(); MB.showToast("Backup restored ✓"); MB.render(); } catch (_) { MB.showToast("Invalid backup JSON", true); } }
  });

  (async function boot() {
    await MB.Storage.init();
    const A = MB.APP;
    A.lang = MB.Storage.get("pref_lang", "en"); A.deliverPin = MB.Storage.get("deliver_pin", ""); A.deliverArea = MB.Storage.get("deliver_area", "");
    A.profile = MB.Storage.get("profile", A.profile); A.cart = MB.Storage.get("cart", {}); A.wishlist = MB.Storage.get("wishlist", {});
    A.recentViewedIds = MB.Storage.get("recent", []); A.liveProducts = MB.Storage.get("cached_live_products", []);
    A.liveOffers = MB.Storage.get("cached_live_offers", []); A.liveSettings = MB.Storage.get("cached_live_settings", null);
    const sup = MB.Storage.get("sup", null); if (sup?.s) { A.supportStarted = true; A.supportName = sup.n; A.supportPhone = sup.p; }
    A.supportMessages = MB.Storage.get("sup_msgs", []);
    MB.refreshMerged();

    for (const p of ["./i18n.json", "./app/src/main/assets/i18n.json"]) { try { const r = await fetch(p); if (r.ok) { MB.I18N_DICT = await r.json(); break; } } catch (_) {} }
    for (const p of ["./chat_local_note.json", "./app/src/main/assets/chat_local_note.json"]) { try { const r = await fetch(p); if (r.ok) { MB.LOCAL_CHAT_NOTES = await r.json(); break; } } catch (_) {} }

    MB.render(); MB.loadLive(false);
    setInterval(() => {
      const el = document.getElementById("saleCountdown");
      if (el && A.settings.saleEndsAt) {
        const left = Math.max(0, Date.parse(A.settings.saleEndsAt) - Date.now());
        const d = Math.floor(left / 86400000), h = Math.floor(left % 86400000 / 3600000), m = Math.floor(left % 3600000 / 60000), s = Math.floor(left % 60000 / 1000);
        el.textContent = `${String(d).padStart(2, "0")}d : ${String(h).padStart(2, "0")}h : ${String(m).padStart(2, "0")}m : ${String(s).padStart(2, "0")}s`;
      }
    }, 1000);
    setInterval(() => { if (A.screen === "HOME") { A.heroIdx++; MB.render(); } }, 4500);
    setInterval(() => MB.loadLive(true), 60000);
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
  })();
})(window.MB);
