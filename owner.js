(function (MB) {
  "use strict";

  MB.drawReportChart = function () {
    const cv = document.getElementById("reportChart");
    if (!cv) return;
    const r = MB.getReport(), ctx = cv.getContext("2d"), w = cv.width, h = cv.height;
    ctx.clearRect(0, 0, w, h);
    const bars = [
      { l: "Rev", v: Math.max(0, r.totalRevenue), c: "#2874F0" },
      { l: "Cost", v: Math.max(0, r.totalCogs), c: "#FF9F00" },
      { l: "Exp", v: Math.max(0, r.totalExpenses), c: "#D92D20" },
      { l: "Profit", v: Math.max(0, r.netProfit), c: "#16834A" }
    ];
    const maxV = Math.max(1, ...bars.map(b => b.v)), bw = w / (bars.length * 2);
    bars.forEach((b, i) => {
      const bh = Math.max(6, (b.v / maxV) * (h - 28)), x = bw * (i * 2 + 0.5), y = h - 18 - bh;
      ctx.fillStyle = b.c;
      ctx.fillRect(x, y, bw, bh);
      ctx.fillStyle = "#374151"; ctx.font = "bold 11px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(b.l, x + bw / 2, h - 4);
    });
  };

  MB.renderOwner = function () {
    const A = MB.APP, esc = MB.esc, fm = MB.formatMoney, Sec = MB.Sec;

    if (!A.ownerAuth) {
      const cfg = Sec.isConfigured(), hasP = Sec.hasPin();
      return `
        <div style="min-height:100vh;background:linear-gradient(180deg,#EA580C,#F97316,#F4F6F8);padding:14px">
          <div style="color:#fff;font-weight:800"><button data-act="exit-own" style="color:#fff;font-size:22px">←</button> Customer Shop</div>
          <div class="card" style="margin:26px 8px;padding:22px;text-align:center">
            <h2>${cfg ? "MINI BAZAAR OWNER" : "Owner Security Setup"}</h2>
            <p style="font-size:12px;color:#6B7280">${cfg ? "PBKDF2 लॉक • 5 गलत प्रयास पर ऑटो लॉकआउट" : "पहली बार अपना यूज़रनेम, पासवर्ड और PIN सेट करें।"}</p>
            ${cfg && hasP ? `<div style="display:flex;justify-content:center;gap:8px;margin-bottom:10px"><button class="fchip ${A.ownerUsePin ? "on" : ""}" data-act="own-pm" data-v="1">Quick PIN</button><button class="fchip ${!A.ownerUsePin ? "on" : ""}" data-act="own-pm" data-v="0">Password</button></div>` : ""}
            ${cfg && A.ownerUsePin
              ? `<input id="ownPinInp" class="field" type="password" inputmode="numeric" placeholder="Owner PIN"/><button class="btn-orange" style="margin-top:10px;background:#EA580C" data-act="own-lpin">अनलॉक करें 🔓</button>`
              : `<input id="ownUserInp" class="field" placeholder="Username" value="${esc(Sec.getUsername())}"/><input id="ownPassInp" class="field" style="margin-top:8px" type="password" placeholder="Password (min 6)"/><input id="ownPinSetup" class="field" style="margin-top:8px;${cfg ? "display:none" : ""}" type="password" inputmode="numeric" placeholder="Quick PIN (4-8 digits)"/><button class="btn-orange" style="margin-top:10px;background:#EA580C" data-act="own-lpass">${cfg ? "लॉगिन करें" : "सेटअप पूरा करें ✓"}</button>`}
            ${A.ownerAuthErr ? `<div style="color:#D92D20;font-weight:700;margin-top:8px">${esc(A.ownerAuthErr)}</div>` : ""}
          </div>
        </div>`;
    }

    if (A.ownerJarvisOpen) return MB.renderJarvis();

    const rep = MB.getReport();
    const badge = A.orders.filter(o => o.status === "new" || o.paymentStatus === "claimed").length;
    const tabs = [["DASHBOARD", "🏠 Home"], ["JARVIS", "🎙️ Jarvis"], ["GROWTH", "📈 Growth"], ["PRODUCTS", "👕 Stock"], ["SALES", "🧾 Bill"], ["KHATA", "📒 Khata"], ["OFFERS", "🎁 Offers"], ["ORDERS", badge ? `📦 Orders (${badge})` : "📦 Orders"], ["REPORTS", "📊 Reports"], ["SETTINGS", "⚙️ Settings"]];
    let body = "";

    if (A.ownerTab === "DASHBOARD") {
      const low = A.products.filter(p => p.qty <= 3);
      body = `
        <div data-act="otab" data-t="JARVIS" style="border-radius:16px;padding:14px;color:#fff;background:linear-gradient(90deg,#020814,#06253A,#0891B2);display:flex;align-items:center;gap:12px;cursor:pointer">
          <span style="font-size:24px">🎙️</span>
          <div style="flex:1"><strong style="color:#67E8F9">J.A.R.V.I.S. • Offline Core</strong><div style="font-size:11.5px;opacity:.85">बोलकर बात करें • मेमोरी • App Doctor</div></div>
          <span class="pill" style="background:#22D3EE;color:#020814">OPEN</span>
        </div>
        <div class="kpi-grid">
          <div class="kpi-tile" data-act="otab" data-t="PRODUCTS"><div style="font-size:12px;color:#6B7280">👕 प्रोडक्ट</div><strong style="font-size:20px;color:#EA580C">${A.products.length}</strong><div style="font-size:11px">${rep.totalStockPieces} पीस</div></div>
          <div class="kpi-tile" data-act="otab" data-t="SALES"><div style="font-size:12px;color:#6B7280">💰 आज बिक्री</div><strong style="font-size:20px;color:#16834A">${esc(fm(rep.todaySales))}</strong><div style="font-size:11px">लाभ ${esc(fm(rep.todayProfit))}</div></div>
          <div class="kpi-tile" data-act="otab" data-t="KHATA"><div style="font-size:12px;color:#6B7280">📒 लेना (Udhaar)</div><strong style="font-size:20px;color:#1B5BD7">${esc(fm(rep.udhaarToReceive))}</strong><div style="font-size:11px">देना ${esc(fm(rep.udhaarToPay))}</div></div>
          <div class="kpi-tile" data-act="otab" data-t="REPORTS"><div style="font-size:12px;color:#6B7280">📈 नेट लाभ</div><strong style="font-size:20px;color:#7E22CE">${esc(fm(rep.netProfit))}</strong><div style="font-size:11px">खर्च ${esc(fm(rep.totalExpenses))}</div></div>
        </div>
        <div class="card" style="padding:14px">
          <strong>⚠️ कम स्टॉक अलर्ट (${low.length})</strong>
          ${low.slice(0, 6).map(p => `<div style="display:flex;align-items:center;gap:10px;background:#FDECEA;padding:8px;border-radius:10px;margin-top:8px"><div style="width:40px;height:40px;border-radius:8px;overflow:hidden;flex-shrink:0">${MB.productPhotoHtml(p.photos?.[0], p.category, "")}</div><strong style="flex:1;font-size:13px">${esc(p.name)} (${p.qty} पीस)</strong><button style="background:#EA580C;color:#fff;padding:6px 12px;border-radius:8px;font-weight:800" data-act="sadj" data-id="${p.id}" data-d="5">+5</button></div>`).join("") || `<div style="color:#388E3C;margin-top:6px">✅ सभी स्टॉक पर्याप्त हैं।</div>`}
        </div>
        <div class="card" style="padding:14px"><strong>🤖 AI दुकान सहायक</strong><div style="display:flex;gap:8px;margin-top:8px"><input id="ownAiInp" class="field" placeholder="कम स्टॉक / मुनाफा / खर्च"/><button class="btn-primary" style="width:auto" data-act="oai">पूछें</button></div>${A.ownerAiAnswer ? `<div style="background:#EAF2FE;padding:10px;border-radius:10px;margin-top:8px">${esc(A.ownerAiAnswer)}</div>` : ""}</div>`;
    } else if (A.ownerTab === "PRODUCTS") {
      const ep = A.ownerEditingId ? A.products.find(p => p.id === A.ownerEditingId) : null;
      body = `
        <div class="card" style="padding:14px;display:flex;flex-direction:column;gap:8px">
          <strong>${ep ? "✏️ बदलें" : "➕ नया कपड़ा जोड़ें (फोटो के साथ)"}</strong>
          <label class="btn-outline" style="text-align:center;cursor:pointer">📷 फोटो चुनें<input id="ownProdPhotoInp" type="file" accept="image/*" style="display:none"/></label>
          ${A.ownerPickedPhoto ? `<img src="${esc(A.ownerPickedPhoto)}" style="width:72px;height:72px;object-fit:cover;border-radius:10px"/>` : ""}
          <input id="opName" class="field" placeholder="नाम *" value="${esc(ep?.name || "")}"/>
          <div style="display:flex;gap:8px"><input id="opCat" class="field" placeholder="Category" value="${esc(ep?.category || "Shirt")}"/><input id="opColor" class="field" placeholder="रंग" value="${esc(ep?.color || "")}"/></div>
          <div style="display:flex;gap:8px"><input id="opCost" class="field" type="number" placeholder="खरीद ₹" value="${ep?.costPrice || ""}"/><input id="opMrp" class="field" type="number" placeholder="MRP ₹" value="${ep?.mrp || ""}"/><input id="opSell" class="field" type="number" placeholder="बिक्री ₹ *" value="${ep?.sellPrice || ""}"/></div>
          <div style="display:flex;gap:8px"><input id="opQty" class="field" type="number" placeholder="पीस" value="${ep ? ep.qty : 10}"/><input id="opSizes" class="field" placeholder="M, L, XL" value="${esc(ep ? (ep.sizes || []).map(s => s.size).join(", ") : "M, L, XL")}"/></div>
          <div style="display:flex;gap:8px"><input id="opSku" class="field" placeholder="SKU/कोड" value="${esc(ep?.sku || "")}"/><input id="opGst" class="field" type="number" placeholder="GST %" value="${ep?.gstPercent ?? 5}"/></div>
          <div style="display:flex;gap:12px;font-size:13px;font-weight:700"><label><input id="opTrend" type="checkbox" ${ep?.trending ? "checked" : ""}/> 🔥 Trending</label><label><input id="opFeat" type="checkbox" ${ep?.featured ? "checked" : ""}/> ⭐ Featured</label></div>
          <div style="display:flex;gap:8px"><button class="btn-orange" style="background:#EA580C" data-act="save-prod">सेव करें ✓</button><button class="btn-outline" data-act="clr-prod">साफ</button></div>
        </div>
        ${A.products.map(p => `<div class="card" style="padding:10px;display:flex;align-items:center;gap:10px"><div style="width:52px;height:52px;border-radius:10px;overflow:hidden;flex-shrink:0">${MB.productPhotoHtml(p.photos?.[0], p.category, "")}</div><div style="flex:1;min-width:0"><strong class="p-name">${esc(p.name)}</strong><div style="font-size:12px;color:#6B7280">खरीद ${esc(fm(p.costPrice))} • बिक्री ${esc(fm(p.sellPrice))}</div><div style="display:flex;gap:8px;align-items:center;margin-top:3px"><button class="btn-outline" style="padding:2px 8px" data-act="sadj" data-id="${p.id}" data-d="-1">−</button><strong style="color:${p.qty <= 3 ? "#D92D20" : "#16834A"}">${p.qty} पीस</strong><button class="btn-outline" style="padding:2px 8px" data-act="sadj" data-id="${p.id}" data-d="1">+</button></div></div><button data-act="edit-p" data-id="${p.id}">✏️</button><button data-act="del-p" data-id="${p.id}">🗑️</button></div>`).join("")}`;
    } else if (A.ownerTab === "SALES") {
      body = `
        <div style="display:flex;gap:8px">${["🧾 बिल", "📥 खरीद", "💸 खर्च"].map((l, i) => `<button class="fchip ${A.ownerSaleMode === i ? "on" : ""}" data-act="smode" data-m="${i}">${l}</button>`).join("")}</div>
        ${A.ownerSaleMode === 0
          ? `<div class="card" style="padding:14px;display:flex;flex-direction:column;gap:8px"><select id="saleProd" class="field">${A.products.map(p => `<option value="${p.id}">${esc(p.name)} (${p.qty})</option>`).join("")}</select><div style="display:flex;gap:8px"><input id="saleQty" class="field" type="number" value="1"/><input id="salePrice" class="field" type="number" placeholder="रेट ₹"/></div><select id="salePay" class="field"><option>Cash</option><option>UPI</option><option>Udhaar</option></select><div style="display:flex;gap:8px"><input id="saleCust" class="field" placeholder="ग्राहक"/><input id="salePhone" class="field" placeholder="मोबाइल"/></div><button class="btn-green" data-act="add-sale">बिक्री सेव करें ✓</button></div>${A.sales.map(s => `<div class="card" style="padding:12px;display:flex;align-items:center;gap:8px"><div style="flex:1"><strong>${esc(s.productName)} × ${s.qty} — ${esc(fm(s.total))}</strong><div style="font-size:12px;color:#6B7280">${esc(s.billNo)} • ${esc(s.paymentMode)}</div></div><button data-act="wa-bill" data-id="${s.id}">💬</button><button data-act="del-sale" data-id="${s.id}">🗑️</button></div>`).join("")}`
          : A.ownerSaleMode === 1
          ? `<div class="card" style="padding:14px;display:flex;flex-direction:column;gap:8px"><select id="purProd" class="field">${A.products.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join("")}</select><input id="purSup" class="field" placeholder="सप्लायर"/><div style="display:flex;gap:8px"><input id="purQty" class="field" type="number" value="10"/><input id="purCost" class="field" type="number" placeholder="रेट ₹"/></div><select id="purPay" class="field"><option>Cash</option><option>UPI</option><option>Udhaar</option></select><button class="btn-primary" data-act="add-pur">खरीद सेव करें ✓</button></div>${A.purchases.map(pu => `<div class="card" style="padding:12px"><strong>${esc(pu.productName)} × ${pu.qty} — ${esc(fm(pu.total))}</strong><div style="font-size:12px;color:#6B7280">${esc(pu.supplierName)} • ${esc(pu.paymentMode)}</div></div>`).join("")}`
          : `<div class="card" style="padding:14px;display:flex;flex-direction:column;gap:8px"><input id="expTitle" class="field" placeholder="खर्च कारण"/><input id="expAmt" class="field" type="number" placeholder="रकम ₹"/><button class="btn-orange" style="background:#EA580C" data-act="add-exp">खर्च सेव करें ✓</button></div>${A.expenses.map(e => `<div class="card" style="padding:12px;display:flex;justify-content:space-between"><span>${esc(e.title)} — ${esc(fm(e.amount))}</span><button data-act="del-exp" data-id="${e.id}">🗑️</button></div>`).join("")}`}`;
    } else if (A.ownerTab === "KHATA") {
      body = `
        <div style="display:flex;gap:10px"><div class="card" style="flex:1;padding:12px;background:#E8F5E9"><div style="font-size:11px;color:#16834A;font-weight:700">आपको मिलेंगे</div><strong style="font-size:19px;color:#16834A">${esc(fm(rep.udhaarToReceive))}</strong></div><div class="card" style="flex:1;padding:12px;background:#FDECEA"><div style="font-size:11px;color:#D92D20;font-weight:700">आपको देने हैं</div><strong style="font-size:19px;color:#D92D20">${esc(fm(rep.udhaarToPay))}</strong></div></div>
        <div class="card" style="padding:14px;display:flex;flex-direction:column;gap:8px"><strong>➕ नया खाता</strong><input id="khName" class="field" placeholder="नाम"/><input id="khPhone" class="field" placeholder="मोबाइल"/><select id="khType" class="field"><option value="customer">ग्राहक</option><option value="supplier">सप्लायर</option></select><button class="btn-orange" style="background:#EA580C" data-act="add-party">जोड़ें</button></div>
        ${A.parties.map(pt => `<div class="card" style="padding:12px;display:flex;align-items:center;gap:8px"><div style="flex:1;cursor:pointer" data-act="open-pt" data-id="${pt.id}"><strong>${esc(pt.name)}</strong><div style="font-size:12px;color:${pt.balance >= 0 ? "#16834A" : "#D92D20"}">${esc(fm(Math.abs(pt.balance)))} (${pt.balance >= 0 ? "लेना" : "देना"})</div></div>${pt.phone?.length === 10 ? `<button data-act="wa-pt" data-id="${pt.id}">💬</button><a href="tel:+91${esc(pt.phone)}" style="text-decoration:none;font-size:18px">📞</a>` : ""}</div>`).join("")}`;
    } else if (A.ownerTab === "OFFERS") {
      const ownOff = MB.Storage.get("owner_offers", []);
      body = `
        <div class="card" style="padding:14px;display:flex;flex-direction:column;gap:8px"><strong>⏰ सेल टाइमर</strong><input id="saleNm" class="field" placeholder="सेल नाम" value="${esc(A.settings.saleName)}"/><input id="saleHrs" class="field" type="number" value="24"/><div style="display:flex;gap:8px"><button class="btn-primary" style="background:#D92D20" data-act="start-sale">शुरू 🔥</button><button class="btn-outline" data-act="stop-sale">रोकें</button></div></div>
        <div class="card" style="padding:14px;display:flex;flex-direction:column;gap:8px"><strong>🎁 नया ऑफ़र</strong><input id="ofTitle" class="field" placeholder="नाम"/><select id="ofKind" class="field"><option value="b2g1">B2G1</option><option value="percent">% Off</option><option value="flat">₹ Off</option></select><input id="ofVal" class="field" type="number" value="10"/><button class="btn-orange" style="background:#EA580C" data-act="add-off">लाइव करें ✓</button></div>
        ${ownOff.map(o => `<div class="card" style="padding:12px;display:flex;align-items:center;gap:8px"><div style="flex:1"><strong>${esc(o.title)}</strong><div style="font-size:12px;color:#6B7280">${esc(o.kind)} • ${o.value}</div></div><button data-act="wa-off" data-id="${o.id}">💬</button><button data-act="del-off" data-id="${o.id}">🗑️</button></div>`).join("")}
        <div class="card" style="padding:14px;display:flex;flex-direction:column;gap:8px"><strong>🎟️ कूपन</strong><input id="cpCode" class="field" placeholder="DIWALI100"/><input id="cpVal" class="field" type="number" value="100"/><input id="cpMin" class="field" type="number" value="500"/><button class="btn-primary" data-act="add-cp">सेव ✓</button></div>
        ${A.coupons.map(c => `<div class="card" style="padding:12px;display:flex;justify-content:space-between"><strong>${esc(c.code)} (${c.value})</strong><button data-act="del-cp" data-code="${esc(c.code)}">🗑️</button></div>`).join("")}`;
    } else if (A.ownerTab === "ORDERS") {
      body = A.orders.map(o => `<div class="card" style="padding:12px;display:flex;flex-direction:column;gap:6px"><div style="display:flex;justify-content:space-between"><strong>${esc(o.orderCode)}</strong><strong style="color:#16834A">${esc(fm(o.grandTotal))}</strong></div><div style="font-size:12.5px">${esc(o.name)} • ${esc(o.phone)}</div>${o.paymentPayerName || o.paymentUtr || o.paymentScreenshot ? `<div style="background:#F0FDF4;padding:8px;border-radius:8px;font-size:12px;display:flex;justify-content:space-between;align-items:center"><div>👤 ${esc(o.paymentPayerName || o.name)} ${o.paymentUtr ? "• UTR: " + esc(o.paymentUtr) : ""}</div>${o.paymentScreenshot ? `<img src="${esc(o.paymentScreenshot)}" data-act="view-shot" data-code="${esc(o.orderCode)}" style="width:48px;height:60px;object-fit:cover;border-radius:6px;cursor:pointer"/>` : ""}</div>` : ""}<div style="display:flex;gap:6px"><button class="btn-green" style="padding:8px;font-size:11px" data-act="ord-u" data-c="${esc(o.orderCode)}" data-s="confirmed" data-p="paid">Confirm & Paid</button><button class="btn-outline" style="padding:8px;font-size:11px" data-act="ord-u" data-c="${esc(o.orderCode)}" data-s="shipped" data-p="${esc(o.paymentStatus)}">Ship</button><button class="btn-outline" style="padding:8px;font-size:11px;color:#D92D20" data-act="ord-u" data-c="${esc(o.orderCode)}" data-s="${esc(o.status)}" data-p="rejected">Reject</button></div><div style="display:flex;gap:6px"><button class="btn-outline" style="padding:6px 10px;font-size:11.5px" data-act="wa-ord" data-code="${esc(o.orderCode)}">WhatsApp</button>${o.phone ? `<a href="tel:+91${esc(o.phone)}" class="btn-outline" style="text-decoration:none;padding:6px 10px;font-size:11.5px">Call</a>` : ""}</div></div>`).join("") || `<div style="color:#6B7280">कोई ऑर्डर नहीं।</div>`;
    } else if (A.ownerTab === "GROWTH") {
      const sp = A.products.find(p => p.id === A.ownerGrowthProdId) || A.products[0];
      const cap = sp ? `🔥 ${sp.name} सिर्फ़ ${fm(sp.sellPrice)} में!\n⚡ स्टॉक: ${sp.qty} पीस बाकी!\n📍 ${A.settings.shopName}, ${A.settings.shopAddress}\n#MiniBazaar #TrendingReel` : "पहले स्टॉक जोड़ें।";
      const broadcast = `🛍️ *${A.settings.shopName} — लाइव स्टॉक!*\nअभी *${A.products.filter(p => p.qty > 0).length}* डिज़ाइन लाइव हैं।\n📍 ${A.settings.shopAddress}`;
      const dead = A.products.filter(p => p.qty >= 3 && p.soldQty === 0);
      const margins = [...A.products].filter(p => p.sellPrice > 0).sort((a, b) => (b.sellPrice - b.costPrice) - (a.sellPrice - a.costPrice)).slice(0, 5);
      const vipMap = {}; A.orders.filter(o => o.phone && o.status !== "cancelled").forEach(o => { if (!vipMap[o.phone]) vipMap[o.phone] = { name: o.name, phone: o.phone, cnt: 0, tot: 0 }; vipMap[o.phone].cnt++; vipMap[o.phone].tot += o.grandTotal; });
      const vips = Object.values(vipMap).sort((a, b) => b.cnt - a.cnt || b.tot - a.tot).slice(0, 5);
      body = `
        <div class="card" style="padding:14px;display:flex;flex-direction:column;gap:8px"><strong>🎬 Instagram Reel कैप्शन</strong><select id="grProd" class="field">${A.products.map(p => `<option value="${p.id}" ${sp && sp.id === p.id ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select><div style="background:#FFF1F2;padding:10px;border-radius:10px;white-space:pre-line;font-size:12.5px">${esc(cap)}</div><div style="display:flex;gap:8px"><button class="btn-outline" style="flex:1" data-act="gr-copy" data-txt="${esc(cap)}">📋 Copy</button><button class="btn-primary" style="flex:1;background:#DB2777" data-act="gr-wa" data-txt="${esc(cap)}">💬 WhatsApp</button></div></div>
        <div class="card" style="padding:14px;display:flex;flex-direction:column;gap:8px"><strong>📢 WhatsApp स्टेटस / ग्रुप ब्रॉडकास्ट</strong><div style="background:#E8F5E9;padding:10px;border-radius:10px;white-space:pre-line;font-size:12.5px">${esc(broadcast)}</div><button class="btn-green" data-act="gr-wa" data-txt="${esc(broadcast)}">💬 WhatsApp भेजें</button></div>
        <div class="card" style="padding:14px"><strong>⚠️ रुका हुआ माल (Dead Stock — ${dead.length})</strong>${dead.slice(0, 4).map(p => `<div style="display:flex;justify-content:space-between;align-items:center;background:#FFF7ED;padding:8px;border-radius:10px;margin-top:6px"><span>${esc(p.name)} (${p.qty})</span><button style="background:#EA580C;color:#fff;padding:5px 10px;border-radius:8px" data-act="gr-wa" data-txt="${esc(`🔥 ${p.name} सिर्फ़ ${fm(p.sellPrice)} में — ${A.settings.shopName}`)}">प्रमोट</button></div>`).join("") || `<div style="color:#388E3C;margin-top:6px">✅ कोई डेड स्टॉक नहीं।</div>`}</div>
        <div class="card" style="padding:14px"><strong>💎 सबसे ज़्यादा मुनाफा</strong>${margins.map((p, i) => `<div style="display:flex;justify-content:space-between;margin-top:6px;font-size:13px"><span>#${i + 1} ${esc(p.name)}</span><strong style="color:#16834A">+${esc(fm(p.sellPrice - p.costPrice))}</strong></div>`).join("")}</div>
        <div class="card" style="padding:14px"><strong>⭐ VIP ग्राहक</strong>${vips.map(v => `<div style="display:flex;justify-content:space-between;align-items:center;background:#FFFBEB;padding:8px;border-radius:10px;margin-top:6px"><div><strong>${esc(v.name)}</strong><div style="font-size:11.5px;color:#6B7280">${v.cnt} ऑर्डर • ${esc(fm(v.tot))}</div></div><button style="background:#25D366;color:#fff;padding:5px 10px;border-radius:8px" data-act="gr-wa-p" data-ph="${esc(v.phone)}" data-txt="${esc(`नमस्ते ${v.name} जी, ${A.settings.shopName} में नया स्टॉक आ गया है!`)}">WhatsApp</button></div>`).join("") || `<div style="color:#6B7280;margin-top:6px">अभी VIP लिस्ट खाली है।</div>`}</div>`;
    } else if (A.ownerTab === "REPORTS") {
      body = `
        <div class="card" style="padding:14px"><strong>📊 बिजनेस चार्ट (Revenue vs Cost vs Profit)</strong><canvas id="reportChart" width="320" height="145" style="width:100%;height:145px;margin-top:8px"></canvas></div>
        <div class="card" style="padding:14px;display:flex;flex-direction:column;gap:6px;font-size:13.5px"><strong style="font-size:16px">🧾 पूरा हिसाब (P&L / GST)</strong>
          <div style="display:flex;justify-content:space-between"><span>कुल बिक्री</span><strong>${esc(fm(rep.totalRevenue))}</strong></div>
          <div style="display:flex;justify-content:space-between"><span>लागत (COGS)</span><strong>${esc(fm(rep.totalCogs))}</strong></div>
          <div style="display:flex;justify-content:space-between"><span>ग्रॉस मुनाफा</span><strong style="color:#16834A">${esc(fm(rep.grossProfit))}</strong></div>
          <div style="display:flex;justify-content:space-between"><span>खर्च</span><strong style="color:#D92D20">${esc(fm(rep.totalExpenses))}</strong></div>
          <hr style="border:none;border-top:1px solid var(--line)"/><div style="display:flex;justify-content:space-between;font-size:15px"><strong>नेट मुनाफा</strong><strong style="color:#16834A">${esc(fm(rep.netProfit))}</strong></div>
          <div style="display:flex;justify-content:space-between"><span>GST एकत्रित</span><strong>${esc(fm(rep.totalGstCollected))}</strong></div>
          <div style="display:flex;justify-content:space-between"><span>स्टॉक वैल्यू (Sale)</span><strong>${esc(fm(rep.stockValuationSale))}</strong></div>
        </div>
        <div class="card" style="padding:14px;display:flex;gap:8px"><button class="btn-orange" style="background:#EA580C" data-act="backup">⬇️ Backup JSON</button><label class="btn-outline" style="flex:1;text-align:center;cursor:pointer">⬆️ Restore<input id="restoreInp" type="file" accept=".json" style="display:none"/></label></div>`;
    } else {
      const s = A.settings;
      body = `
        <div class="card" style="padding:14px;display:flex;flex-direction:column;gap:8px"><strong>📷 दुकान का QR स्कैनर फोटो</strong>${s.shopQrImage ? `<img src="${esc(s.shopQrImage)}" style="width:160px;height:160px;object-fit:contain;margin:0 auto"/>` : ""}<div style="display:flex;gap:8px"><label class="btn-green" style="flex:1;text-align:center;cursor:pointer">QR फोटो लगाएँ<input id="ownQrInp" type="file" accept="image/*" style="display:none"/></label>${s.shopQrImage ? `<button class="btn-outline" data-act="del-qr">हटाएँ</button>` : ""}</div></div>
        <div class="card" style="padding:14px;display:flex;flex-direction:column;gap:8px"><strong>🏪 दुकान व GST सेटिंग्स</strong><input id="stName" class="field" value="${esc(s.shopName)}" placeholder="नाम"/><input id="stAddr" class="field" value="${esc(s.shopAddress)}" placeholder="पता"/><input id="stWa" class="field" value="${esc(s.whatsappNumber)}" placeholder="WhatsApp 10 अंक"/><input id="stUpi" class="field" value="${esc(s.upiId)}" placeholder="UPI ID"/><input id="stGst" class="field" value="${esc(s.gstNumber || "")}" placeholder="GST Number"/><div style="display:flex;gap:8px"><input id="stDel" class="field" type="number" value="${s.deliveryCharge}"/><input id="stFree" class="field" type="number" value="${s.freeDeliveryAbove}"/><input id="stDays" class="field" value="${esc(s.deliveryTime)}"/></div><input id="stAnn" class="field" value="${esc(s.announcement || "")}" placeholder="बैनर घोषणा"/><button class="btn-orange" style="background:#EA580C" data-act="save-set">सेव करें ✓</button></div>
        <div class="card" style="padding:14px;display:flex;flex-direction:column;gap:8px"><strong>🔐 सुरक्षा बदलें</strong><input id="secUser" class="field" value="${esc(Sec.getUsername())}" placeholder="नया Username"/><input id="secPass" class="field" type="password" placeholder="नया Password (min 6)"/><input id="secPin" class="field" type="password" inputmode="numeric" placeholder="नया Quick PIN (4-8 digits)"/><button class="btn-primary" data-act="upd-sec">सुरक्षा अपडेट करें</button></div>
        <div class="card" style="padding:14px"><strong>🛡️ सिक्योरिटी ऑडिट लॉग (${A.auditLogs.length})</strong>${A.auditLogs.slice(0, 8).map(l => `<div style="font-size:12px;border-bottom:1px solid #f0f0f0;padding:4px 0"><strong>${esc(l.action)}</strong>: ${esc(l.detail)}</div>`).join("")}</div>
        <button class="btn-outline" style="color:#D92D20;background:#FDECEA" data-act="clr-all">सारा लोकल डेटा मिटाएँ</button>`;
    }

    return `
      <div class="own-shell">
        <div class="own-top"><button data-act="exit-own" style="color:#fff;font-size:20px">←</button><div style="flex:1"><strong>MINI BAZAAR</strong><div style="font-size:11px">Owner Control • ${esc(Sec.getUsername())}</div></div><button data-act="ologout" style="background:rgba(255,255,255,.2);color:#fff;padding:6px 10px;border-radius:10px;font-weight:800">🔒 Lock</button></div>
        <div class="own-tabs">${tabs.map(([id, l]) => `<button class="own-tab ${A.ownerTab === id ? "on" : ""}" data-act="otab" data-t="${id}">${l}</button>`).join("")}</div>
        <div style="padding:12px;display:flex;flex-direction:column;gap:12px">${body}</div>
      </div>`;
  };
})(window.MB);
