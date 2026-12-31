(function (w) {
  const MB = (w.MB = w.MB || {});

  function qtyForSize(product, size) {
    if (!product.sizes || product.sizes.length === 0 || product.sizesShared) return product.qty || 0;
    const hit = product.sizes.find((s) => s.size.toLowerCase() === (size || '').toLowerCase());
    return hit ? hit.qty : 0;
  }
  MB.qtyForSize = qtyForSize;

  // 1. Cart Calculator (mirrors CartCalculator.kt)
  MB.CartCalculator = {
    calculate(cart, products, offers, settings, coupons = [], couponCode = null, availableCoins = 0, useCoins = false) {
      const byId = new Map(products.map((p) => [p.id, p]));
      const resolved = Object.values(cart).map((ci) => {
        const p = byId.get(ci.productId);
        return p ? { item: ci, product: p } : null;
      }).filter(Boolean);

      const mrpTotal = resolved.reduce((acc, ri) => acc + Math.max(ri.product.mrp || 0, ri.product.sellPrice) * ri.item.qty, 0);
      const subtotal = resolved.reduce((acc, ri) => acc + ri.product.sellPrice * ri.item.qty, 0);
      let offerDiscount = 0;
      const labels = [];
      const freeItems = [];

      (offers || []).filter((o) => o.active).forEach((o) => {
        if (o.kind === 'b2g1') {
          const qualifies = (ri) => {
            if (o.buyProductIds && o.buyProductIds.length) return o.buyProductIds.includes(ri.product.id);
            if (o.buyCategory) return ri.product.category === o.buyCategory;
            return true;
          };
          const matching = resolved.filter(qualifies);
          const q = matching.reduce((s, r) => s + r.item.qty, 0);
          const sets = Math.floor(q / 2);
          if (sets > 0) {
            if (o.freeProductId != null && byId.has(o.freeProductId)) {
              const fp = byId.get(o.freeProductId);
              if (fp.qty > 0) {
                freeItems.push({ product: fp, qty: Math.min(sets, fp.qty), label: o.title });
                labels.push(o.title);
              }
            } else {
              const prices = [];
              matching.forEach((ri) => { for (let i = 0; i < ri.item.qty; i++) prices.push(ri.product.sellPrice); });
              prices.sort((a, b) => a - b);
              const d = prices.slice(0, sets).reduce((a, b) => a + b, 0);
              if (d > 0) { offerDiscount += d; labels.push(o.title); }
            }
          }
        } else if (o.kind === 'combo' && o.value > 0 && o.comboProductIds && o.comboProductIds.length >= 2) {
          let sets = null;
          let bundlePrice = 0;
          o.comboProductIds.forEach((pid) => {
            const p = byId.get(pid);
            if (p) bundlePrice += p.sellPrice;
            const q = resolved.filter((r) => r.product.id === pid).reduce((a, r) => a + r.item.qty, 0);
            sets = sets == null ? q : Math.min(sets, q);
          });
          if ((sets || 0) > 0 && bundlePrice > o.value) {
            offerDiscount += sets * (bundlePrice - o.value);
            labels.push(o.title);
          }
        } else if (o.kind === 'percent' && o.value > 0 && subtotal > 0) {
          const matchSub = o.buyCategory
            ? resolved.filter((r) => r.product.category === o.buyCategory).reduce((a, r) => a + r.product.sellPrice * r.item.qty, 0)
            : subtotal;
          const d = matchSub * (Math.min(o.value, 90) / 100);
          if (d > 0) { offerDiscount += d; labels.push(o.title); }
        } else if (o.kind === 'flat' && o.value > 0 && subtotal > o.value) {
          offerDiscount += o.value;
          labels.push(o.title);
        }
      });

      offerDiscount = Math.min(offerDiscount, subtotal);
      const afterOffers = Math.max(0, subtotal - offerDiscount);

      let couponDiscount = 0;
      let appliedCoupon = null;
      if (couponCode) {
        const c = (coupons || []).find((x) => x.active && x.code.toUpperCase() === couponCode.trim().toUpperCase());
        if (c && afterOffers >= (c.minOrder || 0)) {
          let rawD = c.kind === 'percent' ? afterOffers * (Math.min(c.value, 90) / 100) : c.value;
          if (c.kind === 'percent' && c.maxDiscount > 0) rawD = Math.min(rawD, c.maxDiscount);
          couponDiscount = Math.min(rawD, afterOffers);
          appliedCoupon = c.code;
        }
      }

      const afterCoupon = Math.max(0, afterOffers - couponDiscount);
      let coinsUsed = 0;
      let coinsDiscount = 0;
      if (useCoins && availableCoins > 0 && afterCoupon > 0) {
        coinsUsed = Math.min(availableCoins, Math.floor(afterCoupon * 0.15));
        coinsDiscount = coinsUsed;
      }

      const netBeforeDelivery = Math.max(0, afterCoupon - coinsDiscount);
      const freeAbove = settings.freeDeliveryAbove || 0;
      const deliveryCharge = (freeAbove > 0 && netBeforeDelivery >= freeAbove) ? 0 : (settings.deliveryCharge || 0);
      const total = resolved.length === 0 ? 0 : netBeforeDelivery + deliveryCharge;
      const coinsEarned = Math.floor(netBeforeDelivery / 50);
      const totalSavings = Math.max(0, mrpTotal - subtotal) + offerDiscount + couponDiscount + coinsDiscount;
      const itemCount = resolved.reduce((a, r) => a + r.item.qty, 0);

      return {
        items: resolved, mrpTotal, subtotal, offerDiscount, couponDiscount, coinsDiscount,
        coinsUsed, appliedCoupon, labels: [...new Set(labels)], freeItems, deliveryCharge,
        freeAbove, total, coinsEarned, totalSavings, itemCount
      };
    },
    offerProducts(offer, products) {
      return products.filter((p) => {
        if (offer.kind === 'combo') return (offer.comboProductIds || []).includes(p.id);
        if (p.id === offer.freeProductId) return true;
        if (offer.buyProductIds && offer.buyProductIds.length) return offer.buyProductIds.includes(p.id);
        if (offer.buyCategory) return p.category === offer.buyCategory;
        return true;
      });
    }
  };

  // 2. Golu Assistant (mirrors GoluAssistant.kt)
  const CAT_SYN = {
    "शर्ट":["shirt","शर्ट","sart"],"जींस":["jeans","jean","जींस","pent","pant"],"टी-शर्ट":["t-shirt","tshirt","t shirt","टी-शर्ट","टीशर्ट","tee"],
    "पोलो टी-शर्ट":["polo","पोलो"],"हुडी":["hoodie","हुडी","हूडी"],"स्वेटशर्ट":["sweatshirt","स्वेटशर्ट"],"जैकेट":["jacket","जैकेट"],
    "लोवर":["lower","लोवर","track pant","ट्रैक"],"शॉर्ट्स":["shorts","short","शॉर्ट्स","निक्कर"],"कार्गो":["cargo","कार्गो"],
    "ट्राउज़र":["trouser","ट्राउज़र","pant","पैंट"],"कुर्ता-पजामा":["kurta","कुर्ता"],"बच्चों के कपड़े":["kids","बच्चों","बच्चे"],
    "जूते":["shoes","shoe","जूते","जूता"],"चप्पल":["chappal","slipper","चप्पल"],"बेल्ट":["belt","बेल्ट"],
    "वॉलेट":["wallet","वॉलेट","बटुआ"],"कैप":["cap","कैप","टोपी"],"सनग्लासेस":["sunglasses","चश्मा","goggles"],
    "कीचेन":["keychain","कीचेन"],"डियो":["deo","perfume","डियो","परफ्यूम"],"बनियान/अंडरवियर":["vest","underwear","बनियान","अंडरवियर"],
    "मोज़े":["socks","मोज़े","मोजे"],"रूमाल":["handkerchief","रूमाल"]
  };
  const hasAnyWord = (q, arr) => arr.some((w) => q.includes(w));

  MB.GoluAssistant = {
    reply(text, hasPhoto, lang, products, offers, settings, ownOrders, customerName = '') {
      const raw = (text || '').trim();
      const q = raw.toLowerCase();
      const hiMode = lang === 'hi' || lang === 'hry';
      const first = (customerName || '').trim().split(/\s+/)[0];
      const greetName = first && first.length >= 2 ? ' ' + first : '';
      const esc = (m) => `${m} ${MB.t(lang, 'goluEscalate')}`;

      if (hasPhoto && !raw) return { text: esc(MB.t(lang, 'goluPhoto')), recommendedProductIds: [], shouldEscalateToOwner: true };

      if (hasAnyWord(q, ['return','exchange','refund','वापस','बदल','रिफंड','damaged','damage','ख़राब','खराब','wrong product','galat','गलत','phata','फटा','defect','complaint','शिकायत','fraud','cheat','dhokha','धोखा','paisa wapas','पैसा वापस','cancel','रद्द'])) {
        return { text: esc(MB.t(lang, 'goluComplaint')), recommendedProductIds: [], shouldEscalateToOwner: true };
      }

      const wMatch = q.match(/(\d{2,3})\s*(kg|kilo|किलो)/);
      const waistMatch = q.match(/(waist|कमर)\s*(\d{2})/);
      if (wMatch || waistMatch) {
        let rec = 'M / L';
        if (waistMatch) rec = `Jeans/Lower size: ${waistMatch[2]}`;
        else {
          const kg = parseInt(wMatch[1], 10) || 65;
          rec = kg < 55 ? 'S (36) — slim fit' : kg < 65 ? 'M (38) — regular fit' : kg < 75 ? 'L (40) — comfortable fit' : kg < 88 ? 'XL (42) — relaxed fit' : 'XXL (44)';
        }
        const msg = hiMode
          ? `भाई${greetName}, आपके नाप के हिसाब से ${rec} सबसे बढ़िया फिट रहेगा! 👕\nनीचे लाइव स्टॉक वाले डिज़ाइन देखें।`
          : `Hey${greetName}! Based on that measurement, ${rec} should fit you best! 👕\nHere are live in-stock picks.`;
        return { text: msg, recommendedProductIds: products.filter((p) => p.qty > 0).slice(0, 3).map((p) => p.id), shouldEscalateToOwner: false };
      }

      if (hasAnyWord(q, ['pair','match','combination','saath','साथ','कपड़े सेट','outfit'])) {
        const shirt = products.find((p) => p.qty > 0 && /शर्ट|shirt/i.test(p.category));
        const jeans = products.find((p) => p.qty > 0 && /जींस|jean/i.test(p.category));
        if (shirt && jeans) {
          const msg = hiMode
            ? `अरे वाह${greetName}! ${shirt.name} के साथ ${jeans.name} एकदम झक्कास लगेगी! 🔥 दोनों लाइव स्टॉक में हैं — टैप करके देख लो।`
            : `Great question${greetName}! ${shirt.name} paired with ${jeans.name} looks sharp! 🔥 Both are live in stock right now.`;
          return { text: msg, recommendedProductIds: [shirt.id, jeans.id], shouldEscalateToOwner: false };
        }
      }

      if (hasAnyWord(q, ['kaise ho','kya haal','कैसे हो','क्या हाल','how are you','theek ho'])) {
        return {
          text: hiMode
            ? `मैं एकदम बढ़िया हूँ भाई${greetName}! 😊 दुकान में नया स्टॉक लगा हुआ है। बताओ आज क्या ढूँढ रहे हो — शर्ट, जींस, टी-शर्ट या ऑर्डर स्टेटस?`
            : `Doing great${greetName}! 😊 Fresh stock is live right now. What are you looking for — shirts, jeans, T-shirts, or order status?`,
          recommendedProductIds: [], shouldEscalateToOwner: false
        };
      }
      if (hasAnyWord(q, ['thanks','thank you','shukriya','dhanyawad','धन्यवाद','शुक्रिया'])) {
        return {
          text: hiMode ? `कोई बात नहीं भाई${greetName}! 🙏 Mini Bazaar जुई खुर्द में हमेशा स्वागत है।` : `Anytime${greetName}! 🙏 Happy to help at Mini Bazaar Jui Khurd.`,
          recommendedProductIds: [], shouldEscalateToOwner: false
        };
      }

      if (hasAnyWord(q, ['new design','naye design','नए डिज़ाइन','नया डिज़ाइन','alert','khabar','notify','बताना'])) {
        const newest = [...products].filter((p) => p.qty > 0).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')).slice(0, 3);
        return { text: MB.t(lang, 'goluNotify'), recommendedProductIds: newest.map((p) => p.id), shouldEscalateToOwner: false };
      }

      const codeMatch = raw.toUpperCase().match(/MB-[A-Z0-9]+(?:-[A-Z0-9]+)?/);
      const code = codeMatch ? codeMatch[0] : '';
      const phoneMatch = raw.replace(/[^\d+]/g, '').match(/(?:\+?91)?([6-9]\d{9})/);
      const queryPhone = phoneMatch ? phoneMatch[1] : '';
      const wantOrder = hasAnyWord(q, ['order','ऑर्डर','tracking','status','kahan','कहाँ','कहां','kab aayega','कब आएगा','parcel','पार्सल','delivered']);
      const wantPay = hasAnyWord(q, ['payment','पेमेंट','pay','upi','screenshot','paid','cod','cash']);

      if (wantPay && !code && !queryPhone && hasAnyWord(q, ['cod','cash','how'])) {
        return { text: MB.t(lang, hasAnyWord(q, ['cod','cash']) ? 'goluPayCod' : 'goluPayHow'), recommendedProductIds: [], shouldEscalateToOwner: false };
      }

      if (queryPhone && !code) {
        const hits = ownOrders.filter((o) => MB.cleanPhone(o.phone) === queryPhone).slice(0, 3);
        if (hits.length) {
          const blocks = hits.map((o) => `🧾 ${o.orderCode} — ${o.status.toUpperCase()} | ${MB.formatMoney(o.grandTotal)} (${o.paymentStatus})`);
          return { text: (hiMode ? `📱 ${queryPhone} पर ${hits.length} ऑर्डर मिले:\n` : `📱 Found ${hits.length} order(s) for ${queryPhone}:\n`) + blocks.join('\n'), recommendedProductIds: [], shouldEscalateToOwner: false };
        }
        return { text: esc(hiMode ? `${queryPhone} पर कोई ऑर्डर नहीं मिला।` : `No order found for ${queryPhone}.`), recommendedProductIds: [], shouldEscalateToOwner: true };
      }

      if (wantOrder || (wantPay && code)) {
        const matched = code ? ownOrders.find((o) => o.orderCode.toUpperCase() === code) : ownOrders[0];
        if (matched) {
          const itemsTxt = (matched.items || []).map((it) => `${it.name}${it.size ? ` (${it.size})` : ''} × ${it.qty}`).join(', ');
          return {
            text: `🧾 ${MB.t(lang, 'orderNo')} ${matched.orderCode}: ${matched.status.toUpperCase()}.\n${itemsTxt}\n${MB.t(lang, 'totalAmount')}: ${MB.formatMoney(matched.grandTotal)} (${matched.paymentStatus}).`,
            recommendedProductIds: [], shouldEscalateToOwner: false
          };
        }
        if (code) return { text: esc(MB.t(lang, 'goluOrderNotFound', { code })), recommendedProductIds: [], shouldEscalateToOwner: true };
        return { text: MB.t(lang, 'goluAskCode'), recommendedProductIds: [], shouldEscalateToOwner: false };
      }

      if (hasAnyWord(q, ['delivery','डिलीवरी','shipping','ghar tak','घर तक','pincode','pin code'])) {
        const p1 = settings.deliveryCharge > 0
          ? MB.t(lang, 'goluDelCharge', { n: MB.formatMoney(settings.deliveryCharge) }) + (settings.freeDeliveryAbove > 0 ? ' ' + MB.t(lang, 'goluDelFreeAbove', { n: MB.formatMoney(settings.freeDeliveryAbove) }) : '')
          : MB.t(lang, 'goluDelFree');
        return { text: `${p1} ${MB.t(lang, 'goluDelTime', { d: settings.deliveryTime })}`, recommendedProductIds: [], shouldEscalateToOwner: false };
      }

      if (hasAnyWord(q, ['offer','ऑफ़र','discount','छूट','sale','सेल','combo','free'])) {
        const titles = (offers || []).filter((o) => o.active && o.title).map((o) => o.title);
        return { text: titles.length ? MB.t(lang, 'goluOfferRun', { list: titles.join(' • ') }) : MB.t(lang, 'goluOfferNone'), recommendedProductIds: [], shouldEscalateToOwner: false };
      }

      const wantPrice = hasAnyWord(q, ['price','rate','दाम','कीमत','kitne ka','कितने का','cost','kitna']);
      const wantSize = hasAnyWord(q, ['size','साइज़','साइज']);
      const wantStock = hasAnyWord(q, ['available','milega','मिलेगा','stock','hai kya','है क्या','in stock','स्टॉक']);
      const stop = new Set(['the','hai','kya','price','size','available','milega','kitne','kitna','का','की','है','क्या','में']);
      const tokens = q.split(/[^a-z0-9\u0900-\u097f-]+/i).filter((w) => w.length >= 3 && !stop.has(w));
      const scored = products.map((p) => {
        let s = 0;
        const nLow = p.name.toLowerCase();
        tokens.forEach((w) => { if (nLow.includes(w)) s += 3; if ((p.color || '').toLowerCase().includes(w)) s += 2; });
        (CAT_SYN[p.category] || []).forEach((syn) => { if (q.includes(syn)) s += 2; });
        if (p.category && q.includes(p.category.toLowerCase())) s += 2;
        return { p, s };
      }).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);

      if (scored.length && (wantPrice || wantSize || wantStock || scored[0].s >= 3)) {
        const top = scored.slice(0, 3).map((x) => x.p);
        const lines = top.map((p) => {
          const szStr = !p.sizes || !p.sizes.length ? MB.t(lang, 'goluNoSize') : `${MB.t(lang, 'goluSizes')}: ${p.sizes.map((s) => `${s.size} (${s.qty})`).join(', ')}`;
          const qtyStr = p.qty > 0 ? MB.t(lang, 'goluPieces', { n: p.qty }) : MB.t(lang, 'outOfStock');
          return `• ${p.name} — ${MB.formatMoney(p.sellPrice)}, ${szStr}, ${qtyStr}.`;
        });
        return { text: lines.join('\n') + '\n' + MB.t(lang, 'goluTap'), recommendedProductIds: top.map((p) => p.id), shouldEscalateToOwner: false };
      }

      if (wantPrice || wantSize || wantStock) {
        const avail = products.filter((p) => p.qty > 0).slice(0, 4);
        if (avail.length) {
          const lines = avail.map((p) => `• ${p.name} — ${MB.formatMoney(p.sellPrice)} (${p.qty} left)`);
          return { text: lines.join('\n') + '\n' + MB.t(lang, 'goluTap'), recommendedProductIds: avail.slice(0, 3).map((p) => p.id), shouldEscalateToOwner: false };
        }
      }

      if (hasAnyWord(q, ['hello','hi','hey','namaste','नमस्ते','नमस्कार','ram ram','राम राम'])) {
        return { text: MB.t(lang, 'goluHello'), recommendedProductIds: [], shouldEscalateToOwner: false };
      }
      if (hasAnyWord(q, ['address','पता','shop kahan','दुकान कहाँ','location','jui'])) {
        return { text: `${MB.t(lang, 'goluAddress')}\n📍 ${settings.shopAddress}`, recommendedProductIds: [], shouldEscalateToOwner: false };
      }
      if (hasAnyWord(q, ['coin','loyalty','points','कॉइन'])) {
        return {
          text: hiMode ? 'हर ₹50 की खरीदारी पर 1 Mini Coin (₹1) मिलता है! कार्ट में 15% तक बचा सकते हो। 🪙' : 'You earn 1 Mini Coin (₹1) per ₹50 spent! Redeem up to 15% inside Cart. 🪙',
          recommendedProductIds: [], shouldEscalateToOwner: false
        };
      }
      return { text: esc(MB.t(lang, 'goluUnknown')), recommendedProductIds: [], shouldEscalateToOwner: true };
    },

    ownerAnswer(query, products, totalRevenue, totalCogs, totalExpenses) {
      const q = (query || '').toLowerCase();
      const low = products.filter((p) => p.qty <= 3);
      const totalStock = products.reduce((a, p) => a + p.qty, 0);
      const netProfit = totalRevenue - totalCogs - totalExpenses;
      if (/स्टॉक|stock|कम|low/.test(q)) {
        return low.length ? `⚠️ कम स्टॉक (${low.length}): ` + low.map((p) => `${p.name} (${p.qty} पीस)`).join(', ') : '✅ अभी 3 या उससे कम स्टॉक वाला कोई प्रोडक्ट नहीं है।';
      }
      if (/बिक्री|sale|कमाई|revenue/.test(q)) return `💰 कुल दर्ज बिक्री: ${MB.formatMoney(totalRevenue)}`;
      if (/मुनाफा|profit|नेट/.test(q)) return `📈 अनुमानित नेट मुनाफा: ${MB.formatMoney(netProfit)} (ग्रॉस ${MB.formatMoney(totalRevenue - totalCogs)} − खर्च ${MB.formatMoney(totalExpenses)})`;
      if (/खर्च|expense/.test(q)) return `💸 कुल दर्ज खर्च: ${MB.formatMoney(totalExpenses)}`;
      if (/प्रोडक्ट|कपड़े|product/.test(q)) return `👕 कुल ${products.length} प्रोडक्ट और ${totalStock} पीस स्टॉक में हैं।`;
      if (/बेस्ट|best|top/.test(q)) {
        const top = [...products].sort((a, b) => (b.soldQty || 0) - (a.soldQty || 0)).slice(0, 3);
        return top.length ? '🔥 टॉप प्रोडक्ट: ' + top.map((p) => `${p.name} (${p.soldQty} बिके)`).join(', ') : 'अभी कोई प्रोडक्ट नहीं है।';
      }
      return 'मैं स्टॉक, कम स्टॉक अलर्ट, बिक्री, मुनाफा, खर्च, टॉप प्रोडक्ट और कुल माल की जानकारी दे सकता हूँ। पूछकर देखो!';
    }
  };

  // 3. WhatsApp + Image Compression + Pure-JS QR Matrix Generator (ISO/IEC 18004 V1-V9 Level L)
  MB.WhatsAppHelper = {
    buildOrderMessage(order, settings) {
      const lines = [
        `🛍️ *${settings.shopName} — New Order*`,
        `Order ID: *${order.orderCode}*`,
        `Name: ${order.name}`,
        `Mobile: ${order.phone}`,
        `Address: ${[order.address, order.village, order.pincode].filter(Boolean).join(', ')}`,
        order.note ? `Note: ${order.note}` : '',
        '', '*Items:*'
      ];
      (order.items || []).forEach((it, i) => {
        lines.push(`${i + 1}. ${it.name}${it.size ? ` (${it.size})` : ''} × ${it.qty} — ${it.price === 0 ? 'FREE' : MB.formatMoney(it.price * it.qty)}`);
      });
      lines.push('', `Subtotal: ${MB.formatMoney(order.subtotal)}`);
      if (order.discount > 0) lines.push(`Discount: −${MB.formatMoney(order.discount)}`);
      lines.push(`Delivery: ${order.deliveryCharge === 0 ? 'FREE' : MB.formatMoney(order.deliveryCharge)}`);
      lines.push(`*Total: ${MB.formatMoney(order.grandTotal)}*`);
      lines.push(`Payment: ${order.paymentMode} (${(order.paymentStatus || '').toUpperCase()})${order.paymentUtr ? ' | UTR: ' + order.paymentUtr : ''}`);
      return lines.filter((x, idx, arr) => x !== '' || arr[idx - 1] !== '').join('\n');
    },
    buildPaymentIssueMessage(order, settings) {
      const payer = order.paymentPayerName || order.name;
      const timeTxt = order.paymentTimeIso ? MB.formatDisplayDateTime(order.paymentTimeIso) : 'Not recorded';
      return [
        `⚠️ *${settings.shopName} — Payment Verification / Issue*`,
        `Order ID: *${order.orderCode}*`,
        `Customer: ${order.name} (${order.phone})`,
        `Paid by: ${payer}`,
        `Amount: *${MB.formatMoney(order.grandTotal)}*`,
        `Payment Time: ${timeTxt}`,
        order.paymentUtr ? `UTR / Ref No.: ${order.paymentUtr}` : '',
        `Status: ${(order.paymentStatus || '').toUpperCase()}`,
        '', 'मैंने नीचे पेमेंट का स्क्रीनशॉट अटैच किया है, कृपया जाँच कर दें।'
      ].filter((x, idx, arr) => x !== '' || arr[idx - 1] !== '').join('\n');
    },
    buildBillMessage(sale, settings) {
      return [
        `🧾 *${settings.shopName} — GST Bill*`,
        `Bill No: ${sale.billNo}`,
        sale.customerName ? `Customer: ${sale.customerName}` : '',
        `Item: ${sale.productName}${sale.size ? ` (${sale.size})` : ''} × ${sale.qty}`,
        `Rate: ${MB.formatMoney(sale.unitPrice)}`,
        sale.gstAmount > 0 ? `GST incl.: ${MB.formatMoney(sale.gstAmount)}` : '',
        `*Total: ${MB.formatMoney(sale.total)}*`,
        `Paid via: ${sale.paymentMode}`,
        `📍 ${settings.shopAddress}`
      ].filter(Boolean).join('\n');
    },
    openWhatsApp(phone, message) {
      const cleaned = MB.cleanPhone(phone);
      const enc = encodeURIComponent(message || '');
      const url = cleaned.length === 10 ? `https://wa.me/91${cleaned}?text=${enc}` : `https://wa.me/?text=${enc}`;
      w.open(url, '_blank', 'noopener');
    },
    buildUpiLink(upiId, shopName, amount, orderCode) {
      const amt = (amount % 1 === 0) ? String(amount) : amount.toFixed(2);
      return `upi://pay?pa=${encodeURIComponent(upiId.trim())}&pn=${encodeURIComponent(shopName)}&am=${encodeURIComponent(amt)}&cu=INR&tn=${encodeURIComponent(orderCode)}`;
    },
    compressImageFile(file, maxDim = 920, quality = 0.78, maxChars = 350000) {
      return new Promise((resolve) => {
        if (!file) return resolve(null);
        const reader = new FileReader();
        reader.onerror = () => resolve(null);
        reader.onload = () => {
          const img = new Image();
          img.onerror = () => resolve(null);
          img.onload = () => {
            let w0 = img.width, h0 = img.height;
            const scale = Math.min(1, maxDim / Math.max(w0, h0));
            let cw = Math.max(1, Math.round(w0 * scale));
            let ch = Math.max(1, Math.round(h0 * scale));
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            let q = quality;
            let dataUrl = '';
            for (let attempt = 0; attempt < 6; attempt++) {
              canvas.width = cw; canvas.height = ch;
              ctx.drawImage(img, 0, 0, cw, ch);
              dataUrl = canvas.toDataURL('image/jpeg', q);
              if (dataUrl.length <= maxChars) break;
              if (q > 0.45) q -= 0.14;
              else { cw = Math.max(300, Math.round(cw * 0.75)); ch = Math.max(300, Math.round(ch * 0.75)); }
            }
            resolve(dataUrl.length <= maxChars ? dataUrl : null);
          };
          img.src = reader.result;
        };
        reader.readAsDataURL(file);
      });
    }
  };

  // Pure-JS Offline QR Matrix Encoder (ISO 18004 Versions 1..9 Level L, Byte mode)
  MB.QRCodeGen = (function () {
    const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
    let v = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = v; EXP[i + 255] = v; LOG[v] = i;
      v <<= 1; if (v & 256) v ^= 0x11d;
    }
    const gfMul = (a, b) => (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]];
    function rsGenPoly(ecLen) {
      let p = [1];
      for (let i = 0; i < ecLen; i++) {
        const next = new Array(p.length + 1).fill(0);
        const factor = EXP[i];
        for (let j = 0; j < p.length; j++) {
          next[j] ^= p[j];
          next[j + 1] ^= gfMul(p[j], factor);
        }
        p = next;
      }
      return p;
    }
    function rsCompute(data, ecLen) {
      const gen = rsGenPoly(ecLen);
      const res = new Uint8Array(data.length + ecLen);
      res.set(data);
      for (let i = 0; i < data.length; i++) {
        const coef = res[i];
        if (coef !== 0) {
          for (let j = 0; j < gen.length; j++) res[i + j] ^= gfMul(gen[j], coef);
        }
      }
      return res.slice(data.length);
    }

    // [version, size, totalDataBytes, blocks, dataPerBlock, ecPerBlock, alignCoords, verBits]
    const SPECS = [
      [1, 21, 19, 1, 19, 7, [], 0],
      [2, 25, 34, 1, 34, 10, [6, 18], 0],
      [3, 29, 55, 1, 55, 15, [6, 22], 0],
      [4, 33, 80, 1, 80, 20, [6, 26], 0],
      [5, 37, 108, 1, 108, 26, [6, 30], 0],
      [6, 41, 136, 2, 68, 18, [6, 34], 0],
      [7, 45, 156, 2, 78, 20, [6, 22, 38], 0x07c94],
      [8, 49, 194, 2, 97, 24, [6, 24, 42], 0x085bc],
      [9, 53, 232, 2, 116, 30, [6, 26, 46], 0x09a99]
    ];

    function encode(text) {
      const bytes = new TextEncoder().encode(text);
      const spec = SPECS.find((s) => bytes.length + 2 <= s[2]);
      if (!spec) return null;
      const [, size, totalData, numBlocks, dataPerBlock, ecPerBlock, aligns, verBits] = spec;

      // Bit stream: mode 0100 + 8-bit len + bytes + terminator + padding
      const bits = [];
      const pushBits = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
      pushBits(0b0100, 4);
      pushBits(bytes.length, 8);
      bytes.forEach((b) => pushBits(b, 8));
      pushBits(0, Math.min(4, totalData * 8 - bits.length));
      while (bits.length % 8 !== 0) bits.push(0);
      let padIdx = 0;
      while (bits.length < totalData * 8) {
        pushBits(padIdx % 2 === 0 ? 0xec : 0x11, 8);
        padIdx++;
      }

      const dataBytes = new Uint8Array(totalData);
      for (let i = 0; i < totalData; i++) {
        let byteVal = 0;
        for (let b = 0; b < 8; b++) byteVal = (byteVal << 1) | bits[i * 8 + b];
        dataBytes[i] = byteVal;
      }

      // Split into RS blocks & interleave
      const dBlocks = [], eBlocks = [];
      for (let b = 0; b < numBlocks; b++) {
        const slice = dataBytes.slice(b * dataPerBlock, (b + 1) * dataPerBlock);
        dBlocks.push(slice);
        eBlocks.push(rsCompute(slice, ecPerBlock));
      }
      const codewords = [];
      for (let i = 0; i < dataPerBlock; i++) for (let b = 0; b < numBlocks; b++) codewords.push(dBlocks[b][i]);
      for (let i = 0; i < ecPerBlock; i++) for (let b = 0; b < numBlocks; b++) codewords.push(eBlocks[b][i]);

      // Matrix build
      const m = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
      const func = Array.from({ length: size }, () => new Uint8Array(size));
      const setF = (r, c, val) => { m[r][c] = val; func[r][c] = 1; };

      const drawFinder = (r0, c0) => {
        for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
          const rr = r0 + r, cc = c0 + c;
          if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
          const on = (r >= 0 && r <= 6 && c >= 0 && c <= 6) &&
            (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
          setF(rr, cc, on ? 1 : 0);
        }
      };
      drawFinder(0, 0); drawFinder(0, size - 7); drawFinder(size - 7, 0);

      for (let i = 0; i < aligns.length; i++) for (let j = 0; j < aligns.length; j++) {
        const r0 = aligns[i], c0 = aligns[j];
        if ((r0 < 9 && c0 < 9) || (r0 < 9 && c0 > size - 10) || (r0 > size - 10 && c0 < 9)) continue;
        for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) {
          setF(r0 + r, c0 + c, (Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0)) ? 1 : 0);
        }
      }
      for (let i = 8; i < size - 8; i++) {
        if (!func[6][i]) setF(6, i, i % 2 === 0 ? 1 : 0);
        if (!func[i][6]) setF(i, 6, i % 2 === 0 ? 1 : 0);
      }
      setF(size - 8, 8, 1);

      // Reserve format & version info
      for (let i = 0; i < 9; i++) {
        if (i !== 6) { func[8][i] = 1; func[i][8] = 1; }
      }
      for (let i = 0; i < 8; i++) { func[8][size - 1 - i] = 1; func[size - 1 - i][8] = 1; }
      if (verBits) {
        for (let i = 0; i < 18; i++) {
          const bit = (verBits >>> i) & 1;
          const r = Math.floor(i / 3), c = size - 11 + (i % 3);
          setF(r, c, bit); setF(c, r, bit);
        }
      }

      // Place data bits zig-zag
      let bitPos = 0;
      const totalBits = codewords.length * 8;
      let dir = -1;
      for (let col = size - 1; col > 0; col -= 2) {
        if (col === 6) col--;
        for (let i = 0; i < size; i++) {
          const r = dir === -1 ? size - 1 - i : i;
          for (let dx = 0; dx < 2; dx++) {
            const c = col - dx;
            if (!func[r][c]) {
              let bit = 0;
              if (bitPos < totalBits) bit = (codewords[bitPos >> 3] >>> (7 - (bitPos & 7))) & 1;
              bitPos++;
              m[r][c] = bit ^ (((r + c) % 2 === 0) ? 1 : 0); // Mask 0
            }
          }
        }
        dir = -dir;
      }

      // Write format bits for Level L (01) + Mask 0 (000) -> 0b01000 = 8 -> BCH + XOR 0x5412 = 0x77c4
      const fmt = 0x77c4;
      for (let i = 0; i < 15; i++) {
        const bit = (fmt >>> i) & 1;
        if (i < 6) m[i][8] = bit;
        else if (i < 8) m[i + 1][8] = bit;
        else m[8][14 - i] = bit;

        if (i < 8) m[8][size - 1 - i] = bit;
        else m[size - 15 + i][8] = bit;
      }
      return { size, matrix: m };
    }

    function drawToCanvas(canvas, text) {
      const qr = encode(text);
      if (!qr || !canvas) return false;
      const { size, matrix } = qr;
      const quiet = 2;
      const px = canvas.width;
      const cell = px / (size + quiet * 2);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, px, px);
      ctx.fillStyle = '#000000';
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (matrix[r][c] === 1) {
            ctx.fillRect(Math.floor((c + quiet) * cell), Math.floor((r + quiet) * cell), Math.ceil(cell), Math.ceil(cell));
          }
        }
      }
      return true;
    }

    return { encode, drawToCanvas };
  })();

  // 4. J.A.R.V.I.S. Offline Engine + Knowledge Brain + Learning + Decision + Web Voice
  const MALE_TOKENS = ['male','man','daniel','george','arthur','brian','oliver','rishi','prakash','hemant','madhur','prabhat','ryan','liam','noah','thomas','james','matthew','david','mark','alex'];
  const FEMALE_TOKENS = ['female','woman','girl','samantha','karen','moira','veena','lekha','tessa','serena','fiona','victoria','martha','susan','heera','kalpana','swara','neerja','priya','ananya','kavya','nisha','aditi','raveena'];

  MB.JarvisKnowledgeBrain = {
    answer(rawInput, boss) {
      const raw = (rawInput || '').trim();
      const q = raw.toLowerCase();
      if (!raw) return null;

      // Math / Discount / GST
      const numPct = q.match(/(\d+(?:\.\d+)?)\s*(?:ka|on|par|plus|add|minus|less|discount|off|aur|gst)?\s*(\d+(?:\.\d+)?)\s*(?:%|percent|pratishat)/i);
      if (numPct) {
        const base = parseFloat(numPct[1]), pct = parseFloat(numPct[2]), part = base * pct / 100;
        if (/gst|plus|add|jod|badha/.test(q)) return `Sir, ${MB.formatMoney(base)} mein ${pct} percent add karne par ${MB.formatMoney(part)} judta hai, aur total ${MB.formatMoney(base + part)} hota hai.`;
        if (/discount|off|minus|kam|ghata/.test(q)) return `Sir, ${MB.formatMoney(base)} par ${pct} percent discount ${MB.formatMoney(part)} hoga, aur final price ${MB.formatMoney(base - part)} bachega.`;
        return `Sir, ${MB.formatMoney(base)} ka ${pct} percent ${MB.formatMoney(part)} hota hai. Discount ke baad ${MB.formatMoney(base - part)} aur GST ke saath ${MB.formatMoney(base + part)} banega.`;
      }
      const pctOf = q.match(/(\d+(?:\.\d+)?)\s*(?:%|percent|pratishat)\s*(?:of|ka|discount|off|gst|on)?\s*(\d+(?:\.\d+)?)/i);
      if (pctOf) return `Sir, ${MB.formatMoney(parseFloat(pctOf[2]))} ka ${pctOf[1]} percent ${MB.formatMoney(parseFloat(pctOf[2]) * parseFloat(pctOf[1]) / 100)} hota hai.`;

      const arith = raw.match(/(\d+(?:\.\d+)?)\s*(\+|-|\*|x|\/|plus|minus|into|guna|multiply by|divided by|bhaag)\s*(\d+(?:\.\d+)?)/i);
      if (arith) {
        const a = parseFloat(arith[1]), op = arith[2].toLowerCase(), b = parseFloat(arith[3]);
        let r = null;
        if (op === '+' || op === 'plus') r = a + b;
        else if (op === '-' || op === 'minus') r = a - b;
        else if (['*','x','into','guna','multiply by'].includes(op)) r = a * b;
        else if (['/', 'divided by', 'bhaag'].includes(op)) {
          if (Math.abs(b) < 1e-9) return 'Sir, zero se divide nahi kar sakte.';
          r = a / b;
        }
        if (r != null) return `${boss}, iska jawab ${r % 1 === 0 ? r : r.toFixed(2)} hota hai.`;
      }

      if (/gussa|angry|naraz|complaint|jhagda|गुस्सा/.test(q)) return 'Sir, gussa customer ko shant karne ka golden rule hai: pehle bina toke unki poori baat suno, phir boliye main samajh raha hoon aur abhi solution nikalta hoon. Defect ya size issue ho toh turant exchange offer karo.';
      if (/return|exchange|refund|wapas|वापस/.test(q)) return 'Sir, clothing shop ke liye best rule hai 7 din ke andar size exchange with bill and tag intact, cash refund ke bajay store credit ya doosra piece.';
      if (/bargain|kam karo|mehenga|mehnga|मोलभाव/.test(q)) return 'Sir, rate kam karne ke bajay value bataiye aur boliye: ek piece par fix rate hai, par do piece lene par main aapko 100 rupaye combo discount de dunga.';
      if (/reel script|viral|instagram script/.test(q)) return 'Sir, viral clothing reel formula: pehle 3 second mein hook bolo — Jui Khurd mein ye premium shirt sirf 499 mein aur sirf 6 piece bache hain! Beech mein fitting dikhao, aur aakhiri mein Mini Bazaar app check karne bolo.';
      if (/thak gaya|tired|tension|stress|pareshan|sad|थक गया/.test(q)) return `Samajh sakta hoon ${boss}. Business mein thakaan normal hai. Abhi 5 minute aaram karo, ek gilaas paani piyo — main aapke saath hoon, ek-ek karke sab solve kar denge.`;
      if (/joke|hasao|mazak|जोक/.test(q)) return `Ek suno ${boss}: customer bola bhaiya ye shirt color chhodti hai kya? Dukandar bola bilkul nahi Sir, iski dosti aapke skin se zyada pakki hai, bas dhote waqt akele chhod dena!`;
      if (/haryana|bhiwani|jui khurd/.test(q)) return `Jui Khurd, Bhiwani zila, Haryana mein hai — aur yahin par aapka Mini Bazaar hai, ${boss}!`;
      return null;
    }
  };

  MB.JarvisMemoryStore = {
    loadProfile() {
      return Object.assign(
        { ownerName: '', preferredLanguage: 'auto', responseLength: 'short', confirmSensitiveActions: true, voiceStyle: 'calm_deep', wakeWordEnabled: true, preferredVoiceName: '' },
        MB.Storage.getJson('jarvis_profile_v2', {})
      );
    },
    saveProfile(p) { MB.Storage.putJson('jarvis_profile_v2', p); },
    loadMemories() {
      const now = Date.now();
      return MB.Storage.getJson('jarvis_memories_v2', []).filter((m) => m.pinned || !m.expiresAt || new Date(m.expiresAt).getTime() > now);
    },
    saveMemories(list) { MB.Storage.putJson('jarvis_memories_v2', list.slice(-250)); },
    upsertMemory(info, category, importance = 6, confidence = 0.9, source = 'voice', pinned = importance >= 8, ttlHours = null) {
      const clean = (info || '').trim();
      if (!clean) return this.loadMemories();
      const now = MB.nowIso();
      const expiresAt = ttlHours ? new Date(Date.now() + ttlHours * 3600000).toISOString().replace(/\.\d{3}Z$/, 'Z') : '';
      const list = this.loadMemories();
      const idx = list.findIndex((m) => m.category === category && m.info.toLowerCase() === clean.toLowerCase());
      if (idx >= 0) {
        list[idx] = { ...list[idx], updatedAt: now, importance: Math.max(list[idx].importance, importance), pinned: list[idx].pinned || pinned };
      } else {
        list.push({ id: Date.now() + Math.floor(Math.random() * 999), category, info: clean, createdAt: now, updatedAt: now, importance, confidence, source, expiresAt, pinned });
      }
      this.saveMemories(list);
      return list;
    },
    deleteMemory(id, allowPinned = false) {
      const list = this.loadMemories();
      const target = list.find((m) => m.id === id);
      if (!target || (target.pinned && !allowPinned)) return { deleted: false, list };
      const next = list.filter((m) => m.id !== id);
      this.saveMemories(next);
      return { deleted: true, list: next };
    },
    clearAllMemories(includePinned) {
      const next = includePinned ? [] : this.loadMemories().filter((m) => m.pinned);
      this.saveMemories(next);
      return next;
    },
    searchRelevant(query, limit = 5) {
      const tokens = new Set((query || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2));
      const all = this.loadMemories();
      if (!tokens.size) return [...all].sort((a, b) => b.importance - a.importance).slice(0, limit);
      return all.map((r) => {
        const l = r.info.toLowerCase();
        let hits = 0; tokens.forEach((t) => { if (l.includes(t)) hits++; });
        return { r, s: hits * 3 + (r.pinned ? 2 : 0) + Math.floor(r.importance / 4) };
      }).filter((x) => x.s > 2).sort((a, b) => b.s - a.s).slice(0, limit).map((x) => x.r);
    },
    loadReminders() { return MB.Storage.getJson('jarvis_reminders_v2', []); },
    saveReminders(list) { MB.Storage.putJson('jarvis_reminders_v2', list.slice(-80)); },
    loadBehaviors() { return MB.Storage.getJson('jarvis_behaviors_v2', []); },
    saveBehaviors(list) { MB.Storage.putJson('jarvis_behaviors_v2', list.slice(0, 60)); },
    observeBehavior(actionKey, label) {
      const hr = new Date().getHours();
      const list = this.loadBehaviors();
      const idx = list.findIndex((b) => b.actionKey === actionKey);
      if (idx >= 0) {
        const prev = list[idx];
        const h = { ...(prev.hourHistogram || {}) };
        h[hr] = (h[hr] || 0) + 1;
        list[idx] = { ...prev, label, count: prev.count + 1, hourHistogram: h, lastObservedIso: MB.nowIso() };
      } else {
        list.push({ actionKey, label, count: 1, hourHistogram: { [hr]: 1 }, lastObservedIso: MB.nowIso() });
      }
      list.sort((a, b) => b.count - a.count);
      this.saveBehaviors(list);
      return list;
    },
    predictNext(behaviors) {
      const hr = new Date().getHours();
      const best = (behaviors || []).filter((b) => b.count >= 2).map((b) => {
        const dom = Number(Object.entries(b.hourHistogram || {}).sort((a, c) => c[1] - a[1])[0]?.[0] ?? -1);
        return { b, dom };
      }).find(({ dom }) => dom >= 0 && (Math.abs(hr - dom) <= 2 || Math.abs(hr - dom) >= 22));
      if (!best) return null;
      const conf = Math.min(0.95, Math.max(0.15, best.b.count / 8));
      return {
        actionKey: best.b.actionKey, label: best.b.label, confidence: conf,
        suggestionText: `Sir, aap aksar is samay ${best.b.label} dekhte hain (observed ${best.b.count} baar, confidence ${Math.round(conf * 100)}%). Kya main khol dun?`
      };
    },
    loadConversation() { return MB.Storage.getJson('jarvis_conversation_v2', []); },
    appendTurn(speaker, text, intent) {
      const list = [...this.loadConversation(), { id: Date.now(), speaker, text: (text || '').slice(0, 400), intent, timestampIso: MB.nowIso() }].slice(-60);
      MB.Storage.putJson('jarvis_conversation_v2', list);
      return list;
    },
    loadLogs() { return MB.Storage.getJson('jarvis_logs_v2', []); },
    log(level, module, message) {
      const list = [...this.loadLogs(), { id: Date.now(), timestampIso: MB.nowIso(), level, module, message: (message || '').slice(0, 220) }].slice(-100);
      MB.Storage.putJson('jarvis_logs_v2', list);
    },
    exportSnapshotJson() {
      return JSON.stringify({
        version: 'jarvis-dhasu-1.0', exportedAt: MB.nowIso(),
        memories: this.loadMemories(), behaviors: this.loadBehaviors(), reminders: this.loadReminders()
      }, null, 2);
    }
  };

  MB.JarvisEngine = {
    sanitizeForSpeech(text) {
      return String(text || '')
        .replace(/[*_`~#•|→←↑↓✓✅❌⚠🔥🎉🛍📦💰🧾📈🤖💡⚡🎯📷🎙]/g, ' ')
        .replace(/[\uD83C-\uDBFF\uDC00-\uDFFF]+/g, ' ')
        .replace(/₹/g, ' rupaye ').replace(/&/g, ' aur ').replace(/\//g, ' ya ').replace(/\s+/g, ' ').trim();
    },
    buildGreeting(ownerName, health, pendingOrders, lowStockCount) {
      const boss = ownerName || 'Boss';
      const healthLine = !health ? 'Main bilkul ready hoon.'
        : health.isHealthy ? 'App bilkul healthy chal raha hai, koi bug nahi mila.'
        : `Ek chhota sa check mila hai, ${health.issues.filter((i) => i.severity !== 'ok').length} cheezon par dhyan dena chahiye.`;
      const statusLine = (pendingOrders > 0 ? ` ${pendingOrders} order check ke liye pending hain.` : '') +
        (lowStockCount > 0 ? ` ${lowStockCount} item ka stock kam hai.` : '');
      const text = `Hello ${boss}, main Jarvis hoon, aapka dost aur app doctor. ${healthLine}${statusLine} Boliye, aaj kya kaam karein?`;
      return { spoken: this.sanitizeForSpeech(text), caption: text };
    },
    decide(rawInput, ctx) {
      const raw = (rawInput || '').trim();
      const q = raw.toLowerCase();
      const profile = ctx.profile;
      const sir = profile.ownerName || 'Sir';
      const store = MB.JarvisMemoryStore;

      const classify = () => {
        if (/emergency|help me|bachao|hack|cyber|danger|आपातकाल/.test(q)) return 'EMERGENCY';
        if (/remind|reminder|yaad dila|schedule|रिमाइंडर/.test(q)) return 'REMINDER';
        if (/suggest|idea|sujhav|kya karu|advice|predict|सुझाव/.test(q)) return 'SUGGESTION';
        if (/kholo|open|fix|repair|scan|delete|clear|saaf|yaad rakh|remember|band karo|exit|खोलो|ठीक करो/.test(q)) return 'COMMAND';
        if (raw.includes('?') || /kitna|kaisa|kya|kaun|kab|kahan|how|what|when|where|who|status|report|बताओ/.test(q)) return 'QUESTION';
        return 'CONVERSATION';
      };
      const intent = classify();
      const out = (msg, extra = {}) => ({
        intent,
        spokenReply: this.sanitizeForSpeech(msg),
        displayCaption: msg,
        coreState: extra.coreState || 'SPEAKING',
        openTabName: extra.openTabName || null,
        closeJarvis: !!extra.closeJarvis,
        pendingConfirmation: extra.pendingConfirmation || null,
        repairSummary: extra.repairSummary || null
      });

      if (!raw) return out(`Good day, ${sir}. How may I assist you?`, { coreState: 'IDLE' });
      if (q === 'hey jarvis' || q === 'jarvis' || q === 'हे जार्विस') {
        const hr = new Date().getHours();
        const g = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
        return out(`${g}, ${sir}. Main online aur ready hoon.${ctx.prediction ? ' ' + ctx.prediction.suggestionText : ''}`);
      }
      if (intent === 'EMERGENCY') {
        store.upsertMemory(`Emergency alert: ${raw.slice(0, 80)}`, 'Short-Term', 9, 0.95, 'voice', true, 72);
        return out('Sir, aapka alert record kar liya hai. Security ke liye Owner Panel Lock button turant dabayein. Physical ya medical emergency mein turant 112 dial karein.', { coreState: 'REPAIRING' });
      }
      if (/weather|mausam|मौसम|news|samachar|gold rate|petrol price/.test(q)) {
        return out(`${sir}, live weather ya internet news ke liye internet zaroori hota hai. Main abhi fully offline mode mein hoon.`);
      }
      if (/short reply|chhota jawab|brief mode/.test(q)) {
        store.saveProfile({ ...profile, responseLength: 'short' });
        return out(`Noted, ${sir}. Ab se main concise aur seedhe jawab dunga.`);
      }
      if (/detail reply|detailed mode|detail mein/.test(q)) {
        store.saveProfile({ ...profile, responseLength: 'detailed' });
        return out(`Understood, ${sir}. Ab se main poori detail ke saath samjhaunga.`);
      }
      if (/memory saaf|clear memory|forget everything|sab bhul|मेमोरी साफ/.test(q)) {
        if (profile.confirmSensitiveActions) {
          return out(`${sir}, kya aap waqai apni important memories bhi delete karna chahte hain? Neeche Confirm button dabayein.`, {
            coreState: 'THINKING',
            pendingConfirmation: { actionKey: 'clear_all_memories', promptText: 'Delete all Jarvis memories?' }
          });
        }
        store.clearAllMemories(true);
        return out(`Ho gaya, ${sir}. Saari memories clear kar di gayi hain.`);
      }
      if (intent === 'REMINDER' && !/dikhao|list/.test(q)) {
        const title = raw.replace(/(hey jarvis|remind me to|remind me|reminder|yaad dilana|yaad dila)/gi, '').trim() || 'Shop follow-up';
        const rems = [...store.loadReminders(), { id: Date.now(), title, dueText: 'Today', done: false, createdAt: MB.nowIso() }];
        store.saveReminders(rems);
        return out(`Done, ${sir}. Maine reminder save kar liya hai: ${title}.`);
      }
      if (/reminders|reminder list|tasks/.test(q)) {
        const active = store.loadReminders().filter((r) => !r.done);
        return out(active.length ? `Aapke ${active.length} active reminders hain: ${active.slice(0, 3).map((r) => r.title).join('. ')}.` : `Abhi koi pending reminder nahi hai, ${sir}.`);
      }
      const nameMatch = raw.match(/(?:mera naam|my name is|call me)\s+([A-Za-z\u0900-\u097F]{2,20})/i);
      if (nameMatch) {
        const name = nameMatch[1].charAt(0).toUpperCase() + nameMatch[1].slice(1);
        store.saveProfile({ ...profile, ownerName: name });
        store.upsertMemory(`Owner ka naam ${name} hai`, 'Personal', 10, 0.99, 'voice', true);
        return out(`Bahut achha laga, ${name}. Maine aapka naam permanent memory mein save kar liya hai.`);
      }
      const remMatch = raw.match(/(?:yaad rakhna|yaad rakh|remember that|remember|note kar lo)\s+(.{3,200})/i);
      if (remMatch) {
        const fact = remMatch[1].trim();
        store.upsertMemory(fact, 'Long-Term', 8, 0.95, 'voice', true);
        return out(`Save kar liya, ${sir}. Yaad rakhunga: ${fact}.`);
      }
      if (/kya yaad hai|memory|yaad hai|what do you remember/.test(q)) {
        const mems = store.loadMemories();
        if (!mems.length) return out(`Abhi meri memory fresh hai, ${sir}.`);
        return out(`${sir}, mere paas ${mems.length} memories hain. Khaas ye hain: ${mems.slice(-3).map((m) => m.info).join('. ')}.`);
      }
      if (/band karo|close jarvis|exit|bye jarvis|बंद करो/.test(q)) return out(`Theek hai ${sir}, main background mein ready hoon.`, { closeJarvis: true });

      // App Doctor Repair & Scan
      if (/fix|repair|theek karo|thik karo|saaf karo|bug fix|clean cache|ठीक करो/.test(q)) {
        const sum = ctx.performRepair();
        store.upsertMemory(`App Doctor fixed ${sum.totalFixed} items`, 'Task History', 7, 0.95, 'system', false);
        return out(sum.totalFixed > 0
          ? `Maine poora app repair kar diya ${sir}. ${sum.productsRepaired} product aur ${sum.orphanedCartItemsRemoved} purane cart items clean kiye.`
          : `Maine sab check aur clean kar diya ${sir}. Koi bug nahi mila, app bilkul fit hai.`, { coreState: 'HEALTHY', repairSummary: sum });
      }
      if (/doctor|scan|health|bug|error|check app|diagnos|डॉक्टर|चेक/.test(q)) {
        const probs = ctx.health.issues.filter((i) => i.severity !== 'ok');
        return out(probs.length === 0
          ? `Full system scan complete ${sir}. Database ${ctx.health.dbIntegrity} hai, ${ctx.health.blobFileCount} cache keys ${ctx.health.blobSizeKb} KB le rahi hain. Zero errors!`
          : `Scan complete ${sir}. ${probs.length} cheezein notice hui hain: ${probs.map((x) => x.title).join('. ')}. Boliye fix karo, main theek kar dunga.`,
          { coreState: probs.length === 0 ? 'HEALTHY' : 'THINKING' });
      }

      // Voice Navigation
      if (/stock kholo|open stock|products kholo|inventory/.test(q)) return out(`Ji ${sir}, stock screen khol raha hoon.`, { openTabName: 'PRODUCTS', closeJarvis: true });
      if (/bill kholo|sale kholo|open bill/.test(q)) return out(`Bilkul ${sir}, billing screen khol raha hoon.`, { openTabName: 'SALES', closeJarvis: true });
      if (/khata kholo|udhaar kholo|open khata/.test(q)) return out(`Ji ${sir}, khata ledger khol raha hoon.`, { openTabName: 'KHATA', closeJarvis: true });
      if (/growth kholo|marketing kholo|reel kholo/.test(q)) return out(`Shabaash ${sir}, Growth Studio khol raha hoon.`, { openTabName: 'GROWTH', closeJarvis: true });
      if (/orders kholo|order kholo|open orders/.test(q)) return out(`Ji ${sir}, online orders inbox khol raha hoon.`, { openTabName: 'ORDERS', closeJarvis: true });
      if (/report kholo|reports kholo|hisab kholo/.test(q)) return out(`Haan ${sir}, business report khol raha hoon.`, { openTabName: 'REPORTS', closeJarvis: true });
      if (/setting kholo|settings kholo|qr kholo/.test(q)) return out(`Ji ${sir}, settings khol raha hoon.`, { openTabName: 'SETTINGS', closeJarvis: true });
      if (/offer kholo|offers kholo|coupon kholo/.test(q)) return out(`Bilkul ${sir}, offers aur coupon screen khol raha hoon.`, { openTabName: 'OFFERS', closeJarvis: true });

      // Shop Business Metrics
      const r = ctx.report;
      if (/aaj|today|bikri|sale|kamaai|profit|munafa|revenue|आज|बिक्री|मुनाफा/.test(q)) {
        return out(`${sir}, aaj ki bikri ${MB.formatMoney(r.todaySales)} aur aaj ka profit ${MB.formatMoney(r.todayProfit)} hai. Kul revenue ${MB.formatMoney(r.totalRevenue)}, kharch ${MB.formatMoney(r.totalExpenses)}, aur net profit ${MB.formatMoney(r.netProfit)} chal raha hai.`);
      }
      if (/kharch|expense|gst|खर्च/.test(q)) {
        return out(`${sir}, kul kharch ${MB.formatMoney(r.totalExpenses)}, GST collected ${MB.formatMoney(r.totalGstCollected)}, aur stock value ${MB.formatMoney(r.stockValuationCost)} (bikri ${MB.formatMoney(r.stockValuationSale)}) hai.`);
      }
      if (/stock|maal|kapde|स्टॉक/.test(q)) {
        const low = ctx.products.filter((p) => p.qty in {1:1,2:1,3:1} || (p.qty >= 1 && p.qty <= 3));
        return out(`${sir}, dukaan mein ${ctx.products.length} designs aur ${r.totalStockPieces} pieces live hain.${low.length ? ` ${low.length} item kam stock mein hain, jaise ${low[0].name}.` : ''}`);
      }
      if (/order|payment|verify|ऑर्डर/.test(q)) {
        const fresh = ctx.orders.filter((o) => o.status === 'new').length;
        const claimed = ctx.orders.filter((o) => o.paymentStatus === 'claimed').length;
        return out(`${sir}, total ${ctx.orders.length} order hain: ${fresh} naye aur ${claimed} payment verification ke liye waiting hain.`);
      }
      if (/khata|udhaar|udhar|baaki|खाता|उधार/.test(q)) {
        return out(`${sir}, market se ${MB.formatMoney(r.udhaarToReceive)} lena baaki hai aur suppliers ko ${MB.formatMoney(r.udhaarToPay)} dena hai.`);
      }
      if (/grow|growth|reel|marketing|idea/.test(q)) {
        return out(`${sir}, growth ke liye 3 steps: sabse achhe margin wale kapde ki 15 second ki reel daalo, slow items par combo lagao, aur Growth tab se WhatsApp broadcast bhejo.`);
      }
      if (/time|samay|date/.test(q)) {
        return out(`Abhi ${new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })} baj rahe hain ${sir}.`);
      }

      const brain = MB.JarvisKnowledgeBrain.answer(raw, sir);
      if (brain) return out(brain);

      return out(`Sir, main 100 percent offline mode mein hoon. Main aapki dukaan ka live hisab (${ctx.products.length} designs, aaj ki bikri ${MB.formatMoney(r.todaySales)}), GST/discount math, customer coaching, aur app doctor repair turant kar sakta hoon.`);
    }
  };

  // Web Speech API + Deep Male SpeechSynthesis
  MB.JarvisVoice = {
    isSpeaking: false,
    isListening: false,
    _rec: null,
    _audioCtx: null,
    _micStream: null,
    _ampCb: null,
    _voices: [],
    _activeVoiceLabel: '',

    refreshVoices() {
      if (!w.speechSynthesis) return [];
      const raw = w.speechSynthesis.getVoices() || [];
      const filtered = raw.filter((v) => /^(en|hi)/i.test(v.lang)).map((v) => {
        const n = (v.name || '').toLowerCase();
        const isMale = MALE_TOKENS.some((t) => n.includes(t));
        const isFemale = FEMALE_TOKENS.some((t) => n.includes(t));
        let score = (v.localService ? 40 : -10) + (isMale ? 220 : isFemale ? -220 : 10);
        if (/en-GB/i.test(v.lang)) score += 75;
        else if (/en-IN/i.test(v.lang)) score += 70;
        else if (/hi-IN/i.test(v.lang) && !isFemale) score += 65;
        return { voice: v, name: v.name, label: `${v.lang} • ${v.name.slice(0, 18)} (${isMale ? 'Male' : isFemale ? 'Low-Pitch' : 'Deep'})`, isMale, isFemale, score };
      }).sort((a, b) => b.score - a.score);
      this._voices = filtered;
      return filtered;
    },

    speak(text, profile, onStateChange, onDone) {
      const clean = MB.JarvisEngine.sanitizeForSpeech(text);
      if (!clean || !w.speechSynthesis) { if (onDone) onDone(); return; }
      try { w.speechSynthesis.cancel(); } catch {}
      const list = this._voices.length ? this._voices : this.refreshVoices();
      const chosen = (profile?.preferredVoiceName && list.find((v) => v.name === profile.preferredVoiceName)) || list[0];
      const u = new SpeechSynthesisUtterance(clean);
      if (chosen) {
        u.voice = chosen.voice;
        u.lang = chosen.voice.lang;
        this._activeVoiceLabel = chosen.label;
        u.pitch = chosen.isMale ? (profile?.voiceStyle === 'calm_deep' ? 0.84 : 0.92) : chosen.isFemale ? 0.65 : 0.78;
      } else {
        u.lang = profile?.preferredLanguage === 'hi' ? 'hi-IN' : 'en-GB';
        u.pitch = 0.82;
      }
      u.rate = profile?.voiceStyle === 'calm_deep' ? 0.96 : 1.04;
      u.onstart = () => { this.isSpeaking = true; if (onStateChange) onStateChange('SPEAKING'); };
      u.onend = () => { this.isSpeaking = false; if (onStateChange) onStateChange('IDLE'); if (onDone) onDone(); };
      u.onerror = () => { this.isSpeaking = false; if (onStateChange) onStateChange('IDLE'); if (onDone) onDone(); };
      w.speechSynthesis.speak(u);
    },

    stopSpeaking() {
      try { w.speechSynthesis && w.speechSynthesis.cancel(); } catch {}
      this.isSpeaking = false;
    },

    startListening(profile, onAmp, onResult, onError) {
      const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
      if (!SR) {
        onError('Sir, is browser mein live Speech Recognition supported nahi hai. Chrome/Android ya Safari use karein, ya HUD se command chalayein.');
        return;
      }
      this.stopSpeaking();
      this.stopListening();
      this._ampCb = onAmp;

      // Live mic amplitude via WebAudio for Holographic Core pulse
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        navigator.mediaDevices.getUserMedia({ audio: true }).then((stream) => {
          this._micStream = stream;
          const AC = w.AudioContext || w.webkitAudioContext;
          if (!AC) return;
          this._audioCtx = new AC();
          const analyser = this._audioCtx.createAnalyser();
          analyser.fftSize = 64;
          const src = this._audioCtx.createMediaStreamSource(stream);
          src.connect(analyser);
          const data = new Uint8Array(analyser.frequencyBinCount);
          const pump = () => {
            if (!this.isListening) return;
            analyser.getByteFrequencyData(data);
            const avg = data.reduce((a, b) => a + b, 0) / (data.length * 140);
            if (this._ampCb) this._ampCb(Math.min(1, avg));
            requestAnimationFrame(pump);
          };
          requestAnimationFrame(pump);
        }).catch(() => {});
      }

      const rec = new SR();
      rec.lang = profile?.preferredLanguage === 'en' ? 'en-IN' : 'hi-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onstart = () => { this.isListening = true; };
      rec.onresult = (e) => {
        const text = e.results?.[0]?.[0]?.transcript || '';
        this.stopListening();
        if (text.trim()) onResult(text.trim());
        else onError('Awaaz saaf nahi sunai di Sir, dobara boliye.');
      };
      rec.onerror = () => {
        this.stopListening();
        onError('Mic permission ya awaaz sunne mein dikkat aayi Sir. Dobara tap karein.');
      };
      rec.onend = () => {
        if (this.isListening) this.stopListening();
      };
      this._rec = rec;
      try { rec.start(); } catch { onError('Voice engine start nahi ho paya Sir.'); }
    },

    stopListening() {
      this.isListening = false;
      if (this._ampCb) this._ampCb(0);
      try { this._rec && this._rec.stop(); } catch {}
      this._rec = null;
      try { this._micStream && this._micStream.getTracks().forEach((t) => t.stop()); } catch {}
      this._micStream = null;
      try { this._audioCtx && this._audioCtx.close(); } catch {}
      this._audioCtx = null;
    }
  };
  if (w.speechSynthesis && typeof w.speechSynthesis.onvoiceschanged !== 'undefined') {
    w.speechSynthesis.onvoiceschanged = () => MB.JarvisVoice.refreshVoices();
  }
})(window);
