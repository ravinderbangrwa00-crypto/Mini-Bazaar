(function (MB) {
  "use strict";

  MB.qtyForSize = function (p, sz) {
    if (!p.sizes || !p.sizes.length || p.sizesShared) return p.qty;
    const f = p.sizes.find(s => s.size.toLowerCase() === String(sz || "").toLowerCase());
    return f ? f.qty : 0;
  };

  MB.offerProducts = function (offer, products) {
    return products.filter(p => {
      if (offer.kind === "combo") return (offer.comboProductIds || []).includes(p.id);
      if (p.id === offer.freeProductId) return true;
      if ((offer.buyProductIds || []).length) return offer.buyProductIds.includes(p.id);
      if (offer.buyCategory) return p.category === offer.buyCategory;
      return true;
    });
  };

  MB.calcCart = function () {
    const A = MB.APP, byId = new Map(A.products.map(p => [p.id, p]));
    const items = Object.values(A.cart).map(ci => byId.get(ci.productId) ? { item: ci, product: byId.get(ci.productId) } : null).filter(Boolean);
    const mrpTotal = items.reduce((s, r) => s + Math.max(r.product.mrp, r.product.sellPrice) * r.item.qty, 0);
    const subtotal = items.reduce((s, r) => s + r.product.sellPrice * r.item.qty, 0);
    let offerDiscount = 0;
    const freeItems = [], labels = [];

    A.offers.filter(o => o.active).forEach(o => {
      if (o.kind === "b2g1") {
        const m = items.filter(r => o.buyProductIds?.length ? o.buyProductIds.includes(r.product.id) : (o.buyCategory ? r.product.category === o.buyCategory : true));
        const sets = Math.floor(m.reduce((s, r) => s + r.item.qty, 0) / 2);
        if (sets > 0) {
          if (o.freeProductId != null && byId.get(o.freeProductId)?.qty > 0) {
            freeItems.push({ product: byId.get(o.freeProductId), qty: Math.min(sets, byId.get(o.freeProductId).qty) });
          } else {
            const ps = []; m.forEach(r => { for (let i = 0; i < r.item.qty; i++) ps.push(r.product.sellPrice); });
            ps.sort((a, b) => a - b); offerDiscount += ps.slice(0, sets).reduce((a, b) => a + b, 0);
          }
          labels.push(o.title);
        }
      } else if (o.kind === "combo" && o.value > 0 && o.comboProductIds?.length >= 2) {
        let sets = null, bp = 0;
        o.comboProductIds.forEach(pid => {
          if (byId.get(pid)) bp += byId.get(pid).sellPrice;
          const q = items.filter(r => r.product.id === pid).reduce((s, r) => s + r.item.qty, 0);
          sets = sets == null ? q : Math.min(sets, q);
        });
        if ((sets || 0) > 0 && bp > o.value) { offerDiscount += sets * (bp - o.value); labels.push(o.title); }
      } else if (o.kind === "percent" && o.value > 0) {
        offerDiscount += subtotal * (Math.min(o.value, 90) / 100); labels.push(o.title);
      } else if (o.kind === "flat" && o.value > 0 && subtotal > o.value) {
        offerDiscount += o.value; labels.push(o.title);
      }
    });

    offerDiscount = Math.min(offerDiscount, subtotal);
    const afterOff = Math.max(0, subtotal - offerDiscount);
    let couponDiscount = 0, appliedCoupon = null;
    if (A.appliedCouponCode) {
      const c = A.coupons.find(x => x.active && x.code.toUpperCase() === A.appliedCouponCode.toUpperCase());
      if (c && afterOff >= c.minOrder) {
        couponDiscount = Math.min(c.kind === "percent" ? afterOff * (Math.min(c.value, 90) / 100) : c.value, afterOff);
        appliedCoupon = c.code;
      }
    }
    const afterCp = Math.max(0, afterOff - couponDiscount);
    const coinsUsed = (A.useMiniCoins && A.profile.miniCoins > 0) ? Math.min(A.profile.miniCoins, Math.floor(afterCp * 0.15)) : 0;
    const net = Math.max(0, afterCp - coinsUsed);
    const freeAbove = Number(A.settings.freeDeliveryAbove || 0);
    const deliveryCharge = (freeAbove > 0 && net >= freeAbove) ? 0 : Number(A.settings.deliveryCharge || 0);
    const total = items.length ? net + deliveryCharge : 0;
    const itemCount = items.reduce((s, r) => s + r.item.qty, 0);
    return {
      items, mrpTotal, subtotal, offerDiscount, couponDiscount, coinsDiscount: coinsUsed, coinsUsed,
      appliedCoupon, freeItems, labels, deliveryCharge, freeAbove, total, itemCount,
      coinsEarned: Math.floor(net / 50),
      totalSavings: Math.max(0, mrpTotal - subtotal) + offerDiscount + couponDiscount + coinsUsed
    };
  };

  MB.Golu = {
    reply(text, hasPhoto) {
      const raw = String(text || "").trim(), q = raw.toLowerCase(), A = MB.APP, t = MB.t;
      const hi = A.lang === "hi" || A.lang === "hry";
      const first = (A.supportName || "").trim().split(" ")[0];
      const gn = first && first.length >= 2 ? " " + first : "";
      if (hasPhoto && !raw) return { text: t("goluPhoto") + " " + t("goluEscalate"), recs: [], escalate: true };
      if (/return|exchange|refund|वापस|बदल|damage|खराब|galat|गलत|complaint|शिकायत|cancel|रद्द/.test(q)) {
        return { text: t("goluComplaint") + " " + t("goluEscalate"), recs: [], escalate: true };
      }
      const wm = q.match(/(\d{2,3})\s*(kg|kilo|किलो)/), waist = q.match(/(waist|कमर)\s*(\d{2})/);
      if (wm || waist) {
        let rec = "M / L";
        if (waist) rec = "Jeans/Lower size: " + waist[2];
        else { const k = Number(wm[1]); rec = k < 55 ? "S (36)" : k < 65 ? "M (38)" : k < 75 ? "L (40)" : k < 88 ? "XL (42)" : "XXL (44)"; }
        return {
          text: hi ? `भाई${gn}, आपके नाप के हिसाब से **${rec}** फिट रहेगा! 👕` : `Hey${gn}! **${rec}** should fit you best! 👕`,
          recs: A.products.filter(p => p.qty > 0).slice(0, 3).map(p => p.id), escalate: false
        };
      }
      if (/pair|match|combination|saath|साथ|outfit/.test(q)) {
        const sh = A.products.find(p => p.qty > 0 && /shirt|शर्ट/i.test(p.category));
        const jn = A.products.find(p => p.qty > 0 && /jean|जींस/i.test(p.category));
        if (sh && jn) return { text: hi ? `**${sh.name}** के साथ **${jn.name}** एकदम बढ़िया लगेगी! 🔥` : `**${sh.name}** + **${jn.name}** looks sharp! 🔥`, recs: [sh.id, jn.id], escalate: false };
      }
      if (/kaise ho|kya haal|कैसे हो/.test(q)) return { text: hi ? `मैं बढ़िया हूँ भाई${gn}! 😊 क्या ढूँढ रहे हो?` : `Doing great${gn}! 😊 How can I help?`, recs: [], escalate: false };
      if (/thanks|shukriya|dhanyawad|धन्यवाद/.test(q)) return { text: hi ? `कोई बात नहीं भाई${gn}! 🙏` : `Anytime${gn}! 🙏`, recs: [], escalate: false };
      if (/new design|नए डिज़ाइन|alert|notify/.test(q)) return { text: t("goluNotify"), recs: A.products.filter(p => p.qty > 0).slice(0, 3).map(p => p.id), escalate: false };
      const codeM = raw.toUpperCase().match(/MB-[A-Z0-9]+(?:-[A-Z0-9]+)?/), phM = raw.replace(/[^\d]/g, "").match(/[6-9]\d{9}/);
      if (phM && !codeM) {
        const m = A.orders.filter(o => MB.cleanPhone(o.phone) === phM[0]).slice(0, 3);
        if (m.length) return { text: m.map(o => `🧾 ${o.orderCode} — ${o.status.toUpperCase()} (${MB.formatMoney(o.grandTotal)})`).join("\n"), recs: [], escalate: false };
      }
      if (/order|ऑर्डर|tracking|status|kahan|कहाँ/.test(q) || codeM) {
        const m = codeM ? A.orders.find(o => o.orderCode.toUpperCase() === codeM[0]) : A.orders[0];
        if (m) return { text: `🧾 ${m.orderCode}: ${m.status.toUpperCase()} • ${MB.formatMoney(m.grandTotal)} (${m.paymentStatus})`, recs: [], escalate: false };
        return { text: codeM ? t("goluOrderNotFound", { code: codeM[0] }) : t("goluAskCode"), recs: [], escalate: Boolean(codeM) };
      }
      if (/payment|पेमेंट|pay|upi|cod/.test(q)) return { text: t(/cod/.test(q) ? "goluPayCod" : "goluPayHow"), recs: [], escalate: false };
      if (/delivery|डिलीवरी|shipping/.test(q)) return { text: (A.settings.deliveryCharge > 0 ? t("goluDelCharge", { n: MB.formatMoney(A.settings.deliveryCharge) }) : t("goluDelFree")) + " " + t("goluDelTime", { d: A.settings.deliveryTime }), recs: [], escalate: false };
      if (/offer|ऑफ़र|discount|sale/.test(q)) { const l = A.offers.filter(o => o.active).map(o => o.title); return { text: l.length ? t("goluOfferRun", { list: l.join(" • ") }) : t("goluOfferNone"), recs: [], escalate: false }; }
      if (/coin|loyalty/.test(q)) return { text: hi ? "हर ₹50 पर 1 Mini Coin मिलता है!" : "Earn 1 Mini Coin per ₹50 spent!", recs: [], escalate: false };
      if (/hello|hi|hey|namaste|नमस्ते/.test(q)) return { text: t("goluHello"), recs: [], escalate: false };
      const words = q.split(/[^a-z0-9\u0900-\u097f]+/i).filter(w => w.length >= 3);
      const hits = A.products.filter(p => words.some(w => `${p.name} ${p.category} ${p.color}`.toLowerCase().includes(w))).slice(0, 3);
      if (hits.length) return { text: hits.map(p => `• ${p.name} — ${MB.formatMoney(p.sellPrice)} (${p.qty} left)`).join("\n") + "\n" + t("goluTap"), recs: hits.map(p => p.id), escalate: false };
      if (/price|rate|दाम|size|साइज़|stock/.test(q)) {
        const av = A.products.filter(p => p.qty > 0).slice(0, 3);
        if (av.length) return { text: av.map(p => `• ${p.name} — ${MB.formatMoney(p.sellPrice)}`).join("\n"), recs: av.map(p => p.id), escalate: false };
      }
      return { text: t("goluUnknown") + " " + t("goluEscalate"), recs: [], escalate: true };
    },
    ownerAnswer(q, prods, rev, cogs, exp) {
      const s = String(q || "").toLowerCase(), low = prods.filter(p => p.qty <= 3);
      if (/स्टॉक|stock|कम|low/.test(s)) return low.length ? `⚠️ कम स्टॉक (${low.length}): ` + low.map(p => `${p.name} (${p.qty})`).join(", ") : "✅ सभी स्टॉक पर्याप्त हैं।";
      if (/बिक्री|sale|revenue/.test(s)) return `💰 कुल बिक्री: ${MB.formatMoney(rev)}`;
      if (/मुनाफा|profit/.test(s)) return `📈 नेट मुनाफा: ${MB.formatMoney(rev - cogs - exp)} (ग्रॉस ${MB.formatMoney(rev - cogs)} − खर्च ${MB.formatMoney(exp)})`;
      if (/खर्च|expense/.test(s)) return `💸 कुल खर्च: ${MB.formatMoney(exp)}`;
      return `👕 कुल ${prods.length} प्रोडक्ट, ${prods.reduce((a, b) => a + b.qty, 0)} पीस स्टॉक में हैं।`;
    }
  };

  function renderProductCard(p) {
    const A = MB.APP, t = MB.t, esc = MB.esc, wp = A.wishlist[p.id], w = wp != null, drop = w && Number(wp) > p.sellPrice;
    const disc = p.mrp > p.sellPrice ? Math.round((p.mrp - p.sellPrice) * 100 / p.mrp) : 0;
    const sz = p.sizes?.length ? p.sizes.map(s => s.size).join(", ") : t("freeSize");
    const del = (!A.settings.deliveryCharge || (A.settings.freeDeliveryAbove > 0 && p.sellPrice >= A.settings.freeDeliveryAbove)) ? t("freeDelivery") : t("deliveryIn", { d: A.settings.deliveryTime });
    return `
      <div class="p-card" data-act="open-prod" data-id="${p.id}">
        <div class="p-img-wrap ${p.qty <= 0 ? "gray" : ""}">
          ${MB.productPhotoHtml(p.photos?.[0], p.category, "")}
          ${p.qty <= 0 ? `<div class="p-oos">${esc(t("outOfStock"))}</div>`
            : `${p.qty <= 5 ? `<div class="p-left-badge">${esc(t("onlyLeft", { n: p.qty }))}</div>` : ""}${p.trending ? `<div class="p-trend-badge">🔥 ${esc(t("trendingShort"))}</div>` : ""}`}
          ${drop ? `<div class="p-drop-badge">📉 -${esc(MB.formatMoney(wp - p.sellPrice))}</div>` : ""}
          <button class="p-wish" data-act="wish" data-id="${p.id}" style="color:${w ? "#E0245E" : "#9CA3AF"}">${w ? "♥" : "♡"}</button>
        </div>
        <div class="p-body">
          <div class="p-name">${esc(p.name)}</div>
          <div class="p-meta">${esc([MB.catName(p.category), p.color, `${t("size")} ${sz}`].filter(Boolean).join(" • "))}</div>
          <div class="price-row"><span class="price-now">${esc(MB.formatMoney(p.sellPrice))}</span>${p.mrp > p.sellPrice ? `<span class="price-mrp">${esc(MB.formatMoney(p.mrp))}</span><span class="price-off">${disc}% ${esc(t("off"))}</span>` : ""}</div>
          ${p.qty > 0 ? `<div class="p-del">✓ ${esc(t("inStock"))} • ${esc(del)}</div>` : ""}
        </div>
      </div>`;
  }

  function renderPriceRows(c) {
    const t = MB.t, esc = MB.esc, fm = MB.formatMoney;
    const net = c.subtotal - c.offerDiscount - c.couponDiscount;
    const pct = c.freeAbove > 0 ? Math.min(100, Math.round(net * 100 / c.freeAbove)) : 0;
    return `
      <div style="display:flex;justify-content:space-between;margin:3px 0"><span>${esc(t("priceItems", { n: c.itemCount }))}</span><span>${esc(fm(c.mrpTotal))}</span></div>
      ${c.mrpTotal > c.subtotal ? `<div style="display:flex;justify-content:space-between;color:#388E3C"><span>MRP Discount</span><span>− ${esc(fm(c.mrpTotal - c.subtotal))}</span></div>` : ""}
      ${c.offerDiscount > 0 ? `<div style="display:flex;justify-content:space-between;color:#388E3C"><span>${esc(t("discount"))}</span><span>− ${esc(fm(c.offerDiscount))}</span></div>` : ""}
      ${c.couponDiscount > 0 ? `<div style="display:flex;justify-content:space-between;color:#388E3C"><span>Coupon (${esc(c.appliedCoupon)})</span><span>− ${esc(fm(c.couponDiscount))}</span></div>` : ""}
      ${c.coinsDiscount > 0 ? `<div style="display:flex;justify-content:space-between;color:#388E3C"><span>Mini Coins (${c.coinsUsed})</span><span>− ${esc(fm(c.coinsDiscount))}</span></div>` : ""}
      ${c.freeItems.map(fi => `<div style="display:flex;justify-content:space-between;color:#388E3C"><span>🎁 ${esc(fi.product.name)} × ${fi.qty}</span><span>${esc(t("free"))}</span></div>`).join("")}
      <div style="display:flex;justify-content:space-between;margin:3px 0"><span>${esc(t("deliveryCharge"))}</span><span>${c.deliveryCharge === 0 ? esc(t("free")) : esc(fm(c.deliveryCharge))}</span></div>
      ${c.freeAbove > 0 ? `<div style="height:6px;background:#E5E7EB;border-radius:4px;overflow:hidden;margin:6px 0"><div style="width:${pct}%;height:100%;background:#388E3C"></div></div><div style="font-size:12px;font-weight:700;color:${net >= c.freeAbove ? "#388E3C" : "#6B7280"}">${net >= c.freeAbove ? t("freeDelUnlocked") : t("addMoreFree", { n: fm(c.freeAbove - net) })}</div>` : ""}
      <hr style="border:none;border-top:1px solid var(--line);margin:8px 0"/>
      <div style="display:flex;justify-content:space-between;font-weight:900;font-size:16px"><span>${esc(t("totalAmount"))}</span><span>${esc(fm(c.total))}</span></div>
      ${c.totalSavings > 0 ? `<div style="color:#388E3C;font-weight:800;font-size:12.5px;margin-top:4px">${esc(t("saveLine", { n: fm(c.totalSavings) }))}</div>` : ""}
      ${c.coinsEarned > 0 ? `<div style="color:#92400E;font-weight:700;font-size:11.5px;margin-top:2px">🪙 Earn +${c.coinsEarned} Mini Coins</div>` : ""}`;
  }

  function renderHome(calc) {
    const A = MB.APP, t = MB.t, esc = MB.esc, fm = MB.formatMoney;
    if (A.isLoading && !A.products.length) return `<div style="padding:60px;text-align:center;font-weight:800">⏳ Loading live stock…</div>`;
    if (A.loadError && !A.products.length) return `<div class="card" style="margin:24px;padding:24px;text-align:center"><p style="font-weight:700">${esc(A.loadError)}</p><button class="btn-primary" data-act="retry">${esc(t("retry"))}</button></div>`;

    const cats = [...new Set(A.products.map(p => p.category).filter(Boolean))];
    const allSizes = [...new Set(A.products.flatMap(p => (p.sizes || []).map(s => s.size)))];
    const actOffer = A.offers.find(o => o.id === A.activeOfferFilterId);
    let list = [...A.products];
    if (actOffer) { const ids = new Set(MB.offerProducts(actOffer, A.products).map(p => p.id)); list = list.filter(p => ids.has(p.id)); }
    if (A.selectedCategory) list = list.filter(p => p.category === A.selectedCategory);
    if (A.searchQuery) { const q = A.searchQuery.toLowerCase(); list = list.filter(p => `${p.name} ${p.category} ${p.color}`.toLowerCase().includes(q)); }
    if (A.sizeFilter) list = list.filter(p => (p.sizes || []).some(s => s.size.toLowerCase() === A.sizeFilter.toLowerCase() && s.qty > 0));
    if (A.priceFilter) { const [lo, hi] = A.priceFilter.split("-"); list = list.filter(p => p.sellPrice >= Number(lo || 0) && p.sellPrice <= (hi ? Number(hi) : Infinity)); }
    if (A.onlyAvailable) list = list.filter(p => p.qty > 0);
    if (A.onlyWishlist) list = list.filter(p => A.wishlist[p.id] != null);
    list.sort((a, b) => {
      if ((a.qty <= 0) !== (b.qty <= 0)) return a.qty <= 0 ? 1 : -1;
      if (A.sortMode === "low") return a.sellPrice - b.sellPrice;
      if (A.sortMode === "high") return b.sellPrice - a.sellPrice;
      if (A.sortMode === "new") return String(b.createdAt).localeCompare(String(a.createdAt));
      if (A.sortMode === "discount") return (b.mrp > b.sellPrice ? (b.mrp - b.sellPrice) / b.mrp : 0) - (a.mrp > a.sellPrice ? (a.mrp - a.sellPrice) / a.mrp : 0);
      if (A.sortMode === "trending") return (b.trending ? 1 : 0) - (a.trending ? 1 : 0) || b.soldQty - a.soldQty;
      return ((b.trending ? 2 : 0) + (b.featured ? 1 : 0)) - ((a.trending ? 2 : 0) + (a.featured ? 1 : 0)) || b.soldQty - a.soldQty || b.id - a.id;
    });

    const slides = [
      { title: t("welcomeBanner"), sub: A.settings.announcement || t("welcomeSub"), bg: "linear-gradient(120deg,#172337,#2874F0,#7B2FF7)", oid: "", hero: true },
      ...A.offers.map((o, i) => ({ title: "🎁 " + o.title, sub: o.subtitle || t("offersP"), bg: ["linear-gradient(120deg,#E31E24,#F59E0B)", "linear-gradient(120deg,#0F9D58,#2874F0)"][i % 2], oid: o.id, hero: false }))
    ];
    const sl = slides[A.heroIdx % slides.length], saleEnd = A.settings.saleEndsAt ? Date.parse(A.settings.saleEndsAt) : 0;
    const recentProds = A.recentViewedIds.map(id => A.products.find(p => p.id === id)).filter(Boolean);
    const wishedCats = new Set([...Object.keys(A.wishlist).map(id => A.products.find(p => p.id === Number(id))?.category), ...recentProds.map(p => p.category)].filter(Boolean));
    const forYou = A.products.filter(p => p.qty > 0 && wishedCats.has(p.category) && A.wishlist[p.id] == null && !A.recentViewedIds.includes(p.id)).slice(0, 8);

    return `
      ${A.isOffline ? `<div class="offline-strip"><span>📡 Offline mode — saved stock</span><button data-act="retry" style="color:#2874F0;font-weight:800">Retry</button></div>` : ""}
      <div class="cat-strip">
        <button class="cat-chip ${!A.selectedCategory ? "active" : ""}" data-act="cat" data-c=""><div class="cat-circle">🛍️</div><span>${esc(t("all"))}</span></button>
        ${cats.map(c => `<button class="cat-chip ${A.selectedCategory === c ? "active" : ""}" data-act="cat" data-c="${esc(c)}"><div class="cat-circle">${MB.catEmoji(c)}</div><span>${esc(MB.catName(c))}</span></button>`).join("")}
      </div>
      ${saleEnd > Date.now() ? `<div class="sale-strip"><span>⏰ ${esc(A.settings.saleName || "Sale Live!")}</span><span class="sale-timer" id="saleCountdown">...</span></div>` : ""}
      <div class="hero-wrap" data-act="hero" data-oid="${sl.oid}">
        <div class="hero-slide" style="background:${sl.bg};position:relative;overflow:hidden">
          ${sl.hero ? `<img src="./shop_hero_banner.jpg" onerror="this.style.display='none'" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.32" alt=""/>` : ""}
          <div style="position:relative">
            <div class="hero-pill">● LIVE STOCK</div>
            <div style="font-weight:900;font-size:18px">${esc(sl.title)}</div>
            <div style="font-size:12.5px;opacity:.95">${esc(sl.sub)}</div>
          </div>
        </div>
      </div>
      <div class="status-pills"><div class="pill-live">● ${A.products.filter(p => p.qty > 0).length} Designs Live</div><div class="pill-coins">🪙 ${A.profile.miniCoins || 0} Mini Coins</div></div>
      ${calc.itemCount ? `<div class="cart-wait" data-act="nav" data-sc="CART"><span>🛒</span><span style="flex:1;font-size:13px;font-weight:600">${esc(t("cartWaiting", { n: calc.itemCount, amt: fm(calc.total) }))}</span><span class="cart-wait-btn">${esc(t("cart"))} →</span></div>` : ""}
      ${actOffer ? `<div style="margin:8px 10px 0;background:#E8F5E9;color:#388E3C;padding:8px 12px;border-radius:10px;display:flex;justify-content:space-between;font-weight:700;font-size:12.5px"><span>🏷️ ${esc(actOffer.title)}</span><button data-act="clear-off" style="background:#388E3C;color:#fff;padding:4px 10px;border-radius:8px">${esc(t("showAll"))}</button></div>` : ""}
      ${A.photoFilterLabel ? `<div style="margin:8px 10px 0;background:#EAF2FE;color:#2874F0;padding:8px 12px;border-radius:10px;display:flex;justify-content:space-between;font-weight:700;font-size:12.5px"><span>📷 ${esc(A.photoFilterLabel)}</span><button data-act="clr-srch" style="background:#2874F0;color:#fff;padding:4px 10px;border-radius:8px">${esc(t("showAll"))}</button></div>` : ""}
      <div class="sec-head"><h2>⚡ ${esc(t("deals"))}</h2><span style="font-size:12.5px;color:#6B7280;font-weight:600">${esc(t("designsCount", { n: list.length }))}</span></div>
      <div class="filter-row">
        <select class="fchip ${A.sortMode !== "best" ? "on" : ""}" id="sortSel">
          <option value="best">${esc(t("bestFirst"))}</option><option value="low" ${A.sortMode === "low" ? "selected" : ""}>${esc(t("priceLow"))}</option>
          <option value="high" ${A.sortMode === "high" ? "selected" : ""}>${esc(t("priceHigh"))}</option><option value="discount" ${A.sortMode === "discount" ? "selected" : ""}>${esc(t("discountFirst"))}</option>
          <option value="new" ${A.sortMode === "new" ? "selected" : ""}>${esc(t("newest"))}</option><option value="trending" ${A.sortMode === "trending" ? "selected" : ""}>${esc(t("trendingFirst"))}</option>
        </select>
        ${allSizes.length ? `<select class="fchip ${A.sizeFilter ? "on" : ""}" id="sizeSel"><option value="">${esc(t("allSizes"))}</option>${allSizes.map(s => `<option value="${esc(s)}" ${A.sizeFilter === s ? "selected" : ""}>${esc(s)}</option>`).join("")}</select>` : ""}
        <select class="fchip ${A.priceFilter ? "on" : ""}" id="priceSel"><option value="">${esc(t("allPrices"))}</option><option value="0-499" ${A.priceFilter === "0-499" ? "selected" : ""}>${esc(t("under500"))}</option><option value="500-799" ${A.priceFilter === "500-799" ? "selected" : ""}>₹500–₹799</option><option value="800-1199" ${A.priceFilter === "800-1199" ? "selected" : ""}>₹800–₹1,199</option><option value="1200-" ${A.priceFilter === "1200-" ? "selected" : ""}>${esc(t("above1200"))}</option></select>
        <button class="fchip ${A.onlyAvailable ? "on" : ""}" data-act="avail">${esc(t("onlyAvail"))}</button>
        <button class="fchip ${A.onlyWishlist ? "on" : ""}" data-act="wish-f">❤️ (${Object.keys(A.wishlist).length})</button>
      </div>
      ${list.length ? `<div class="prod-grid">${list.map(renderProductCard).join("")}</div>` : `<div class="card" style="margin:12px;padding:26px;text-align:center"><div style="font-size:40px">👕</div><strong>${esc(A.products.length ? t("noResult") : t("emptyShop"))}</strong></div>`}
      ${recentProds.length && !A.searchQuery && !A.selectedCategory ? `<div class="sec-head"><h2>👀 ${esc(t("recentlyViewed"))}</h2></div><div class="h-row">${recentProds.map(p => `<div class="mini-card" data-act="open-prod" data-id="${p.id}"><div class="mini-img">${MB.productPhotoHtml(p.photos?.[0], p.category, "")}</div><div style="padding:8px"><div class="p-name">${esc(p.name)}</div><div style="font-weight:900;font-size:13.5px">${esc(fm(p.sellPrice))}</div></div></div>`).join("")}</div>` : ""}
      ${forYou.length && !A.searchQuery && !A.selectedCategory ? `<div class="sec-head"><h2>🎯 ${esc(t("forYou") || "Picked for you")}</h2></div><div class="h-row">${forYou.map(p => `<div class="mini-card" data-act="open-prod" data-id="${p.id}"><div class="mini-img">${MB.productPhotoHtml(p.photos?.[0], p.category, "")}</div><div style="padding:8px"><div class="p-name">${esc(p.name)}</div><div style="font-weight:900;font-size:13.5px">${esc(fm(p.sellPrice))}</div></div></div>`).join("")}</div>` : ""}
      ${A.offers.length ? `<div class="sec-head"><h2>🏷️ ${esc(t("offers"))}</h2></div><div class="h-row">${A.offers.map(o => `<div class="offer-card"><div style="color:#FFE500;font-size:11px;font-weight:800">🏷️ ${esc(o.kind.toUpperCase())}</div><div style="font-weight:900;font-size:18px">${esc(o.title)}</div><div style="font-size:12.5px;opacity:.9">${esc(o.subtitle)}</div><div style="display:flex;gap:8px;margin-top:6px"><button class="offer-btn" data-act="filter-off" data-id="${o.id}">${esc(t("seeOfferProducts"))}</button>${o.kind === "combo" ? `<button class="offer-btn" style="background:rgba(0,0,0,.3);color:#fff" data-act="add-combo" data-id="${o.id}">${esc(t("addCombo", { n: fm(o.value) }))}</button>` : ""}</div></div>`).join("")}</div>` : ""}
      <div class="trust-strip">
        <div><div style="font-size:20px">🛡️</div><div style="font-weight:800;font-size:11px">${esc(t("upiPay"))}</div></div>
        <div data-act="nav" data-sc="ORDERS" style="cursor:pointer"><div style="font-size:20px">🚚</div><div style="font-weight:800;font-size:11px">${esc(t("track"))}</div></div>
        <div data-act="nav" data-sc="CATEGORIES" style="cursor:pointer"><div style="font-size:20px">🏷️</div><div style="font-weight:800;font-size:11px">${esc(t("offers"))}</div></div>
        <div data-act="nav" data-sc="SUPPORT" style="cursor:pointer"><div style="font-size:20px">💬</div><div style="font-weight:800;font-size:11px">Golu 24×7</div></div>
      </div>
      <footer class="footer">
        <div style="font-size:21px;font-weight:900;font-style:italic">Mini <span style="color:#FFE500">Bazaar</span></div>
        <div style="font-size:13px;opacity:.88">📍 ${esc(A.settings.shopAddress)}</div>
        <div style="display:flex;gap:8px">
          <button style="flex:1;background:rgba(255,255,255,.14);color:#fff;padding:10px;border-radius:10px;font-weight:700" data-act="nav" data-sc="ORDERS">🚚 ${esc(t("myOrders"))}</button>
          <button style="flex:1;background:#2874F0;color:#fff;padding:10px;border-radius:10px;font-weight:700" data-act="nav" data-sc="SUPPORT">💬 Golu</button>
        </div>
      </footer>`;
  }

  MB.renderHeader = function (calc, notifCount) {
    const A = MB.APP, t = MB.t, esc = MB.esc;
    const langOpt = MB.SUPPORTED_LANGUAGES.find(l => l.code === A.lang) || MB.SUPPORTED_LANGUAGES[0];
    const pinTxt = A.deliverPin ? `${t("deliverTo")} ${A.deliverArea ? A.deliverArea + " - " : ""}${A.deliverPin}` : `${t("deliverTo")} ${A.settings.shopAddress}`;
    return `
      <header class="fk-header">
        <div class="fk-top">
          <button class="fk-logo" data-act="go-own">Mini <span>Bazaar</span></button>
          <div class="spacer"></div>
          <button class="lang-pill" data-act="open-lang">${esc(langOpt.label)}</button>
          <button class="icon-btn" data-act="nav" data-sc="NOTIFICATIONS">🔔${notifCount ? `<span class="badge">${notifCount}</span>` : ""}</button>
          <button class="icon-btn" data-act="nav" data-sc="CART">🛒${calc.itemCount ? `<span class="badge">${calc.itemCount}</span>` : ""}</button>
        </div>
        <div class="search-box">
          <span>🔍</span>
          <input id="globalSearch" type="search" placeholder="${esc(t("searchPh"))}" value="${esc(A.searchQuery)}" />
          ${A.searchQuery ? `<button class="search-act" data-act="clr-srch">✕</button>` : ""}
          <button class="search-act" data-act="voice-srch">🎙️</button>
          <label class="search-act" style="cursor:pointer">📷<input id="photoSearchInp" type="file" accept="image/*" style="display:none" /></label>
        </div>
        ${A.screen === "HOME" ? `<div class="pin-bar" data-act="open-pin"><span>📍</span><span class="pin-txt">${esc(pinTxt)}</span><span style="color:#FFE500;font-weight:700">${esc(t("change"))} ›</span></div>` : ""}
      </header>`;
  };

  MB.renderBottomNav = function (calc) {
    const A = MB.APP, t = MB.t, esc = MB.esc;
    const activeOrd = A.orders.filter(o => o.status !== "delivered" && o.status !== "cancelled").length;
    const items = [["HOME", "🏠", t("home"), 0], ["CATEGORIES", "🗂️", t("categories"), 0], ["SUPPORT", "💬", t("support"), 0], ["ORDERS", "📦", t("myOrders"), activeOrd], ["CART", "🛒", t("cart"), calc.itemCount]];
    return `<nav class="bottom-nav">${items.map(([s, i, l, b]) => `<button class="nav-item ${A.screen === s ? "active" : ""}" data-act="nav" data-sc="${s}"><span class="nav-ico">${i}${b ? `<span class="badge">${b}</span>` : ""}</span><span>${esc(l)}</span></button>`).join("")}</nav>`;
  };

  MB.renderShopScreen = function (calc) {
    const A = MB.APP, t = MB.t, esc = MB.esc, fm = MB.formatMoney, sc = A.screen;
    if (sc === "HOME") return renderHome(calc);
    if (sc === "CATEGORIES") {
      const cnt = {}; A.products.forEach(p => { if (p.category) cnt[p.category] = (cnt[p.category] || 0) + 1; });
      return `<div style="padding:12px"><h2 style="margin:0 0 10px">${esc(t("allCategories"))}</h2><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">${[["", A.products.length], ...Object.entries(cnt)].map(([c, n]) => `<div class="card" data-act="pick-cat" data-c="${esc(c)}" style="padding:14px 6px;text-align:center;cursor:pointer"><div style="font-size:26px">${c ? MB.catEmoji(c) : "🛍️"}</div><div style="font-weight:800;font-size:12.5px">${esc(c ? MB.catName(c) : t("all"))}</div><div style="font-size:11px;color:#6B7280">${n}</div></div>`).join("")}</div><div class="card" data-act="nav" data-sc="WISHLIST" style="margin-top:12px;padding:15px;display:flex;justify-content:space-between;cursor:pointer"><strong>❤️ ${esc(t("wishlist"))}</strong><span class="pill" style="background:#E0245E;color:#fff">${Object.keys(A.wishlist).length}</span></div></div>`;
    }
    if (sc === "DETAIL") {
      const p = A.products.find(x => x.id === A.detailProductId); if (!p) { A.screen = "HOME"; return renderHome(calc); }
      const w = A.wishlist[p.id] != null, disc = p.mrp > p.sellPrice ? Math.round((p.mrp - p.sellPrice) * 100 / p.mrp) : 0;
      const photos = (p.photos && p.photos.length) ? p.photos : [""], curPhoto = photos[A.detailPhotoIdx || 0] || photos[0];
      const pairProd = A.products.find(x => x.id !== p.id && x.qty > 0 && x.category !== p.category);
      const similar = A.products.filter(x => x.id !== p.id && x.category === p.category).slice(0, 8);
      return `<div class="sub-top"><button class="back-btn" data-act="nav" data-sc="HOME">←</button><strong style="flex:1">${esc(MB.catName(p.category))}</strong><button class="back-btn" data-act="share-prod" data-id="${p.id}">🔗</button><button class="back-btn" data-act="wish" data-id="${p.id}" style="color:${w ? "#E0245E" : "#6B7280"}">${w ? "♥" : "♡"}</button></div>
        <div style="background:#fff;padding-bottom:6px">
          <div style="aspect-ratio:1;display:flex;align-items:center;justify-content:center;position:relative;overflow:hidden">${MB.productPhotoHtml(curPhoto, p.category, "")}${p.qty <= 0 ? `<div class="p-oos">${esc(t("outOfStock"))}</div>` : ""}</div>
          ${photos.length > 1 ? `<div class="h-row">${photos.map((u, idx) => `<div data-act="thumb" data-i="${idx}" style="width:54px;height:54px;border-radius:6px;overflow:hidden;border:2px solid ${(A.detailPhotoIdx || 0) === idx ? "#2874F0" : "#E0E0E0"};cursor:pointer">${MB.productPhotoHtml(u, p.category, "")}</div>`).join("")}</div>` : ""}
        </div>
        <div style="background:#fff;margin-top:8px;padding:15px;display:flex;flex-direction:column;gap:8px">
          <div style="font-size:19px;font-weight:700">${esc(p.name)}</div>
          ${p.color ? `<div style="font-size:13px;color:#6B7280">${esc(t("colour"))}: ${esc(p.color)}</div>` : ""}
          <div class="price-row"><span style="font-size:24px;font-weight:900">${esc(fm(p.sellPrice))}</span>${p.mrp > p.sellPrice ? `<span class="price-mrp">${esc(fm(p.mrp))}</span><span class="price-off">${disc}% ${esc(t("off"))}</span>` : ""}</div>
          <div style="font-weight:800;color:${p.qty <= 5 ? "#D92D20" : "#388E3C"}">${p.qty <= 0 ? t("outOfStock") : `${t("inStock")} (${p.qty})`} • ${esc(t("deliveryIn", { d: A.settings.deliveryTime }))}</div>
          <div style="font-size:12px;color:#6B7280">${esc(t("soldBy"))}</div>
          ${p.sizes?.length ? `<div style="display:flex;justify-content:space-between;align-items:center"><strong>${esc(t("selectSize"))}</strong><button style="color:#2874F0;font-weight:700" data-act="size-guide">📏 Size Guide</button></div><div style="display:flex;gap:8px;flex-wrap:wrap">${p.sizes.map(s => `<button class="size-btn ${A.detailSize === s.size ? "on" : ""} ${s.qty <= 0 ? "off" : ""}" data-act="pick-sz" data-sz="${esc(s.size)}" ${s.qty <= 0 ? "disabled" : ""}><strong>${esc(s.size)}</strong><div style="font-size:10px">${s.qty}</div></button>`).join("")}</div>` : ""}
          ${p.qty > 0 ? `<div style="display:flex;align-items:center;gap:12px"><strong>${esc(t("qty"))}</strong><button class="btn-outline" data-act="dqty" data-d="-1">−</button><strong>${A.detailQty}</strong><button class="btn-outline" data-act="dqty" data-d="1">+</button></div>` : ""}
          <div style="display:flex;gap:8px;align-items:center;border-top:1px solid #F0F0F0;padding-top:8px">
            <span>📍</span><input id="detPinInp" class="field" type="tel" maxlength="6" placeholder="${esc(t("pinPh"))}" value="${esc(A.deliverPin)}" style="flex:1"/>
            <button style="color:#2874F0;font-weight:800;padding:8px" data-act="chk-pin">${esc(t("checkPin") || "Check")}</button>
          </div>
          ${A.detailPinMsg ? `<div style="font-size:12.5px;font-weight:700;color:#388E3C">${esc(A.detailPinMsg)}</div>` : ""}
          <div style="background:#F9FAFB;padding:12px;border-radius:10px;font-size:13px"><strong>${esc(t("highlights"))}</strong><br/>• ${esc(t("hlCategory"))}: ${esc(MB.catName(p.category))}<br/>• ${esc(t("hlDelivery", { d: A.settings.deliveryTime }))}${p.description ? "<br/>• " + esc(p.description) : ""}</div>
          ${p.videoUrl ? `<a href="${esc(p.videoUrl)}" target="_blank" class="btn-outline" style="text-decoration:none;text-align:center">▶ Watch design video</a>` : ""}
          ${p.qty <= 0 ? `<div style="background:#EAF2FE;padding:12px;border-radius:10px"><strong>🔔 ${esc(t("notifyMe"))}</strong><input id="notifyName" class="field" style="margin-top:6px" placeholder="${esc(t("yourName"))}" value="${esc(A.profile.name)}"/><input id="notifyPhone" class="field" style="margin-top:6px" type="tel" maxlength="10" placeholder="${esc(t("mobile"))}" value="${esc(A.profile.phone)}"/><button class="btn-primary" style="margin-top:8px" data-act="notify-stock" data-id="${p.id}">${esc(t("notifyMe"))}</button></div>` : ""}
        </div>
        ${pairProd && p.qty > 0 ? `<div style="background:#fff;margin-top:8px;padding:14px"><strong>👌 ${esc(t("completeSet"))}</strong><div style="font-size:12.5px;color:#6B7280">${esc(t("completeSetP"))}</div><div style="display:flex;gap:10px;align-items:center;margin:8px 0"><div style="width:60px;height:74px;border-radius:8px;overflow:hidden">${MB.productPhotoHtml(pairProd.photos?.[0], pairProd.category, "")}</div><div style="flex:1"><strong>${esc(pairProd.name)}</strong><div>${esc(fm(pairProd.sellPrice))}</div></div></div><button class="btn-primary" style="background:#EAF2FE;color:#1B5BD7" data-act="open-prod" data-id="${pairProd.id}">${esc(t("addSet"))} ›</button></div>` : ""}
        ${similar.length ? `<div style="background:#fff;margin-top:8px;padding:12px 0"><div style="padding:0 14px 6px;font-weight:800">${esc(t("similar"))}</div><div class="h-row">${similar.map(sp => `<div class="mini-card" data-act="open-prod" data-id="${sp.id}"><div class="mini-img">${MB.productPhotoHtml(sp.photos?.[0], sp.category, "")}</div><div style="padding:8px"><div class="p-name">${esc(sp.name)}</div><div style="font-weight:900">${esc(fm(sp.sellPrice))}</div></div></div>`).join("")}</div></div>` : ""}
        ${p.qty > 0 ? `<div class="sticky-buy"><button class="buy-left" data-act="add-cart" data-id="${p.id}">🛒 ${esc(t("addCart").toUpperCase())}</button><button class="buy-right" data-act="buy-now" data-id="${p.id}">⚡ ${esc(t("buyNow").toUpperCase())}</button></div>` : ""}`;
    }
    if (sc === "CART") {
      if (!calc.items.length) return `<div style="padding:70px 20px;text-align:center"><div style="font-size:52px">🛒</div><h2>${esc(t("cartEmpty"))}</h2><button class="btn-orange" style="max-width:220px" data-act="nav" data-sc="HOME">${esc(t("shopNow"))}</button></div>`;
      return `<div class="sub-top"><button class="back-btn" data-act="nav" data-sc="HOME">←</button><strong>${esc(t("cart"))} (${calc.itemCount})</strong></div>
        <div style="background:#fff;padding:12px 14px;margin-top:6px;font-size:13px;font-weight:600">📍 ${esc(t("deliverTo"))} ${esc(A.deliverPin || A.settings.shopAddress)}</div>
        ${calc.items.map(r => `<div style="background:#fff;margin-top:8px;padding:14px"><div style="display:flex;gap:12px"><div style="width:74px;height:88px;border-radius:8px;overflow:hidden;background:#FAFAFA;display:flex;align-items:center;justify-content:center" data-act="open-prod" data-id="${r.product.id}">${MB.productPhotoHtml(r.product.photos?.[0], r.product.category, "")}</div><div style="flex:1"><strong>${esc(r.product.name)}</strong><div style="font-size:12px;color:#6B7280">${esc(r.item.size)}</div><div style="font-weight:900;margin-top:4px">${esc(fm(r.product.sellPrice))}</div></div></div><div style="display:flex;gap:8px;margin-top:8px;align-items:center"><button class="btn-outline" data-act="cqty" data-k="${esc(r.item.key)}" data-d="-1">−</button><strong>${r.item.qty}</strong><button class="btn-outline" data-act="cqty" data-k="${esc(r.item.key)}" data-d="1">+</button><button style="font-weight:700" data-act="crem" data-k="${esc(r.item.key)}">🗑️ ${esc(t("remove"))}</button><button style="margin-left:auto;color:#2874F0;font-weight:700;font-size:12px" data-act="cwish" data-k="${esc(r.item.key)}">♡ ${esc(t("moveWish"))}</button></div></div>`).join("")}
        <div style="background:#fff;margin-top:8px;padding:14px"><div style="display:flex;gap:8px"><input id="couponInp" class="field" placeholder="Coupon code" value="${esc(A.appliedCouponCode || "")}"/><button class="btn-primary" style="width:auto;padding:0 16px" data-act="apply-cp">Apply</button></div>${A.profile.miniCoins > 0 ? `<label style="display:flex;gap:8px;margin-top:10px;background:#FFF8E1;padding:8px;border-radius:8px;font-weight:700"><input id="coinsChk" type="checkbox" ${A.useMiniCoins ? "checked" : ""}/> 🪙 Use Mini Coins (${A.profile.miniCoins})</label>` : ""}</div>
        <div style="background:#fff;margin-top:8px;padding:14px">${renderPriceRows(calc)}</div>
        <div class="sticky-buy" style="padding:8px 14px;height:auto;justify-content:space-between;align-items:center"><strong style="font-size:19px">${esc(fm(calc.total))}</strong><button class="btn-orange" style="width:auto;padding:12px 22px" data-act="nav" data-sc="CHECKOUT">${esc(t("placeOrderBar").toUpperCase())}</button></div>`;
    }
    if (sc === "CHECKOUT") {
      if (!calc.items.length) { A.screen = "CART"; return MB.renderShopScreen(calc); }
      const p = A.profile;
      return `<div class="sub-top"><button class="back-btn" data-act="nav" data-sc="CART">←</button><strong>${esc(t("checkoutT"))}</strong></div>
        <div class="stepper"><div class="step-item on"><span class="step-num">1</span>${esc(t("stepAddress"))}</div><div class="step-item"><span class="step-num">2</span>${esc(t("stepSummary"))}</div><div class="step-item"><span class="step-num">3</span>${esc(t("stepPayment"))}</div></div>
        <div style="background:#fff;padding:15px;display:flex;flex-direction:column;gap:10px;margin-top:8px">
          <input id="coName" class="field" placeholder="${esc(t("fullName"))}" value="${esc(p.name)}"/><input id="coPhone" class="field" type="tel" maxlength="10" placeholder="${esc(t("mobile"))}" value="${esc(p.phone)}"/>
          <textarea id="coAddr" class="field" rows="2" placeholder="${esc(t("address"))}">${esc(p.address)}</textarea>
          <div style="display:flex;gap:8px"><input id="coVillage" class="field" placeholder="${esc(t("village"))}" value="${esc(p.village)}"/><input id="coPin" class="field" type="tel" maxlength="6" placeholder="${esc(t("pincode"))}" value="${esc(p.pincode || A.deliverPin)}"/></div>
          <input id="coNote" class="field" placeholder="${esc(t("note"))}" value="${esc(p.note)}"/>
          <label style="display:flex;gap:8px;background:#EAF2FE;padding:10px;border-radius:10px;font-weight:700"><input type="radio" name="payMode" value="UPI" checked/> UPI / Shop QR Scanner</label>
          <label style="display:flex;gap:8px;background:#F9FAFB;padding:10px;border-radius:10px;font-weight:700"><input type="radio" name="payMode" value="COD"/> Cash on Delivery / Pay at Shop</label>
        </div>
        <div style="background:#fff;margin-top:8px;padding:15px">${renderPriceRows(calc)}</div>
        <div class="sticky-buy" style="padding:8px 14px;height:auto;justify-content:space-between;align-items:center"><strong style="font-size:19px">${esc(fm(calc.total))}</strong><button class="btn-orange" style="width:auto;padding:12px 22px" data-act="confirm-ord">${esc(t("placeOrder").toUpperCase())}</button></div>`;
    }
    if (sc === "PAY") {
      const o = A.orders.find(x => x.orderCode === A.activePayOrderCode) || A.orders[0];
      if (!o) { A.screen = "ORDERS"; return MB.renderShopScreen(calc); }
      const paid = o.paymentStatus === "paid", hasQr = Boolean(A.settings.shopQrImage), upiUrl = A.settings.upiId ? MB.buildUpiLink(A.settings.upiId, A.settings.shopName, o.grandTotal, o.orderCode) : "", qrSvg = (!hasQr && upiUrl) ? MB.renderQrSvg(upiUrl) : "";
      return `<div class="stepper"><div class="step-item done"><span class="step-num">✓</span>${esc(t("stepAddress"))}</div><div class="step-item done"><span class="step-num">✓</span>${esc(t("stepSummary"))}</div><div class="step-item on"><span class="step-num">3</span>${esc(t("stepPayment"))}</div></div>
        <div style="padding:10px;display:flex;flex-direction:column;gap:10px">
          <div class="card" style="padding:16px;text-align:center"><div style="font-size:38px">${paid ? "✅" : "🎉"}</div><h2 style="margin:4px 0">${esc(t("orderPlaced"))}</h2><strong style="color:#2874F0">${esc(o.orderCode)}</strong></div>
          ${!paid && o.paymentMode === "UPI" ? `<div class="card" style="padding:16px;text-align:center;display:flex;flex-direction:column;gap:10px;align-items:center">
            <strong>💳 ${esc(t("payT"))}: ${esc(fm(o.grandTotal))}</strong>
            ${hasQr ? `<img src="${esc(A.settings.shopQrImage)}" style="width:220px;height:220px;object-fit:contain;border:1px solid var(--line);border-radius:12px;padding:8px" alt="QR"/>` : ""}
            ${upiUrl ? `<a href="${esc(upiUrl)}" class="btn-green" style="text-decoration:none;display:block">📱 ${esc(t("payNow"))}</a>` : ""}
            ${qrSvg ? `<div style="border:1px solid var(--line);padding:8px;border-radius:10px">${qrSvg}</div>` : ""}
            <input id="payPayerInp" class="field" placeholder="Who paid? (Payer Name)" value="${esc(o.paymentPayerName || o.name)}"/><input id="payUtrInp" class="field" placeholder="UTR Ref No." value="${esc(o.paymentUtr)}"/>
            ${o.paymentScreenshot ? `<img src="${esc(o.paymentScreenshot)}" style="max-width:160px;border-radius:10px" alt="shot"/>` : ""}
            <div style="display:flex;gap:8px;width:100%"><label class="btn-primary" style="flex:1;text-align:center;cursor:pointer">📷 Screenshot<input id="payShotInp" type="file" accept="image/*" style="display:none" data-code="${esc(o.orderCode)}"/></label><button class="btn-green" style="flex:1" data-act="pay-claim" data-code="${esc(o.orderCode)}">I Paid ✓</button></div>
            ${A.settings.whatsappNumber ? `<button class="btn-outline" style="width:100%;color:#075E54;border-color:#25D366" data-act="wa-pay" data-code="${esc(o.orderCode)}">⚠️ Payment issue? WhatsApp Screenshot</button>` : ""}
          </div>` : ""}
          <div class="card" style="padding:14px;display:flex;flex-direction:column;gap:8px">
            <strong>${esc(t("orderSummary"))}</strong>
            ${(o.items || []).map(i => `<div style="display:flex;justify-content:space-between;font-size:13px"><span>${esc(i.name)} ${i.size ? `(${esc(i.size)})` : ""} × ${i.qty}</span><strong>${esc(fm(i.price * i.qty))}</strong></div>`).join("")}
            <hr style="border:none;border-top:1px solid var(--line)"/>
            <div style="display:flex;justify-content:space-between;font-weight:900"><span>${esc(t("totalPay"))}</span><span>${esc(fm(o.grandTotal))}</span></div>
            <button class="btn-primary" data-act="nav" data-sc="ORDERS">${esc(t("viewOrders"))}</button><button class="btn-outline" data-act="nav" data-sc="HOME">${esc(t("keepShopping"))}</button>
          </div>
        </div>`;
    }
    if (sc === "ORDERS") {
      const shown = A.orderFilterPhone ? A.orders.filter(o => MB.cleanPhone(o.phone) === A.orderFilterPhone) : A.orders;
      const steps = ["new", "confirmed", "packed", "shipped", "delivered"];
      return `<div style="padding:10px;display:flex;flex-direction:column;gap:10px">
        <div class="card" style="padding:14px"><strong style="font-size:18px">📦 ${esc(t("myOrders"))}</strong></div>
        <div class="card" style="padding:14px;display:flex;flex-direction:column;gap:8px"><strong>🔍 ${esc(t("trackT"))}</strong><input id="trkPhone" class="field" type="tel" maxlength="10" placeholder="${esc(t("mobile"))} *" value="${esc(A.profile.phone)}"/><input id="trkCode" class="field" placeholder="${esc(t("orderNo"))} (Optional)"/><button class="btn-primary" data-act="trk-ord">${esc(t("trackBtn"))}</button></div>
        ${A.orderFilterPhone ? `<div style="background:#EAF2FE;padding:10px;border-radius:10px;display:flex;justify-content:space-between"><strong>📱 ${esc(A.orderFilterPhone)} (${shown.length})</strong><button data-act="clr-ord-f" style="color:#2874F0;font-weight:800">Show all</button></div>` : ""}
        ${shown.length ? shown.map(o => `<div class="card" style="padding:14px;${A.focusOrderCode === o.orderCode ? "border:2px solid #2874F0" : ""}"><div style="display:flex;justify-content:space-between"><strong>${esc(o.orderCode)}</strong><span class="pill" style="background:#EAF2FE;color:#1B5BD7">${esc(o.status)} • ${esc(o.paymentStatus)}</span></div>${o.status === "cancelled" ? `<div style="color:#D92D20;font-weight:800;margin:6px 0">✕ ${esc(t("statusCancelled"))}</div>` : `<div class="tracker">${steps.map((st, i) => `<div class="tr-step ${i <= steps.indexOf(o.status) ? "on" : ""}"><div class="tr-dot">${i < steps.indexOf(o.status) ? "✓" : i + 1}</div>${st}</div>`).join("")}</div>`}<div style="font-size:12px;color:#6B7280">📍 ${esc([o.name, o.phone, o.address, o.village, o.pincode].filter(Boolean).join(", "))}</div>${(o.items || []).map(i => `<div style="display:flex;justify-content:space-between;font-size:13px;margin-top:4px"><span>${esc(i.name)} ${i.size ? `(${esc(i.size)})` : ""} × ${i.qty}</span><strong>${esc(fm(i.price * i.qty))}</strong></div>`).join("")}<hr style="border:none;border-top:1px solid #F0F0F0;margin:8px 0"/><div style="display:flex;justify-content:space-between;font-weight:900"><span>${esc(t("totalPay"))}</span><span>${esc(fm(o.grandTotal))}</span></div>${o.paymentPayerName || o.paymentUtr ? `<div style="font-size:11.5px;color:#1B5BD7;margin-top:4px">💳 ${esc(o.paymentPayerName || "")} ${o.paymentUtr ? "• UTR: " + esc(o.paymentUtr) : ""}</div>` : ""}<div style="display:flex;gap:8px;margin-top:8px">${o.paymentStatus !== "paid" && o.status !== "cancelled" ? `<button class="btn-green" style="padding:8px" data-act="open-pay" data-code="${esc(o.orderCode)}">💳 ${esc(t("payNow"))}</button>` : ""}${o.paymentStatus === "rejected" && A.settings.whatsappNumber ? `<button class="btn-outline" style="color:#075E54" data-act="wa-pay" data-code="${esc(o.orderCode)}">Send Shot</button>` : ""}${o.status === "new" || o.status === "confirmed" ? `<button class="btn-outline" style="color:#D92D20" data-act="cancel-ord" data-code="${esc(o.orderCode)}">Cancel</button>` : ""}</div></div>`).join("") : `<div class="card" style="padding:26px;text-align:center"><strong>${esc(t("ordersEmpty"))}</strong></div>`}
      </div>`;
    }
    if (sc === "WISHLIST") {
      const list = Object.keys(A.wishlist).map(id => A.products.find(p => p.id === Number(id))).filter(Boolean);
      return `<div class="sub-top"><button class="back-btn" data-act="nav" data-sc="HOME">←</button><strong>❤️ ${esc(t("myWishlist"))} (${list.length})</strong></div>${list.length ? `<div class="prod-grid">${list.map(renderProductCard).join("")}</div>` : `<div class="card" style="margin:12px;padding:28px;text-align:center"><strong>${esc(t("wishlistEmpty"))}</strong></div>`}`;
    }
    if (sc === "NOTIFICATIONS") {
      return `<div class="sub-top"><button class="back-btn" data-act="nav" data-sc="HOME">←</button><strong>🔔 ${esc(t("notifications"))}</strong></div><div style="padding:12px">${A.orders.slice(0, 8).map(o => `<div class="card" style="padding:12px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center"><div><strong>📦 ${esc(o.orderCode)} — ${esc(o.status)}</strong><div style="font-size:12px;color:#6B7280">${esc(fm(o.grandTotal))} • ${esc(o.paymentStatus)}</div></div><button class="btn-primary" style="width:auto;padding:6px 12px;font-size:12px" data-act="nav" data-sc="ORDERS">${esc(t("see"))}</button></div>`).join("") || `<div class="card" style="padding:26px;text-align:center"><strong>${esc(t("notifEmpty"))}</strong></div>`}</div>`;
    }
    if (!A.supportStarted) {
      return `<div class="wa-wrap"><div class="wa-head"><div class="wa-avatar"><img src="./golu_avatar.png" onerror="this.style.display='none'" style="width:100%;height:100%;border-radius:50%;object-fit:cover"/><div class="wa-online"></div></div><div><strong>Golu • Mini Bazaar</strong><div style="font-size:12px;opacity:.85">Online • Instant Reply</div></div></div><div style="padding:16px"><div class="card" style="padding:18px;display:flex;flex-direction:column;gap:10px"><strong>नमस्ते! मैं गोलू हूँ 👋</strong><div style="font-size:12.5px;color:#6B7280">${esc(t("supportIntro"))}</div><input id="supName" class="field" placeholder="${esc(t("yourName"))}" value="${esc(A.supportName || A.profile.name)}"/><input id="supPhone" class="field" type="tel" maxlength="10" placeholder="${esc(t("mobile"))}" value="${esc(A.supportPhone || A.profile.phone)}"/><button class="btn-primary" style="background:#128C7E" data-act="start-sup">💬 ${esc(t("startChat"))}</button></div></div></div>`;
    }
    const msgs = [{ sender: "golu", text: t("chatHello"), recs: [] }, ...A.supportMessages];
    return `<div class="wa-wrap"><div class="wa-head"><div class="wa-avatar">🤖<div class="wa-online"></div></div><div style="flex:1"><strong>Golu • Mini Bazaar</strong><div style="font-size:12px">${A.goluTyping ? "typing..." : "online • instant helper"}</div></div><button data-act="ref-sup" style="color:#fff;font-size:18px">🔄</button></div>
      <div class="wa-msgs" id="waMsgs">${msgs.map(m => `<div class="bubble ${m.sender === "customer" ? "me" : "them"}">${m.sender !== "customer" ? `<div style="font-size:11px;font-weight:800;color:#128C7E">${m.sender === "owner" ? "🏪 Shop Owner" : "Golu"}</div>` : ""}<div>${esc(String(m.text || "").replace(/^🤖\s*Golu:\s*/i, "").replace(/\*\*/g, "")).replace(/\n/g, "<br/>")}</div>${m.photo ? `<img src="${esc(m.photo)}" style="max-width:170px;border-radius:8px;margin-top:5px"/>` : ""}</div>${(m.recs || []).length ? `<div class="h-row">${m.recs.map(id => A.products.find(p => p.id === id)).filter(Boolean).map(p => `<div class="card" data-act="open-prod" data-id="${p.id}" style="width:140px;padding:6px;flex-shrink:0;cursor:pointer"><div class="p-name">${esc(p.name)}</div><strong style="color:#388E3C">${esc(fm(p.sellPrice))}</strong></div>`).join("")}</div>` : ""}`).join("")}</div>
      <div class="wa-chips">${[t("askPrice"), t("askSize"), t("askDelivery"), t("askOrder"), t("askPay"), t("askOffer"), "Shirt + Jeans pair?"].map(c => `<button class="wa-chip" data-act="chip-send" data-txt="${esc(c)}">${esc(c)}</button>`).join("")}</div>
      <div class="wa-input-bar"><div class="wa-input-pill"><input id="chatInp" placeholder="${esc(t("chatPh"))}"/><label style="cursor:pointer;font-size:18px;padding:4px">📎<input id="chatPhotoInp" type="file" accept="image/*" style="display:none"/></label></div><button class="wa-send" data-act="chat-send">➤</button></div></div>`;
  };
})(window.MB);
