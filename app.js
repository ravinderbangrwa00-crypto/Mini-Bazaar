(function (w) {
  const MB = w.MB;
  const e = MB.escapeHtml;

  const State = {
    screen: 'HOME', lang: 'en', isLoading: true, isOffline: false, loadError: '',
    products: [], offers: [], coupons: [],
    settings: { shopName: 'Mini Bazaar', shopAddress: 'Jui Khurd, Bhiwani, Haryana', upiId: '', whatsappNumber: '', deliveryCharge: 0, freeDeliveryAbove: 0, deliveryTime: '2-3', announcement: '', saleName: '', saleEndsAt: '', gstNumber: '', shopQrImage: '' },
    liveProductsCache: [], liveOffersCache: [], liveSettingsCache: null,
    selectedCategory: '', searchQuery: '', photoFilterLabel: '', sortMode: 'best', sizeFilter: '', priceFilter: '',
    onlyAvailable: false, onlyWishlist: false, activeOfferFilterId: null, heroIdx: 0,
    deliverPin: '', deliverArea: '', recentViewedIds: [], cart: {}, wishlist: {},
    appliedCouponCode: null, useMiniCoins: false,
    detailProductId: null, detailPhotoIdx: 0, detailSize: '', detailQty: 1, detailPinInput: '', detailPinResult: '',
    profile: { name: '', phone: '', address: '', village: '', pincode: '', note: '', customerToken: '', customerPhone: '', tokenProof: false, miniCoins: 50 },
    paymentMode: 'UPI', orders: [], focusOrderCode: null, orderFilterPhone: '', activePayOrder: null, showPaymentIssueHelp: false,
    supportStarted: false, supportLocalOnly: true, supportToken: '', supportName: '', supportPhone: '', supportMessages: [], goluTyping: false,
    ownerAuth: false, ownerPinLoginMode: false, ownerAuthError: '', ownerTab: 'DASHBOARD', ownerSalesMode: 0,
    ownerEditingProduct: null, ownerPickedPhoto: null, ownerAiAnswer: '', ownerGrowthProductId: null,
    ownerActivePartyId: null, ownerPreviewShot: null, ownerPreviewBill: null,
    jarvisCoreState: 'IDLE', jarvisAmp: 0, jarvisMuted: false, jarvisPendingConfirm: null, jarvisHudTab: 'MEMORY', showJarvisHud: false,
    modal: null
  };

  let toastTimer = null, saleTickTimer = null, heroTimer = null, jarvisAnimFrame = null;
  function t(key, vars = {}) { return MB.t(State.lang, key, vars); }

  function showToast(msg, isError = false) {
    const root = document.getElementById('toast-root');
    if (!root) return;
    root.innerHTML = `<div class="toast-banner ${isError ? 'error' : ''}" onclick="this.remove()">${e(msg)}</div>`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { root.innerHTML = ''; }, 3200);
  }

  function mergeStoreData() {
    const ownerProds = MB.Storage.getOwnerProducts();
    const ownerIds = new Set(ownerProds.map((p) => p.id));
    State.products = [...ownerProds, ...State.liveProductsCache.filter((p) => !ownerIds.has(p.id))];
    const ownerOffers = MB.Storage.getOwnerOffers().filter((o) => o.active);
    State.offers = [...ownerOffers, ...State.liveOffersCache];
    State.coupons = MB.Storage.getCoupons();
    const ownerS = MB.Storage.getSettings('owner_settings');
    const base = State.liveSettingsCache || State.settings;
    State.settings = ownerS ? {
      ...base,
      shopName: ownerS.shopName || base.shopName, shopAddress: ownerS.shopAddress || base.shopAddress,
      upiId: ownerS.upiId || base.upiId, whatsappNumber: ownerS.whatsappNumber || base.whatsappNumber,
      deliveryCharge: Number(ownerS.deliveryCharge || 0), freeDeliveryAbove: Number(ownerS.freeDeliveryAbove || 0),
      deliveryTime: ownerS.deliveryTime || base.deliveryTime, announcement: ownerS.announcement || base.announcement,
      saleName: ownerS.saleName || base.saleName, saleEndsAt: ownerS.saleEndsAt || base.saleEndsAt,
      gstNumber: ownerS.gstNumber || '', shopQrImage: ownerS.shopQrImage || ''
    } : base;
    State.orders = MB.Storage.getAllOrders().filter((o) => ['placed', 'tracked', 'token', 'local'].includes(o.proof));
  }

  function getCartCalc() {
    return MB.CartCalculator.calculate(State.cart, State.products, State.offers, State.settings, State.coupons, State.appliedCouponCode, State.profile.miniCoins, State.useMiniCoins);
  }

  function buildNotifications() {
    const out = [];
    State.orders.slice(0, 10).forEach((o) => {
      const icon = o.status === 'delivered' ? '📦' : o.paymentStatus === 'paid' ? '✅' : '🛍️';
      const stKey = { confirmed: 'statusConfirmed', packed: 'statusPacked', shipped: 'statusShipped', delivered: 'statusDelivered', cancelled: 'statusCancelled' }[o.status] || 'statusNew';
      const body = o.paymentStatus === 'claimed' ? t('notifClaimed') : o.paymentStatus === 'paid' ? t('notifPaid') : MB.formatMoney(o.grandTotal);
      out.push({ id: `ord_${o.orderCode}`, icon, title: t('orderNotif', { code: o.orderCode, status: t(stKey) }), body, orderCode: o.orderCode, active: o.status !== 'delivered' && o.status !== 'cancelled' });
    });
    Object.entries(State.wishlist).forEach(([pidStr, savedPrice]) => {
      const pid = Number(pidStr), p = State.products.find((x) => x.id === pid);
      if (p && savedPrice > p.sellPrice) {
        out.push({ id: `drop_${pid}`, icon: '📉', title: t('dropNotif', { name: p.name }), body: t('dropBody', { now: MB.formatMoney(p.sellPrice), was: MB.formatMoney(savedPrice) }), productId: pid, priceDropKey: pid, active: true });
      }
    });
    return out;
  }

  function getOwnerReport() {
    const sales = MB.Storage.getSales(), expenses = MB.Storage.getExpenses(), purchases = MB.Storage.getPurchases(), parties = MB.Storage.getParties(), products = State.products;
    const todayPrefix = new Date().toISOString().slice(0, 10);
    const rev = sales.reduce((a, s) => a + s.total, 0), cogs = sales.reduce((a, s) => a + s.unitCost * s.qty, 0);
    const exp = expenses.reduce((a, x) => a + x.amount, 0), purch = purchases.reduce((a, p) => a + p.total, 0);
    const gst = sales.reduce((a, s) => a + (s.gstAmount || 0), 0), todayList = sales.filter((s) => (s.dateIso || '').startsWith(todayPrefix));
    return {
      totalRevenue: rev, totalCogs: cogs, grossProfit: rev - cogs, totalExpenses: exp, netProfit: rev - cogs - exp,
      totalPurchases: purch, totalGstCollected: gst, totalStockPieces: products.reduce((a, p) => a + p.qty, 0),
      stockValuationCost: products.reduce((a, p) => a + (p.costPrice || 0) * p.qty, 0), stockValuationSale: products.reduce((a, p) => a + p.sellPrice * p.qty, 0),
      udhaarToReceive: parties.filter((p) => p.balance > 0).reduce((a, p) => a + p.balance, 0), udhaarToPay: parties.filter((p) => p.balance < 0).reduce((a, p) => a + (-p.balance), 0),
      todaySales: todayList.reduce((a, s) => a + s.total, 0), todayProfit: todayList.reduce((a, s) => a + (s.total - s.unitCost * s.qty), 0),
      lowStockCount: products.filter((p) => p.qty <= 3).length
    };
  }

  async function loadLiveShop(silent = true) {
    if (!silent && State.products.length === 0) { State.isLoading = true; render(); }
    try {
      const snap = await MB.Supabase.fetchLiveShop();
      State.liveProductsCache = snap.products; State.liveOffersCache = snap.offers; State.liveSettingsCache = snap.settings;
      MB.Storage.saveCachedLiveProducts(snap.products); MB.Storage.saveCachedLiveOffers(snap.offers); MB.Storage.saveSettings('cached_live_settings', snap.settings);
      State.isLoading = false; State.isOffline = false; State.loadError = '';
      mergeStoreData();
      const activeTag = document.activeElement?.tagName;
      if (!silent || (activeTag !== 'INPUT' && activeTag !== 'TEXTAREA' && activeTag !== 'SELECT')) render();
    } catch {
      State.isLoading = false; State.isOffline = true; mergeStoreData();
      if (State.products.length === 0) State.loadError = t('loadFail');
      const activeTag = document.activeElement?.tagName;
      if (!silent || (activeTag !== 'INPUT' && activeTag !== 'TEXTAREA' && activeTag !== 'SELECT')) render();
    }
  }

  async function refreshOrdersLive() {
    const p = State.profile;
    try {
      if (p.tokenProof && p.customerToken && p.customerPhone && p.customerPhone.length === 10) {
        const rows = await MB.Supabase.fetchMyOrders(p.customerPhone, p.customerToken);
        rows.forEach((r) => MB.Storage.upsertOrder(r));
      }
      for (const o of State.orders.filter((x) => x.proof !== 'local').slice(0, 6)) {
        const srv = await MB.Supabase.trackOrder(o.orderCode, o.phone).catch(() => null);
        if (srv) {
          MB.Storage.upsertOrder({
            ...srv, proof: 'tracked',
            paymentScreenshot: srv.paymentScreenshot || o.paymentScreenshot,
            paymentPayerName: srv.paymentPayerName || o.paymentPayerName,
            paymentTimeIso: srv.paymentTimeIso || o.paymentTimeIso,
            paymentUtr: srv.paymentUtr || o.paymentUtr
          });
        }
      }
      mergeStoreData();
      if (State.screen === 'ORDERS' || State.screen === 'NOTIFICATIONS') render();
    } catch {}
  }

  function renderPhotoHtml(url, cat, cls = '', alt = '') {
    const safe = MB.sanitizeImageUrl(url);
    if (safe) return `<img src="${e(safe)}" alt="${e(alt)}" class="${cls}" loading="lazy" />`;
    return `<div class="prod-emoji-ph">${MB.catEmoji(cat)}</div>`;
  }

  function renderPriceBlock(p, big = false) {
    const disc = p.mrp > p.sellPrice && p.mrp > 0 ? Math.round((p.mrp - p.sellPrice) * 100 / p.mrp) : 0;
    return `<div class="price-row"><span class="price-sell ${big ? 'big' : ''}">${MB.formatMoney(p.sellPrice)}</span>${p.mrp > p.sellPrice ? `<span class="price-mrp">${MB.formatMoney(p.mrp)}</span><span class="price-off">${disc}% ${e(t('off'))}</span>` : ''}</div>`;
  }

  function renderProductCard(p) {
    const wishedPrice = State.wishlist[p.id], isWished = wishedPrice != null, drop = isWished && wishedPrice > p.sellPrice;
    const sizesTxt = p.sizes && p.sizes.length ? p.sizes.map((s) => s.size).join(', ') : t('freeSize');
    const delLine = (State.settings.deliveryCharge === 0 || (State.settings.freeDeliveryAbove > 0 && p.sellPrice >= State.settings.freeDeliveryAbove)) ? t('freeDelivery') : t('deliveryIn', { d: State.settings.deliveryTime });
    return `<div class="prod-card" data-open-prod="${p.id}">
      <div class="prod-img-wrap ${p.qty <= 0 ? 'gray' : ''}">
        ${renderPhotoHtml(p.photos?.[0], p.category, '', p.name)}
        ${p.qty <= 0 ? `<div class="oos-overlay">${e(t('outOfStock'))}</div>` : `${p.qty <= 5 ? `<div class="badge-left-stock">${e(t('onlyLeft', { n: p.qty }))}</div>` : ''}${p.trending ? `<div class="badge-trending">🔥 ${e(t('trendingShort'))}</div>` : ''}`}
        ${drop ? `<div class="badge-drop">📉 -${MB.formatMoney(wishedPrice - p.sellPrice)}</div>` : ''}
        <button class="wish-btn" data-wish="${p.id}" aria-label="Wishlist">${isWished ? '❤️' : '🤍'}</button>
      </div>
      <div class="prod-body">
        <div class="prod-title">${e(p.name)}</div>
        <div class="prod-meta">${e([MB.catName(State.lang, p.category), p.color, `${t('size')} ${sizesTxt}`].filter(Boolean).join(' • '))}</div>
        ${renderPriceBlock(p, false)}
        ${p.qty > 0 ? `<div class="prod-del">✓ ${e(t('inStock'))} • ${e(delLine)}</div>` : ''}
      </div>
    </div>`;
  }

  function renderMiniCard(p) {
    const sz = p.sizes && p.sizes.length ? p.sizes.map((s) => s.size).join(', ') : t('freeSize');
    return `<div class="mini-card" data-open-prod="${p.id}">
      <div class="mini-card-img">${renderPhotoHtml(p.photos?.[0], p.category, '', p.name)}${p.qty <= 0 ? `<div class="oos-overlay" style="font-size:10px;padding:3px;">${e(t('outOfStock'))}</div>` : ''}</div>
      <div style="padding:8px;">
        <div style="font-size:12.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${e(p.name)}</div>
        <div style="font-size:14px;font-weight:900;">${MB.formatMoney(p.sellPrice)}</div>
        <div style="font-size:11px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${e(t('size'))} ${e(sz)}</div>
      </div>
    </div>`;
  }

  function renderOrderTracker(status) {
    if (status === 'cancelled') return `<div><span class="pill pill-red">✕ ${e(t('statusCancelled'))}</span></div>`;
    const idx = { new: 0, confirmed: 1, packed: 2, shipped: 3, delivered: 4 }[status] ?? 0;
    const labels = [t('statusNew'), t('statusConfirmed'), t('statusPacked'), t('statusShipped'), t('statusDelivered')];
    return `<div class="order-tracker">${labels.map((l, i) => `<div class="ot-step ${i <= idx ? 'done' : ''}"><div class="ot-dot">${i < idx ? '✓' : i + 1}</div><div class="ot-lbl">${e(l)}</div></div>`).join('')}</div>`;
  }

  function renderPaymentPill(order) {
    if (order.paymentStatus === 'paid') return `<span class="pill pill-green">${e(t('payPaid'))}</span>`;
    if (order.paymentStatus === 'claimed') return `<span class="pill pill-orange">⏳ ${e(t('payClaimed'))}</span>`;
    if (order.paymentStatus === 'rejected') return `<span class="pill pill-red">${e(t('payRejected'))}</span>`;
    return `<span class="pill pill-orange">${e(t('payPending'))}</span>`;
  }

  function renderPriceSummaryRows(calc) {
    const net = calc.subtotal - calc.offerDiscount - calc.couponDiscount;
    const reached = calc.freeAbove > 0 && net >= calc.freeAbove;
    const prog = calc.freeAbove > 0 ? Math.min(100, Math.max(0, (net / calc.freeAbove) * 100)) : 100;
    return `
      <div class="row-between" style="font-size:14px;"><span>${e(t('priceItems', { n: calc.itemCount }))}</span><strong>${MB.formatMoney(calc.mrpTotal)}</strong></div>
      ${calc.mrpTotal > calc.subtotal ? `<div class="row-between" style="font-size:14px;color:var(--green);"><span>MRP Discount</span><strong>− ${MB.formatMoney(calc.mrpTotal - calc.subtotal)}</strong></div>` : ''}
      ${calc.offerDiscount > 0 ? `<div class="row-between" style="font-size:14px;color:var(--green);"><span>${e(t('discount'))}</span><strong>− ${MB.formatMoney(calc.offerDiscount)}</strong></div>` : ''}
      ${calc.couponDiscount > 0 ? `<div class="row-between" style="font-size:14px;color:var(--green);"><span>Coupon (${e(calc.appliedCoupon)})</span><strong>− ${MB.formatMoney(calc.couponDiscount)}</strong></div>` : ''}
      ${calc.coinsDiscount > 0 ? `<div class="row-between" style="font-size:14px;color:var(--green);"><span>Mini Coins (${calc.coinsUsed})</span><strong>− ${MB.formatMoney(calc.coinsDiscount)}</strong></div>` : ''}
      ${calc.freeItems.map((f) => `<div class="row-between" style="font-size:14px;color:var(--green);"><span>🎁 ${e(f.product.name)} × ${f.qty}</span><strong>${e(t('free'))}</strong></div>`).join('')}
      <div class="row-between" style="font-size:14px;"><span>${e(t('deliveryCharge'))}</span><strong style="color:${calc.deliveryCharge === 0 ? 'var(--green)' : 'inherit'}">${calc.deliveryCharge === 0 ? e(t('free')) : MB.formatMoney(calc.deliveryCharge)}</strong></div>
      ${calc.freeAbove > 0 ? `<div style="background:#e5e7eb;height:7px;border-radius:4px;overflow:hidden;margin:4px 0;"><div style="width:${prog}%;height:100%;background:var(--green);"></div></div><div style="font-size:12px;font-weight:700;color:${reached ? 'var(--green)' : 'var(--muted)'}">${reached ? e(t('freeDelUnlocked')) : e(t('addMoreFree', { n: MB.formatMoney(calc.freeAbove - net) }))}</div>` : ''}
      <hr style="border:none;border-top:1px solid var(--line);margin:6px 0;" />
      <div class="row-between" style="font-size:16.5px;font-weight:900;"><span>${e(t('totalAmount'))}</span><span>${MB.formatMoney(calc.total)}</span></div>
      ${calc.totalSavings > 0 ? `<div style="color:var(--green);font-weight:800;font-size:13.5px;">${e(t('saveLine', { n: MB.formatMoney(calc.totalSavings) }))}</div>` : ''}
      ${calc.coinsEarned > 0 ? `<div style="color:#92400e;font-size:12px;font-weight:700;">🪙 You will earn +${calc.coinsEarned} Mini Coins on this order</div>` : ''}`;
  }

  function renderHeader() {
    if (State.screen !== 'HOME' && State.screen !== 'CATEGORIES') return '';
    const langOpt = MB.SUPPORTED_LANGUAGES.find((l) => l.code === State.lang) || MB.SUPPORTED_LANGUAGES[0];
    const notifCount = buildNotifications().filter((n) => n.active).length;
    const cartCount = getCartCalc().itemCount;
    const pinLabel = State.deliverPin ? `${t('deliverTo')} ${State.deliverArea ? State.deliverArea + ' - ' : ''}${State.deliverPin}` : `${t('deliverTo')} ${State.settings.shopAddress}`;
    return `<header class="fk-header">
      <div class="fk-top-row">
        <div class="fk-logo" id="btn-owner-entry" title="Owner Panel">Mini <span>Bazaar</span></div>
        <div class="spacer"></div>
        <button class="lang-pill" id="btn-lang">${e(langOpt.label)}</button>
        <button class="icon-btn" id="btn-notifs" aria-label="Notifications">🔔${notifCount > 0 ? `<span class="badge-dot">${notifCount > 9 ? '9+' : notifCount}</span>` : ''}</button>
        <button class="icon-btn" id="btn-header-cart" aria-label="Cart">🛒${cartCount > 0 ? `<span class="badge-dot">${cartCount > 9 ? '9+' : cartCount}</span>` : ''}</button>
      </div>
      <div class="fk-search-box">
        <span>🔍</span>
        <input id="inp-search" type="search" value="${e(State.searchQuery)}" placeholder="${e(t('searchPh'))}" />
        ${State.searchQuery ? `<button class="fk-search-action" id="btn-clear-search">✕</button>` : ''}
        <button class="fk-search-action" id="btn-voice-search" title="Voice Search">🎤</button>
        <label class="fk-search-action" title="Photo Search" style="cursor:pointer">📷<input id="inp-photo-search" type="file" accept="image/*" hidden /></label>
      </div>
      ${State.screen === 'HOME' ? `<div class="fk-pin-bar" id="btn-pin-bar"><span>📍</span><span class="pin-text">${e(pinLabel)}</span><span class="pin-change">${e(t('change'))} ›</span></div>` : ''}
    </header>`;
  }

  function renderBottomBar() {
    if (!['HOME', 'CATEGORIES', 'SUPPORT', 'ORDERS'].includes(State.screen)) return '';
    const cartCount = getCartCalc().itemCount, activeOrders = State.orders.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled').length;
    const tabs = [['HOME','🏠',t('home'),0],['CATEGORIES','📂',t('categories'),0],['SUPPORT','🤖',t('support'),0],['ORDERS','📦',t('orders'),activeOrders],['CART','🛒',t('cart'),cartCount]];
    return `<nav class="bottom-nav">${tabs.map(([scr, ico, lbl, badge]) => `<button class="nav-item ${State.screen === scr ? 'active' : ''}" data-nav="${scr}"><span class="nav-icon">${ico}${badge > 0 ? `<span class="nav-badge">${badge > 9 ? '9+' : badge}</span>` : ''}</span><span>${e(lbl)}</span></button>`).join('')}</nav>`;
  }

  function getFilteredProducts() {
    const activeOffer = State.offers.find((o) => o.id === State.activeOfferFilterId);
    let list = State.products;
    if (activeOffer) {
      const ids = new Set(MB.CartCalculator.offerProducts(activeOffer, State.products).map((p) => p.id));
      list = list.filter((p) => ids.has(p.id));
    }
    if (State.selectedCategory) list = list.filter((p) => p.category === State.selectedCategory);
    if (State.searchQuery) { const q = State.searchQuery.toLowerCase(); list = list.filter((p) => `${p.name} ${p.category} ${p.color}`.toLowerCase().includes(q)); }
    if (State.sizeFilter) list = list.filter((p) => (p.sizes || []).some((s) => s.size.toLowerCase() === State.sizeFilter.toLowerCase() && s.qty > 0));
    if (State.priceFilter) {
      const [loS, hiS] = State.priceFilter.split('-'), lo = Number(loS) || 0, hi = hiS ? Number(hiS) : Infinity;
      list = list.filter((p) => p.sellPrice >= lo && p.sellPrice <= hi);
    }
    if (State.onlyAvailable) list = list.filter((p) => p.qty > 0);
    if (State.onlyWishlist) list = list.filter((p) => State.wishlist[p.id] != null);
    return [...list].sort((a, b) => {
      const aOos = a.qty <= 0 ? 1 : 0, bOos = b.qty <= 0 ? 1 : 0; if (aOos !== bOos) return aOos - bOos;
      if (State.sortMode === 'low') return a.sellPrice - b.sellPrice;
      if (State.sortMode === 'high') return b.sellPrice - a.sellPrice;
      if (State.sortMode === 'new') return (b.createdAt || '').localeCompare(a.createdAt || '');
      if (State.sortMode === 'discount') { const da = a.mrp > a.sellPrice ? (a.mrp - a.sellPrice) / a.mrp : 0, db = b.mrp > b.sellPrice ? (b.mrp - b.sellPrice) / b.mrp : 0; return db - da; }
      if (State.sortMode === 'trending') { const tc = (b.trending ? 1 : 0) - (a.trending ? 1 : 0); return tc !== 0 ? tc : (b.soldQty || 0) - (a.soldQty || 0); }
      const as = (a.trending ? 2 : 0) + (a.featured ? 1 : 0), bs = (b.trending ? 2 : 0) + (b.featured ? 1 : 0);
      if (as !== bs) return bs - as;
      if ((a.soldQty || 0) !== (b.soldQty || 0)) return (b.soldQty || 0) - (a.soldQty || 0);
      return b.id - a.id;
    });
  }

  function updateHeroDomOnly() {
    const box = document.querySelector('.hero-carousel');
    if (!box) return;
    const slides = [
      { title: t('welcomeBanner'), sub: State.settings.announcement || t('welcomeSub'), bg: `url("${MB.HERO_BANNER_SVG}")`, hero: true },
      ...State.offers.map((o) => ({ title: `🎁 ${o.title}`, sub: o.subtitle || t('offersP'), bg: 'linear-gradient(135deg,#e31e24,#f59e0b)', offerId: o.id })),
      ...(State.settings.freeDeliveryAbove > 0 ? [{ title: t('freeDelBanner', { n: MB.formatMoney(State.settings.freeDeliveryAbove) }), sub: t('payUpiLine'), bg: 'linear-gradient(135deg,#0f9d58,#2874f0)' }] : [])
    ];
    const slide = slides[State.heroIdx % slides.length] || slides[0];
    box.innerHTML = `<div class="hero-slide" style="background:${slide.bg};background-size:cover;" ${slide.offerId ? `data-offer-filter="${slide.offerId}"` : ''}>
      <div class="hero-overlay">
        ${slide.hero ? `<span class="pill" style="background:var(--yellow);color:var(--ink);margin-bottom:6px;">● LIVE STOCK</span>` : ''}
        <div style="font-size:18px;font-weight:900;">${e(slide.title)}</div>
        <div style="font-size:13px;opacity:0.94;margin-top:3px;">${e(slide.sub)}</div>
      </div>
    </div>
    ${slides.length > 1 ? `<div class="hero-dots">${slides.map((_, i) => `<span class="hero-dot ${(State.heroIdx % slides.length) === i ? 'active' : ''}"></span>`).join('')}</div>` : ''}`;
  }

  function renderHome() {
    if (State.isLoading && State.products.length === 0) return `<div style="padding:80px 20px;text-align:center;"><div style="font-size:36px;">🛍️</div><div style="font-weight:800;margin-top:8px;">${e(t('loading'))}</div></div>`;
    if (State.loadError && State.products.length === 0) return `<div style="padding:40px 20px;"><div class="card" style="text-align:center;padding:28px;"><div style="font-size:44px;">📡</div><div style="font-weight:800;margin:10px 0;">${e(State.loadError)}</div><button class="btn btn-blue" id="btn-retry-shop">${e(t('retry'))}</button></div></div>`;
    const categories = [...new Set(State.products.map((p) => p.category).filter(Boolean))];
    const allSizes = [...new Set(State.products.flatMap((p) => (p.sizes || []).map((s) => s.size)))];
    const filtered = getFilteredProducts(), calc = getCartCalc(), activeOffer = State.offers.find((o) => o.id === State.activeOfferFilterId);
    const slides = [
      { title: t('welcomeBanner'), sub: State.settings.announcement || t('welcomeSub'), bg: `url("${MB.HERO_BANNER_SVG}")`, hero: true },
      ...State.offers.map((o) => ({ title: `🎁 ${o.title}`, sub: o.subtitle || t('offersP'), bg: 'linear-gradient(135deg,#e31e24,#f59e0b)', offerId: o.id })),
      ...(State.settings.freeDeliveryAbove > 0 ? [{ title: t('freeDelBanner', { n: MB.formatMoney(State.settings.freeDeliveryAbove) }), sub: t('payUpiLine'), bg: 'linear-gradient(135deg,#0f9d58,#2874f0)' }] : [])
    ];
    const slide = slides[State.heroIdx % slides.length] || slides[0];
    const saleEndMs = State.settings.saleEndsAt ? new Date(State.settings.saleEndsAt).getTime() : 0;
    const recentProds = State.recentViewedIds.map((id) => State.products.find((p) => p.id === id)).filter(Boolean);
    const wishedCats = new Set([...Object.keys(State.wishlist).map((id) => State.products.find((p) => p.id === Number(id))?.category), ...State.recentViewedIds.map((id) => State.products.find((p) => p.id === id)?.category)].filter(Boolean));
    const forYou = State.products.filter((p) => p.qty > 0 && wishedCats.has(p.category) && State.wishlist[p.id] == null && !State.recentViewedIds.includes(p.id)).slice(0, 8);
    return `
      ${State.isOffline ? `<div class="offline-strip"><span>📶 Offline mode — saved live stock</span><span class="spacer"></span><button id="btn-retry-shop" style="color:var(--blue);font-weight:800;">Retry</button></div>` : ''}
      <div class="cat-strip">
        <button class="cat-chip ${!State.selectedCategory ? 'active' : ''}" data-cat=""><div class="cat-circle">✨</div><div class="cat-label">${e(t('all'))}</div></button>
        ${categories.map((c) => `<button class="cat-chip ${State.selectedCategory === c ? 'active' : ''}" data-cat="${e(c)}"><div class="cat-circle">${MB.catEmoji(c)}</div><div class="cat-label">${e(MB.catName(State.lang, c))}</div></button>`).join('')}
      </div>
      ${saleEndMs > Date.now() ? `<div class="sale-strip" id="sale-countdown-strip" data-end="${saleEndMs}"><span style="flex:1;font-weight:900;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">🔥 ${e(State.settings.saleName || t('saleSoon'))}</span><span class="sale-timer" id="sale-timer-txt">--:--:--</span></div>` : ''}
      <div class="hero-carousel">
        <div class="hero-slide" style="background:${slide.bg};background-size:cover;" ${slide.offerId ? `data-offer-filter="${slide.offerId}"` : ''}>
          <div class="hero-overlay">
            ${slide.hero ? `<span class="pill" style="background:var(--yellow);color:var(--ink);margin-bottom:6px;">● LIVE STOCK</span>` : ''}
            <div style="font-size:18px;font-weight:900;">${e(slide.title)}</div>
            <div style="font-size:13px;opacity:0.94;margin-top:3px;">${e(slide.sub)}</div>
          </div>
        </div>
        ${slides.length > 1 ? `<div class="hero-dots">${slides.map((_, i) => `<span class="hero-dot ${(State.heroIdx % slides.length) === i ? 'active' : ''}"></span>`).join('')}</div>` : ''}
      </div>
      <div class="status-pills-row">
        <div class="pill-live">● ${State.products.filter((p) => p.qty > 0).length} Designs Live</div>
        <div class="pill-coins">🪙 ${State.profile.miniCoins} Mini Coins</div>
      </div>
      ${calc.itemCount > 0 ? `<div class="cart-waiting-strip" data-nav="CART" style="cursor:pointer;"><span style="font-size:18px;">🛒</span><span style="flex:1;font-size:13px;font-weight:700;">${e(t('cartWaiting', { n: calc.itemCount, amt: MB.formatMoney(calc.total) }))}</span><span class="btn btn-orange" style="padding:6px 10px;font-size:12px;">${e(t('cart'))} →</span></div>` : ''}
      ${activeOffer ? `<div class="offline-strip" style="background:var(--green-soft);color:var(--green);margin:4px 10px;border-radius:10px;"><span style="flex:1;">🎁 ${e(t('showingOffer'))} ${e(activeOffer.title)}</span><button class="btn btn-green" style="padding:5px 10px;font-size:12px;" data-offer-filter="">✕ ${e(t('showAll'))}</button></div>` : ''}
      ${State.photoFilterLabel ? `<div class="offline-strip" style="background:var(--blue-soft);color:var(--blue);margin:4px 10px;border-radius:10px;"><span style="flex:1;">📷 ${e(t('photoSearch'))}: ${e(State.photoFilterLabel)}</span><button class="btn btn-blue" style="padding:5px 10px;font-size:12px;" id="btn-clear-photo">✕ ${e(t('showAll'))}</button></div>` : ''}
      <div class="row-between" style="padding:10px 12px 2px;"><strong style="font-size:18.5px;">🔥 ${e(t('deals'))}</strong><span style="font-size:13px;color:var(--muted);font-weight:700;">${e(t('designsCount', { n: filtered.length }))}</span></div>
      <div class="filter-chips">
        <select class="f-select" id="sel-sort">
          <option value="best" ${State.sortMode === 'best' ? 'selected' : ''}>${e(t('bestFirst'))}</option>
          <option value="low" ${State.sortMode === 'low' ? 'selected' : ''}>${e(t('priceLow'))}</option>
          <option value="high" ${State.sortMode === 'high' ? 'selected' : ''}>${e(t('priceHigh'))}</option>
          <option value="discount" ${State.sortMode === 'discount' ? 'selected' : ''}>${e(t('discountFirst'))}</option>
          <option value="new" ${State.sortMode === 'new' ? 'selected' : ''}>${e(t('newest'))}</option>
          <option value="trending" ${State.sortMode === 'trending' ? 'selected' : ''}>${e(t('trendingFirst'))}</option>
        </select>
        ${allSizes.length ? `<select class="f-select" id="sel-size-filter"><option value="">${e(t('allSizes'))}</option>${allSizes.map((s) => `<option value="${e(s)}" ${State.sizeFilter === s ? 'selected' : ''}>${e(t('size'))} ${e(s)}</option>`).join('')}</select>` : ''}
        <select class="f-select" id="sel-price-filter">
          <option value="">${e(t('allPrices'))}</option>
          <option value="0-499" ${State.priceFilter === '0-499' ? 'selected' : ''}>${e(t('under500'))}</option>
          <option value="500-799" ${State.priceFilter === '500-799' ? 'selected' : ''}>₹500 – ₹799</option>
          <option value="800-1199" ${State.priceFilter === '800-1199' ? 'selected' : ''}>₹800 – ₹1,199</option>
          <option value="1200-" ${State.priceFilter === '1200-' ? 'selected' : ''}>${e(t('above1200'))}</option>
        </select>
        <button class="f-chip ${State.onlyAvailable ? 'active' : ''}" id="btn-only-avail">${e(t('onlyAvail'))}</button>
        <button class="f-chip ${State.onlyWishlist ? 'active' : ''}" id="btn-only-wish">❤️ ${e(t('wishlist'))} (${Object.keys(State.wishlist).length})</button>
      </div>
      ${filtered.length === 0 ? `<div style="padding:12px;"><div class="card" style="text-align:center;padding:28px;"><div style="font-size:48px;">🛍️</div><div style="font-weight:800;font-size:17px;margin-top:8px;">${e(State.products.length === 0 ? t('emptyShop') : t('noResult'))}</div><div style="color:var(--muted);font-size:13.5px;margin-top:4px;">${e(State.products.length === 0 ? t('emptyShopP') : t('noResultP'))}</div></div></div>` : `<div class="prod-grid">${filtered.map(renderProductCard).join('')}</div>`}
      ${recentProds.length && !State.searchQuery && !State.selectedCategory ? `<div style="padding:16px 12px 4px;font-weight:900;font-size:17.5px;">👀 ${e(t('recentlyViewed'))}</div><div class="horiz-row">${recentProds.map(renderMiniCard).join('')}</div>` : ''}
      ${forYou.length && !State.searchQuery && !State.selectedCategory ? `<div style="padding:14px 12px 4px;font-weight:900;font-size:17.5px;">✨ ${e(t('forYou'))}</div><div class="horiz-row">${forYou.map(renderMiniCard).join('')}</div>` : ''}
      ${State.offers.length ? `<div style="padding:14px 12px 4px;font-weight:900;font-size:17.5px;">🎁 ${e(t('offers'))}</div><div class="horiz-row">${State.offers.map((o) => `<div class="offer-promo-card"><div style="color:var(--yellow);font-size:11.5px;font-weight:800;">${e(o.kind.toUpperCase())}</div><div style="font-size:19px;font-weight:900;">${e(o.title)}</div><div style="font-size:13px;opacity:0.9;">${e(o.subtitle)}</div><div class="row-gap" style="margin-top:8px;"><button class="btn" style="background:#fff;color:var(--blue);padding:7px 12px;font-size:12px;" data-offer-filter="${o.id}">${e(t('seeOfferProducts'))}</button>${o.kind === 'combo' ? `<button class="btn" style="background:rgba(0,0,0,0.3);color:#fff;padding:7px 12px;font-size:12px;" data-add-combo="${o.id}">${e(t('addCombo', { n: MB.formatMoney(o.value) }))}</button>` : ''}</div></div>`).join('')}</div>` : ''}
      <div class="trust-strip">
        <div><div style="font-size:21px;">💳</div><div style="font-weight:800;font-size:11.5px;">${e(t('upiPay'))}</div><div style="font-size:10px;color:var(--muted);">${e(t('upiPayShort'))}</div></div>
        <div data-nav="ORDERS" style="cursor:pointer;"><div style="font-size:21px;">🚚</div><div style="font-weight:800;font-size:11.5px;">${e(t('track'))}</div><div style="font-size:10px;color:var(--muted);">${e(t('trackShort'))}</div></div>
        <div data-nav="CATEGORIES" style="cursor:pointer;"><div style="font-size:21px;">🎁</div><div style="font-weight:800;font-size:11.5px;">${e(t('offers'))}</div><div style="font-size:10px;color:var(--muted);">${e(t('offersP'))}</div></div>
        <div data-nav="SUPPORT" style="cursor:pointer;"><div style="font-size:21px;">🤖</div><div style="font-weight:800;font-size:11.5px;">Golu</div><div style="font-size:10px;color:var(--muted);">24×7 Chat</div></div>
      </div>
      <footer class="dark-footer">
        <div style="font-size:24px;font-weight:900;font-style:italic;">Mini <span style="color:var(--yellow);">Bazaar</span></div>
        <div style="font-size:13.5px;opacity:0.88;">📍 ${e(State.settings.shopAddress)}</div>
        <div style="font-size:12.5px;opacity:0.74;">${e(t('payUpiLine'))}</div>
        <div class="row-gap"><button class="btn" style="flex:1;background:rgba(255,255,255,0.14);color:#fff;" data-nav="ORDERS">📦 ${e(t('myOrders'))}</button><button class="btn btn-blue" style="flex:1;" data-nav="SUPPORT">🤖 Golu</button></div>
        <div style="font-size:11.5px;opacity:0.5;text-align:center;">© ${e(State.settings.shopName)} • ${e(State.settings.shopAddress)}</div>
      </footer>`;
  }

  function renderCategories() {
    const counts = {};
    State.products.forEach((p) => { if (p.category) counts[p.category] = (counts[p.category] || 0) + 1; });
    const entries = [['', State.products.length], ...Object.entries(counts)];
    return `<div class="section-wrap">
      <div style="font-size:21px;font-weight:900;">${e(t('allCategories'))}</div>
      <div class="cat-grid-3">${entries.map(([cat, count]) => `<div class="card" data-cat-jump="${e(cat)}" style="text-align:center;cursor:pointer;padding:14px 6px;"><div style="width:54px;height:54px;border-radius:50%;margin:0 auto 6px;display:flex;align-items:center;justify-content:center;font-size:25px;background:${State.selectedCategory === cat ? 'var(--blue)' : '#e8f0fe'};">${cat === '' ? '✨' : MB.catEmoji(cat)}</div><div style="font-weight:800;font-size:12.5px;">${e(cat === '' ? t('all') : MB.catName(State.lang, cat))}</div><div style="font-size:11px;color:var(--muted);">${e(t('designsCount', { n: count }))}</div></div>`).join('')}</div>
      <div class="card row-between" data-nav="WISHLIST" style="cursor:pointer;"><span>❤️ <strong>${e(t('wishlist'))}</strong></span><span class="pill" style="background:var(--pink);color:#fff;">${Object.keys(State.wishlist).length} ›</span></div>
      ${State.offers.length ? `<div class="card row
