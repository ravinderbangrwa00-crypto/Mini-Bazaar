(function (MB) {
  "use strict";

  const J = {
    state: "IDLE", muted: false, listening: false, speaking: false,
    hudTab: "MEMORY", raf: null, rec: null,

    getProf: () => MB.Storage.get("jarvis_profile_v2", { ownerName: "", preferredLanguage: "auto", responseLength: "short", voiceStyle: "calm_deep", preferredVoiceName: "" }),
    saveProf: p => MB.Storage.set("jarvis_profile_v2", p),
    getMems: () => MB.Storage.get("jarvis_memories_v2", []),
    addMem(info, cat = "LONG_TERM", imp = 8) {
      const l = this.getMems();
      l.push({ id: Date.now() + Math.random(), category: cat, info: String(info).trim(), importance: imp, ts: new Date().toISOString() });
      MB.Storage.set("jarvis_memories_v2", l.slice(-150));
    },
    getBehaviors: () => MB.Storage.get("jarvis_behaviors_v2", []),
    observe(key, label) {
      const l = this.getBehaviors(), hr = new Date().getHours(), ix = l.findIndex(b => b.actionKey === key);
      if (ix >= 0) { l[ix].count++; l[ix].hours[hr] = (l[ix].hours[hr] || 0) + 1; }
      else l.push({ actionKey: key, label, count: 1, hours: { [hr]: 1 } });
      MB.Storage.set("jarvis_behaviors_v2", l.sort((a, b) => b.count - a.count).slice(0, 50));
    },
    predict() {
      const hr = new Date().getHours();
      const b = this.getBehaviors().find(x => x.count >= 2 && Object.keys(x.hours).some(h => Math.abs(hr - Number(h)) <= 2));
      return b ? `Sir, aap aksar is samay ${b.label} dekhte hain (observed ${b.count} baar). Kya main khol dun?` : null;
    },
    getRems: () => MB.Storage.get("jarvis_reminders_v2", []),
    addRem(title) { const l = this.getRems(); l.push({ id: Date.now(), title: String(title).trim(), done: false }); MB.Storage.set("jarvis_reminders_v2", l); },
    getLogs: () => MB.Storage.get("jarvis_logs_v2", []),
    log(lvl, mod, msg) { const l = this.getLogs(); l.push({ id: Date.now(), lvl, mod, msg }); MB.Storage.set("jarvis_logs_v2", l.slice(-60)); },

    scanDoctor() {
      const own = MB.Storage.get("owner_products", []), valid = new Set(MB.APP.products.map(p => p.id));
      const neg = own.filter(p => p.qty < 0).length;
      const orph = Object.values(MB.APP.cart).filter(c => !valid.has(c.productId) || c.qty <= 0).length;
      const issues = [];
      if (neg) issues.push({ sev: "critical", txt: `${neg} product mein negative stock hai` });
      if (orph) issues.push({ sev: "warn", txt: `${orph} purane cart item clean kiye ja sakte hain` });
      if (!MB.APP.settings.upiId && !MB.APP.settings.shopQrImage) issues.push({ sev: "warn", txt: "Shop QR ya UPI ID abhi set nahi hai" });
      if (!issues.length) issues.push({ sev: "ok", txt: "Database, stock aur cart bilkul healthy hain" });
      return { healthy: issues.every(i => i.sev === "ok"), issues };
    },

    repair() {
      let fixed = 0;
      const own = MB.Storage.get("owner_products", []).map(p => {
        if (p.qty < 0) fixed++;
        const sell = Math.max(0, Number(p.sellPrice || 0));
        return { ...p, qty: Math.max(0, Number(p.qty || 0)), sellPrice: sell, mrp: Math.max(sell, Number(p.mrp || 0)) };
      });
      MB.Storage.set("owner_products", own);
      const valid = new Set([...own, ...MB.APP.liveProducts].map(p => p.id)), nc = {};
      Object.keys(MB.APP.cart).forEach(k => { if (valid.has(MB.APP.cart[k].productId) && MB.APP.cart[k].qty > 0) nc[k] = MB.APP.cart[k]; else fixed++; });
      MB.APP.cart = nc; MB.Storage.set("cart", nc); MB.refreshMerged();
      this.log("FIX", "doctor", `Repaired ${fixed} items`);
      return fixed;
    },

    knowledgeBrain(raw, boss) {
      const q = raw.toLowerCase(), fm = MB.formatMoney;
      const pctM = q.match(/(\d+(?:\.\d+)?)\s*(?:ka|on|plus|minus|discount|off|gst)?\s*(\d+(?:\.\d+)?)\s*(?:%|percent)/);
      if (pctM) {
        const base = +pctM[1], pct = +pctM[2], part = base * pct / 100;
        if (/gst|plus|add/.test(q)) return `Sir, ${fm(base)} plus ${pct}% equals ${fm(base + part)}.`;
        if (/discount|off|minus/.test(q)) return `Sir, ${fm(base)} minus ${pct}% discount leaves ${fm(base - part)}.`;
        return `Sir, ${fm(base)} ka ${pct}% ${fm(part)} hota hai.`;
      }
      const math = raw.match(/(\d+(?:\.\d+)?)\s*(\+|-|\*|x|\/)\s*(\d+(?:\.\d+)?)/i);
      if (math) { const a = +math[1], b = +math[3], o = math[2].toLowerCase(), res = o === "+" ? a + b : o === "-" ? a - b : o === "/" ? (b ? a / b : 0) : a * b; return `${boss}, jawab ${Number.isInteger(res) ? res : res.toFixed(2)} hai.`; }
      if (/gussa|angry|naraz|complaint/.test(q)) return "Sir, gussa customer ko shant karne ka rule: pehle poori baat suno, phir size/defect issue ho toh turant exchange offer karo.";
      if (/reel script|viral/.test(q)) return "Sir, 15 second reel formula: pehle 3 second mein rate aur limited stock hook bolo, phir kapde ka close-up dikhao, aur aakhir mein Mini Bazaar app ka naam lo.";
      if (/thak gaya|tension|stress/.test(q)) return `Samajh sakta hoon ${boss}. 5 minute aaram se baitho aur paani piyo — main aapke saath hoon.`;
      return null;
    },

    ask(raw) {
      const q = String(raw || "").toLowerCase(), prof = this.getProf(), boss = prof.ownerName || "Sir";
      const r = MB.getReport(), fm = MB.formatMoney;
      if (/band karo|exit|close/.test(q)) return { reply: `Theek hai ${boss}, main background mein ready hoon.`, close: true };
      if (/weather|mausam|news/.test(q)) return { reply: `${boss}, live weather ya news ke liye internet zaroori hai. Main offline mode mein hoon.` };
      const nm = raw.match(/(?:mera naam|my name is|call me)\s+([a-zA-Z\u0900-\u097F]{2,20})/i);
      if (nm) { prof.ownerName = nm[1]; this.saveProf(prof); this.addMem(`Owner ka naam ${nm[1]} hai`, "PERSONAL", 10); return { reply: `Bahut achha laga ${nm[1]}. Maine aapka naam save kar liya hai.` }; }
      const rem = raw.match(/(?:remind me to|remind me|yaad dila)\s+(.{3,120})/i);
      if (rem) { this.addRem(rem[1]); return { reply: `Done ${boss}, reminder save ho gaya: ${rem[1]}.` }; }
      const mem = raw.match(/(?:yaad rakhna|yaad rakh|remember)\s+(.{3,160})/i);
      if (mem) { this.addMem(mem[1]); return { reply: `Save kar liya ${boss}: ${mem[1]}.` }; }
      if (/fix|repair|theek karo|bug fix/.test(q)) { const f = this.repair(); return { reply: f ? `Maine ${f} issues repair kar diye ${boss}.` : `Sab healthy hai ${boss}, zero bugs mile.`, state: "HEALTHY" }; }
      if (/doctor|scan|health/.test(q)) { const d = this.scanDoctor(); return { reply: d.healthy ? `Full scan complete ${boss}. Zero errors mile.` : `Scan mein mila: ${d.issues[0].txt}`, state: d.healthy ? "HEALTHY" : "THINKING" }; }
      if (/stock kholo/.test(q)) return { reply: `Ji ${boss}, stock khol raha hoon.`, tab: "PRODUCTS", close: true };
      if (/growth kholo/.test(q)) return { reply: `Ji ${boss}, Growth Studio khol raha hoon.`, tab: "GROWTH", close: true };
      if (/orders kholo/.test(q)) return { reply: `Ji ${boss}, orders khol raha hoon.`, tab: "ORDERS", close: true };
      if (/khata kholo/.test(q)) return { reply: `Ji ${boss}, khata khol raha hoon.`, tab: "KHATA", close: true };
      if (/aaj|bikri|sale|profit|munafa/.test(q)) return { reply: `${boss}, aaj ki bikri ${fm(r.todaySales)} aur net profit ${fm(r.netProfit)} hai.` };
      if (/stock|maal/.test(q)) return { reply: `${boss}, dukaan mein ${MB.APP.products.length} designs aur ${r.totalStockPieces} pieces live hain.` };
      if (/khata|udhaar/.test(q)) return { reply: `${boss}, market se ${fm(r.udhaarToReceive)} lena hai aur ${fm(r.udhaarToPay)} dena hai.` };
      const kb = this.knowledgeBrain(raw, boss); if (kb) return { reply: kb };
      return { reply: `Namaste ${boss}. Dukaan mein ${MB.APP.products.length} designs aur ${MB.APP.orders.length} orders hain. Boliye aaj kya check karein?` };
    },

    speak(txt, cb) {
      if (this.muted || !("speechSynthesis" in window)) { if (cb) cb(); return; }
      try {
        window.speechSynthesis.cancel();
        const clean = String(txt || "").replace(/[*_`~#•₹]/g, " ").replace(/[\uD83C-\uDBFF\uDC00-\uDFFF]+/g, " ");
        const u = new SpeechSynthesisUtterance(clean), prof = this.getProf(), vs = window.speechSynthesis.getVoices() || [];
        const v = vs.find(x => x.name === prof.preferredVoiceName) ||
          vs.find(x => /en-GB|en-IN/i.test(x.lang) && /male|daniel|rishi|prabhat|george/i.test(x.name)) ||
          vs.find(x => /en-GB|en-IN|hi-IN/i.test(x.lang));
        if (v) u.voice = v;
        u.pitch = 0.85; u.rate = prof.voiceStyle === "calm_deep" ? 0.96 : 1.04;
        this.speaking = true; this.state = "SPEAKING";
        u.onend = u.onerror = () => { this.speaking = false; this.state = "IDLE"; if (cb) cb(); };
        window.speechSynthesis.speak(u);
      } catch (_) { this.speaking = false; if (cb) cb(); }
    },

    listen() {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) {
        const cmd = window.prompt("Command for J.A.R.V.I.S. (e.g. aaj ki bikri / doctor scan / stock kholo):");
        if (cmd) { const r = this.ask(cmd); this.speak(r.reply, () => { if (r.tab) { MB.APP.ownerTab = r.tab; MB.APP.ownerJarvisOpen = false; MB.render(); } else if (r.close) { MB.APP.ownerJarvisOpen = false; MB.render(); } }); }
        return;
      }
      try {
        if (this.listening && this.rec) { this.rec.stop(); return; }
        const rec = new SR(); this.rec = rec; rec.lang = this.getProf().preferredLanguage === "en" ? "en-IN" : "hi-IN";
        this.listening = true; this.state = "LISTENING";
        rec.onresult = e => {
          this.listening = false; const sp = e.results?.[0]?.[0]?.transcript || "";
          if (!sp) return;
          const r = this.ask(sp);
          this.speak(r.reply, () => { if (r.tab) { MB.APP.ownerTab = r.tab; MB.APP.ownerJarvisOpen = false; MB.render(); } else if (r.close) { MB.APP.ownerJarvisOpen = false; MB.render(); } });
        };
        rec.onerror = rec.onend = () => { this.listening = false; this.state = "IDLE"; };
        rec.start();
      } catch (_) { this.listening = false; }
    },

    drawLoop() {
      const c = document.getElementById("jarvisCanvas"); if (!c) { this.raf = null; return; }
      const ctx = c.getContext("2d"), t0 = performance.now();
      const step = now => {
        if (!document.getElementById("jarvisCanvas")) { this.raf = null; return; }
        const ts = (now - t0) / 1000, cx = c.width / 2, cy = c.height / 2, r = Math.min(c.width, c.height) * 0.44;
        const col = this.state === "HEALTHY" ? "#10B981" : this.state === "THINKING" ? "#F59E0B" : this.state === "SPEAKING" ? "#38BDF8" : "#22D3EE";
        const amp = this.speaking ? 0.5 + Math.sin(ts * 9) * 0.2 : this.listening ? 0.42 : 0.08;
        ctx.clearRect(0, 0, c.width, c.height);
        const g = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r * 1.12);
        g.addColorStop(0, col + "55"); g.addColorStop(1, "transparent"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r * 1.12, 0, Math.PI * 2); ctx.fill();
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(ts * 0.25);
        for (let i = 0; i < 60; i++) {
          const a = (i / 60) * Math.PI * 2, m = i % 5 === 0, r1 = m ? r * 0.86 : r * 0.91, r2 = r * 0.97;
          ctx.strokeStyle = col + (m ? "CC" : "44"); ctx.lineWidth = m ? 2.4 : 1.2;
          ctx.beginPath(); ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2); ctx.stroke();
        }
        ctx.restore();
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(-ts * 0.65); ctx.strokeStyle = col; ctx.lineWidth = 5; ctx.lineCap = "round";
        [[0, 1.1], [1.6, 2.3], [2.8, 4.1], [4.6, 5.7]].forEach(([s, e]) => { ctx.beginPath(); ctx.arc(0, 0, r * 0.74, s, e); ctx.stroke(); });
        ctx.restore();
        for (let i = 0; i < 48; i++) {
          const a = (i / 48) * Math.PI * 2, h = 0.5 + 0.5 * Math.sin(a * 4 + ts * 4.5), r1 = r * 0.36, r2 = r * (0.43 + amp * 0.14 * h);
          ctx.strokeStyle = col + "AA"; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); ctx.stroke();
        }
        const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, r * (0.28 + amp * 0.05));
        cg.addColorStop(0, "#FFF"); cg.addColorStop(0.55, col + "DD"); cg.addColorStop(1, "transparent");
        ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(cx, cy, r * (0.28 + amp * 0.05), 0, Math.PI * 2); ctx.fill();
        this.raf = requestAnimationFrame(step);
      };
      if (!this.raf) this.raf = requestAnimationFrame(step);
    }
  };

  MB.Jarvis = J;

  MB.renderJarvis = function () {
    const esc = MB.esc, m = J.getMems(), r = J.getRems(), beh = J.getBehaviors(), logs = J.getLogs(), doc = J.scanDoctor(), prof = J.getProf();
    const voices = (window.speechSynthesis?.getVoices() || []).filter(v => /^(en|hi)/i.test(v.lang)).slice(0, 8);
    return `
      <div class="jarvis-screen">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <button data-act="j-exit" style="color:#22D3EE;font-size:20px">←</button>
          <span style="color:#22D3EE;font-size:11px;font-weight:800;letter-spacing:2px">J.A.R.V.I.S. • OFFLINE</span>
          <div><button data-act="j-hud" style="color:#22D3EE;font-size:18px;margin-right:8px">⚙️</button><button data-act="j-mute" style="color:#22D3EE;font-size:18px">${J.muted ? "🔇" : "🔊"}</button></div>
        </div>
        <div style="text-align:center;margin:auto 0">
          <canvas id="jarvisCanvas" width="290" height="290" data-act="j-orb" style="cursor:pointer;border-radius:50%"></canvas>
          <div id="jarvisStateTxt" style="color:#22D3EE;font-size:12px;font-weight:800;letter-spacing:3px;margin-top:14px">J.A.R.V.I.S. • TAP CORE</div>
        </div>
        <div style="text-align:center;font-size:11px;color:rgba(255,255,255,0.5)">Voice-only Core • Tap orb to speak • Tap ⚙️ for Console</div>
      </div>
      ${MB.APP.ownerJarvisHud ? `
        <div class="jarvis-hud"><div class="jarvis-hud-panel">
          <div style="display:flex;justify-content:space-between;align-items:center"><strong style="color:#22D3EE">J.A.R.V.I.S. • DHASU CONSOLE</strong><button data-act="j-hud-close" style="color:#22D3EE;font-size:20px">✕</button></div>
          <div class="filter-row" style="padding:8px 0">${["MEMORY", "HABITS", "TASKS", "DOCTOR", "CONFIG"].map(tb => `<button class="fchip ${J.hudTab === tb ? "on" : ""}" data-act="j-htab" data-t="${tb}">${tb}</button>`).join("")}</div>
          <div style="flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:8px">
            ${J.hudTab === "MEMORY" ? `<div style="display:flex;gap:6px"><input id="jMemInp" class="field" placeholder="Add memory…"/><button class="btn-primary" style="width:auto" data-act="j-add-mem">Save</button><button class="btn-outline" style="width:auto" data-act="j-bkp-mem">Backup</button></div>${m.slice().reverse().map(x => `<div style="background:#0C1E33;padding:10px;border-radius:10px;display:flex;justify-content:space-between"><span>${esc(x.info)}</span><button data-act="j-del-mem" data-id="${x.id}" style="color:#F87171">🗑️</button></div>`).join("")}`
            : J.hudTab === "HABITS" ? `${J.predict() ? `<div style="background:#0A2A3B;padding:10px;border-radius:10px;border:1px solid #22D3EE">${esc(J.predict())}</div>` : ""}${beh.map(b => `<div style="background:#0C1E33;padding:10px;border-radius:10px;display:flex;justify-content:space-between"><strong>${esc(b.label)}</strong><span style="color:#22D3EE">${b.count}x</span></div>`).join("") || `<div style="color:rgba(255,255,255,.6)">Use Owner tabs to record real habits.</div>`}`
            : J.hudTab === "TASKS" ? `<div style="display:flex;gap:6px"><input id="jRemInp" class="field" placeholder="Add reminder…"/><button class="btn-primary" style="width:auto" data-act="j-add-rem">Add</button></div>${r.map(x => `<div style="background:#0C1E33;padding:10px;border-radius:10px;display:flex;justify-content:space-between"><span data-act="j-tog-rem" data-id="${x.id}" style="cursor:pointer">${x.done ? "✅" : "⬜"} ${esc(x.title)}</span><button data-act="j-del-rem" data-id="${x.id}" style="color:#F87171">🗑️</button></div>`).join("")}`
            : J.hudTab === "DOCTOR" ? `<div style="display:flex;gap:8px"><button class="btn-primary" style="flex:1" data-act="j-scan">Full Scan</button><button class="btn-green" style="flex:1" data-act="j-fix">Auto-Fix</button></div>${doc.issues.map(i => `<div style="background:#0C1E33;padding:10px;border-radius:10px">• ${esc(i.txt)}</div>`).join("")}${logs.slice().reverse().slice(0, 10).map(l => `<div style="font-size:11px;color:#9CA3AF">[${esc(l.lvl)}] ${esc(l.msg)}</div>`).join("")}`
            : `<input id="jOwnName" class="field" placeholder="Owner Name" value="${esc(prof.ownerName)}"/><select id="jVoiceSel" class="field"><option value="">Auto Male Voice</option>${voices.map(v => `<option value="${esc(v.name)}" ${prof.preferredVoiceName === v.name ? "selected" : ""}>${esc(v.name)} (${esc(v.lang)})</option>`).join("")}</select><div style="display:flex;gap:8px"><button class="btn-primary" data-act="j-save-cfg">Save</button><button class="btn-outline" data-act="j-test-v">Test Voice</button></div>`}
          </div>
        </div></div>` : ""}`;
  };
})(window.MB);
