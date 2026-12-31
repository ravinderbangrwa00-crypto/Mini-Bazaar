function (w) {
  const MB = w.MB;
  const e = MB.escapeHtml;

  const State = {
    screen: 'HOME', // HOME, CATEGORIES, DETAIL, CART, CHECKOUT, PAY, ORDERS, WISHLIST, NOTIFICATIONS, SUPPORT, OWNER
    lang: 'en',
    isLoading: true,
    isOffline: false,
    loadError: '',
    products: [],
    offers: [],
    coupons: [],
    settings: {
      shopName: 'Mini Bazaar',
      shopAddress: 'Jui Khurd, Bhiwani, Haryana',
      upiId: '',
      whatsappNumber: '',
      deliveryCharge: 0,
      freeDeliveryAbove: 0,
      deliveryTime: '2-3',
      announcement: '',
      saleName: '',
      saleEndsAt: '',
      gstNumber: '',
      shopQrImage: ''
    },
    liveProductsCache: [],
    liveOffersCache: [],
    liveSettingsCache: null,

    selectedCategory: '',
    searchQuery: '',
    photoFilterLabel: '',
    sortMode: 'best',
    sizeFilter: '',
    priceFilter: '',
    onlyAvailable: false,
    onlyWishlist: false,
    activeOfferFilterId: null,
    heroIdx: 0,

    deliverPin: '',
    deliverArea: '',
    recentViewedIds: [],
    cart: {},
    wishlist: {},
    appliedCouponCode: null,
    useMiniCoins: false,

    detailProductId: null,
    detailPhotoIdx: 0,
    detailSize: '',
    detailQty: 1,
    detailPinInput: '',
    detailPinResult: '',

    profile: {
      name: '', phone: '', address: '', village: '', pincode: '', note: '',
      customerToken: '', customerPhone: '', tokenProof: false, miniCoins: 50
    },
    paymentMode: 'UPI',
    orders: [],
    focusOrderCode: null,
    orderFilterPhone: '',
    activePayOrder: null,
    showPaymentIssueHelp: false,

    supportStarted: false,
    supportLocalOnly: true,
    supportToken: '',
    supportName: '',
    supportPhone: '',
    supportMessages: [],
    goluTyping: false,

    // Owner Panel state
    ownerAuth: false,
    ownerPinLoginMode: false,
    ownerAuthError: '',
    ownerTab: 'DASHBOARD', // DASHBOARD, JARVIS, GROWTH, PRODUCTS, SALES, KHATA, OFFERS, ORDERS, REPORTS, SETTINGS
    ownerSalesMode: 0, // 0=Sale, 1=Purchase, 2=Expense
    ownerEditingProduct: null,
    ownerPickedPhoto: null,
    ownerAiAnswer: '',
    ownerGrowthProductId: null,
    ownerActivePartyId: null,
    ownerPreviewShot: null,
    ownerPreviewBill: null,

    jarvisCoreState: 'IDLE',
    jarvisAmp: 0,
    jarvisMuted: false,
    jarvisPendingConfirm: null,
    jarvisHudTab: 'MEMORY',
    showJarvisHud: false,

    modal: null // 'lang', 'pin', 'sizeGuide', 'khataParty', 'shotPreview', 'billPreview', 'confirmClearOwner'
  };

  let toastTimer = null;
  let saleTickTimer = null;
  let heroTimer = null;
  let jarvisAnimFrame = null;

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
      shopName: ownerS.shopName || base.shopName,
      shopAddress: ownerS.shopAddress || base.shopAddress,
      upiId: ownerS.upiId || base.upiId,
      whatsappNumber: ownerS.whatsappNumber || base.whatsappNumber,
      deliveryCharge: Number(ownerS.deliveryCharge || 0),
      freeDeliveryAbove: Number(ownerS.freeDeliveryAbove || 0),
      deliveryTime: ownerS.deliveryTime || base.deliveryTime,
      announcement: ownerS.announcement || base.announcement,
      saleName: ownerS.saleName || base.saleName,
      saleEndsAt: ownerS.saleEndsAt || base.saleEndsAt,
      gstNumber: ownerS.gstNumber || '',
      shopQrImage: ownerS.shopQrImage || ''
    } : base;
    State.orders = MB.Storage.getAllOrders().filter((o) => ['placed', 'tracked', 'token', 'local'].includes(o.proof));
  }

  function getCartCalc() {
    return MB.CartCalculator.calculate(
      State.cart, State.products, State.offers, State.settings,
      State.coupons, State.appliedCouponCode, State.profile.miniCoins, State.useMiniCoins
    );
  }

  function buildNotifications() {
    const out = [];
    State.orders.slice(0, 10).forEach((o) => {
      const icon = o.status === 'delivered' ? '🎉' : o.paymentStatus === 'paid' ? '✅' : '📦';
      const stKey = { confirmed: 'statusConfirmed', packed: 'statusPacked', shipped: 'statusShipped', delivered: 'statusDelivered', cancelled: 'statusCancelled' }[o.status] || 'statusNew';
      const body = o.paymentStatus === 'claimed' ? t('notifClaimed') : o.paymentStatus === 'paid' ? t('notifPaid') : MB.formatMoney(o.grandTotal);
      out.push({ id: `ord_${o.orderCode}`, icon, title: t('orderNotif', { code: o.orderCode, status: t(stKey) }), body, orderCode: o.orderCode, active: o.status !== 'delivered' && o.status !== 'cancelled' });
    });
    Object.entries(State.wishlist).forEach(([pidStr, savedPrice]) => {
      const pid = Number(pidStr);
      const p = State.products.find((x) => x.id === pid);
      if (p && savedPrice > p.sellPrice) {
        out.push({ id: `drop_${pid}`, icon: '📉', title: t('dropNotif', { name: p.name }), body: t('dropBody', { now: MB.formatMoney(p.sellPrice), was: MB.formatMoney(savedPrice) }), productId: pid, priceDropKey: pid, active: true });
      }
    });
    return out;
  }

  function getOwnerReport() {
    const sales = MB.Storage.getSales();
    const expenses = MB.Storage.getExpenses();
    const purchases = MB.Storage.getPurchases();
    const parties = MB.Storage.getParties();
    const products = State.products;
    const todayPrefix = new Date().toISOString().slice(0, 10);
    const rev = sales.reduce((a, s) => a + s.total, 0);
    const cogs = sales.reduce((a, s) => a + s.unitCost * s.qty, 0);
    const exp = expenses.reduce((a, x) => a + x.amount, 0);
    const purch = purchases.reduce((a, p) => a + p.total, 0);
    const gst = sales.reduce((a, s) => a + (s.gstAmount || 0), 0);
    const todayList = sales.filter((s) => (s.dateIso || '').startsWith(todayPrefix));
    return {
      totalRevenue: rev, totalCogs: cogs, grossProfit: rev - cogs, totalExpenses: exp,
      netProfit: rev - cogs - exp, totalPurchases: purch, totalGstCollected: gst,
      totalStockPieces: products.reduce((a, p) => a + p.qty, 0),
      stockValuationCost: products.reduce((a, p) => a + (p.costPrice || 0) * p.qty, 0),
      stockValuationSale: products.reduce((a, p) => a + p.sellPrice * p.qty, 0),
      udhaarToReceive: parties.filter((p) => p.balance > 0).reduce((a, p) => a + p.balance, 0),
      udhaarToPay: parties.filter((p) => p.balance < 0).reduce((a, p) => a + (-p.balance), 0),
      todaySales: todayList.reduce((a, s) => a + s.total, 0),
      todayProfit: todayList.reduce((a, s) => a + (s.total - s.unitCost * s.qty), 0),
      lowStockCount: products.filter((p) => p.qty <= 3).length
    };
  }

  async function loadLiveShop(silent = true) {
    if (!silent && State.products.length === 0) { State.isLoading = true; render(); }
    try {
      const snap = await MB.Supabase.fetchLiveShop();
      State.liveProductsCache = snap.products;
      State.liveOffersCache = snap.offers;
      State.liveSettingsCache = snap.settings;
      MB.Storage.saveCachedLiveProducts(snap.products);
      MB.Storage.saveCachedLiveOffers(snap.offers);
      MB.Storage.saveSettings('cached_live_settings', snap.settings);
      State.isLoading = false;
      State.isOffline = false;
      State.loadError = '';
      mergeStoreData();
      render();
    } catch {
      State.isLoading = false;
      State.isOffline = true;
      mergeStoreData();
      if (State.products.length === 0) State.loadError = t('loadFail');
      render();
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

  // ---- Shared UI Helpers ----
  function renderPhotoHtml(url, cat, cls = '', alt = '') {
    const safe = MB.sanitizeImageUrl(url);
    if (safe) return `<img src="${e(safe)}" alt="${e(alt)}" class="${cls}" loading="lazy" />`;
    return `<div class="prod-emoji-ph">${MB.catEmoji(cat)}</div>`;
  }

  function renderPriceBlock(p, big = false) {
    const disc = p.mrp > p.sellPrice && p.mrp > 0 ? Math.round((p.mrp - p.sellPrice) * 100 / p.mrp) : 0;
    return `<div class="price-row">
      <span class="price-sell ${big ? 'big' : ''}">${MB.formatMoney(p.sellPrice)}</span>
      ${p.mrp > p.sellPrice ? `<span class="price-mrp">${MB.formatMoney(p.mrp)}</span><span class="price-off">${disc}% ${e(t('off'))}</span>` : ''}
    </div>`;
  }

  function renderProductCard(p) {
    const wishedPrice = State.wishlist[p.id];
    const isWished = wishedPrice != null;
    const drop = isWished && wishedPrice > p.sellPrice;
    const sizesTxt = p.sizes && p.sizes.length ? p.sizes.map((s) => s.size).join(', ') : t('freeSize');
    const delLine = (State.settings.deliveryCharge === 0 || (State.settings.freeDeliveryAbove > 0 && p.sellPrice >= State.settings.freeDeliveryAbove))
      ? t('freeDelivery') : t('deliveryIn', { d: State.settings.deliveryTime });
    return `<div class="prod-card" data-open-prod="${p.id}">
      <div class="prod-img-wrap ${p.qty <= 0 ? 'gray' : ''}">
        ${renderPhotoHtml(p.photos?.[0], p.category, '', p.name)}
        ${p.qty <= 0 ? `<div class="oos-overlay">${e(t('outOfStock'))}</div>` : `
          ${p.qty <= 5 ? `<div class="badge-left-stock">${e(t('onlyLeft', { n: p.qty }))}</div>` : ''}
          ${p.trending ? `<div class="badge-trending">🔥 ${e(t('trendingShort'))}</div>` : ''}
        `}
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
      <div class="mini-card-img">
        ${renderPhotoHtml(p.photos?.[0], p.category, '', p.name)}
        ${p.qty <= 0 ? `<div class="oos-overlay" style="font-size:10px;padding:3px;">${e(t('outOfStock'))}</div>` : ''}
      </div>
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
    return `<div class="order-tracker">
      ${labels.map((l, i) => `<div class="ot-step ${i <= idx ? 'done' : ''}">
        <div class="ot-dot">${i < idx ? '✓' : i + 1}</div>
        <div class="ot-lbl">${e(l)}</div>
      </div>`).join('')}
    </div>`;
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
      ${calc.freeAbove > 0 ? `
        <div style="background:#e5e7eb;height:7px;border-radius:4px;overflow:hidden;margin:4px 0;"><div style="width:${prog}%;height:100%;background:var(--green);"></div></div>
        <div style="font-size:12px;font-weight:700;color:${reached ? 'var(--green)' : 'var(--muted)'}">${reached ? e(t('freeDelUnlocked')) : e(t('addMoreFree', { n: MB.formatMoney(calc.freeAbove - net) }))}</div>
      ` : ''}
      <hr style="border:none;border-top:1px solid var(--line);margin:6px 0;" />
      <div class="row-between" style="font-size:16.5px;font-weight:900;"><span>${e(t('totalAmount'))}</span><span>${MB.formatMoney(calc.total)}</span></div>
      ${calc.totalSavings > 0 ? `<div style="color:var(--green);font-weight:800;font-size:13.5px;">${e(t('saveLine', { n: MB.formatMoney(calc.totalSavings) }))}</div>` : ''}
      ${calc.coinsEarned > 0 ? `<div style="color:#92400e;font-size:12px;font-weight:700;">🪙 You will earn +${calc.coinsEarned} Mini Coins on this order</div>` : ''}
    `;
  }

  // ---- Screen Renderers ----
  function renderHeader() {
    if (State.screen !== 'HOME' && State.screen !== 'CATEGORIES') return '';
    const langOpt = MB.SUPPORTED_LANGUAGES.find((l) => l.code === State.lang) || MB.SUPPORTED_LANGUAGES[0];
    const notifCount = buildNotifications().filter((n) => n.active).length;
    const cartCount = getCartCalc().itemCount;
    const pinLabel = State.deliverPin
      ? `${t('deliverTo')} ${State.deliverArea ? State.deliverArea + ' - ' : ''}${State.deliverPin}`
      : `${t('deliverTo')} ${State.settings.shopAddress}`;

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
        <button class="fk-search-action" id="btn-voice-search" title="Voice Search">🎙️</button>
        <label class="fk-search-action" title="Photo Search" style="cursor:pointer">📷<input id="inp-photo-search" type="file" accept="image/*" hidden /></label>
      </div>
      ${State.screen === 'HOME' ? `
        <div class="fk-pin-bar" id="btn-pin-bar">
          <span>📍</span>
          <span class="pin-text">${e(pinLabel)}</span>
          <span class="pin-change">${e(t('change'))} ›</span>
        </div>` : ''}
    </header>`;
  }

  function renderBottomBar() {
    if (!['HOME', 'CATEGORIES', 'SUPPORT', 'ORDERS'].includes(State.screen)) return '';
    const cartCount = getCartCalc().itemCount;
    const activeOrders = State.orders.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled').length;
    const tabs = [
      ['HOME', '🏠', t('home'), 0],
      ['CATEGORIES', '▦', t('categories'), 0],
      ['SUPPORT', '💬', t('support'), 0],
      ['ORDERS', '📦', t('orders'), activeOrders],
      ['CART', '🛒', t('cart'), cartCount]
    ];
    return `<nav class="bottom-nav">
      ${tabs.map(([scr, ico, lbl, badge]) => `
        <button class="nav-item ${State.screen === scr ? 'active' : ''}" data-nav="${scr}">
          <span class="nav-icon">${ico}${badge > 0 ? `<span class="nav-badge">${badge > 9 ? '9+' : badge}</span>` : ''}</span>
          <span>${e(lbl)}</span>
        </button>`).join('')}
    </nav>`;
  }

  function getFilteredProducts() {
    const activeOffer = State.offers.find((o) => o.id === State.activeOfferFilterId);
    let list = State.products;
    if (activeOffer) {
      const ids = new Set(MB.CartCalculator.offerProducts(activeOffer, State.products).map((p) => p.id));
      list = list.filter((p) => ids.has(p.id));
    }
    if (State.selectedCategory) list = list.filter((p) => p.category === State.selectedCategory);
    if (State.searchQuery) {
      const q = State.searchQuery.toLowerCase();
      list = list.filter((p) => `${p.name} ${p.category} ${p.color}`.toLowerCase().includes(q));
    }
    if (State.sizeFilter) list = list.filter((p) => (p.sizes || []).some((s) => s.size.toLowerCase() === State.sizeFilter.toLowerCase() && s.qty > 0));
    if (State.priceFilter) {
      const [loS, hiS] = State.priceFilter.split('-');
      const lo = Number(loS) || 0, hi = hiS ? Number(hiS) : Infinity;
      list = list.filter((p) => p.sellPrice >= lo && p.sellPrice <= hi);
    }
    if (State.onlyAvailable) list = list.filter((p) => p.qty > 0);
    if (State.onlyWishlist) list = list.filter((p) => State.wishlist[p.id] != null);

    return [...list].sort((a, b) => {
      const aOos = a.qty <= 0 ? 1 : 0, bOos = b.qty <= 0 ? 1 : 0;
      if (aOos !== bOos) return aOos - bOos;
      if (State.sortMode === 'low') return a.sellPrice - b.sellPrice;
      if (State.sortMode === 'high') return b.sellPrice - a.sellPrice;
      if (State.sortMode === 'new') return (b.createdAt || '').localeCompare(a.createdAt || '');
      if (State.sortMode === 'discount') {
        const da = a.mrp > a.sellPrice ? (a.mrp - a.sellPrice) / a.mrp : 0;
        const db = b.mrp > b.sellPrice ? (b.mrp - b.sellPrice) / b.mrp : 0;
        return db - da;
      }
      if (State.sortMode === 'trending') {
        const tc = (b.trending ? 1 : 0) - (a.trending ? 1 : 0);
        return tc !== 0 ? tc : (b.soldQty || 0) - (a.soldQty || 0);
      }
      const as = (a.trending ? 2 : 0) + (a.featured ? 1 : 0);
      const bs = (b.trending ? 2 : 0) + (b.featured ? 1 : 0);
      if (as !== bs) return bs - as;
      if ((a.soldQty || 0) !== (b.soldQty || 0)) return (b.soldQty || 0) - (a.soldQty || 0);
      return b.id - a.id;
    });
  }

  function renderHome() {
    if (State.isLoading && State.products.length === 0) {
      return `<div style="padding:80px 20px;text-align:center;">
        <div style="font-size:36px;">🛍️</div>
        <div style="font-weight:800;margin-top:8px;">${e(t('loading'))}</div>
      </div>`;
    }
    if (State.loadError && State.products.length === 0) {
      return `<div style="padding:40px 20px;"><div class="card" style="text-align:center;padding:28px;">
        <div style="font-size:44px;">📡</div>
        <div style="font-weight:800;margin:10px 0;">${e(State.loadError)}</div>
        <button class="btn btn-blue" id="btn-retry-shop">${e(t('retry'))}</button>
      </div></div>`;
    }

    const categories = [...new Set(State.products.map((p) => p.category).filter(Boolean))];
    const allSizes = [...new Set(State.products.flatMap((p) => (p.sizes || []).map((s) => s.size)))];
    const filtered = getFilteredProducts();
    const calc = getCartCalc();
    const activeOffer = State.offers.find((o) => o.id === State.activeOfferFilterId);

    const slides = [
      { title: t('welcomeBanner'), sub: State.settings.announcement || t('welcomeSub'), bg: `url("${MB.HERO_BANNER_SVG}")`, hero: true },
      ...State.offers.map((o) => ({ title: `🎁 ${o.title}`, sub: o.subtitle || t('offersP'), bg: 'linear-gradient(135deg,#e31e24,#f59e0b)', offerId: o.id })),
      ...(State.settings.freeDeliveryAbove > 0 ? [{ title: t('freeDelBanner', { n: MB.formatMoney(State.settings.freeDeliveryAbove) }), sub: t('payUpiLine'), bg: 'linear-gradient(135deg,#0f9d58,#2874f0)' }] : [])
    ];
    const slide = slides[State.heroIdx % slides.length] || slides[0];
    const saleEndMs = State.settings.saleEndsAt ? new Date(State.settings.saleEndsAt).getTime() : 0;
    const recentProds = State.recentViewedIds.map((id) => State.products.find((p) => p.id === id)).filter(Boolean);
    const wishedCats = new Set([
      ...Object.keys(State.wishlist).map((id) => State.products.find((p) => p.id === Number(id))?.category),
      ...State.recentViewedIds.map((id) => State.products.find((p) => p.id === id)?.category)
    ].filter(Boolean));
    const forYou = State.products.filter((p) => p.qty > 0 && wishedCats.has(p.category) && State.wishlist[p.id] == null && !State.recentViewedIds.includes(p.id)).slice(0, 8);

    return `
      ${State.isOffline ? `<div class="offline-strip"><span>📡 Offline mode — saved live stock</span><span class="spacer"></span><button id="btn-retry-shop" style="color:var(--blue);font-weight:800;">Retry</button></div>` : ''}
      <div class="cat-strip">
        <button class="cat-chip ${!State.selectedCategory ? 'active' : ''}" data-cat="">
          <div class="cat-circle">🛍️</div><div class="cat-label">${e(t('all'))}</div>
        </button>
        ${categories.map((c) => `
          <button class="cat-chip ${State.selectedCategory === c ? 'active' : ''}" data-cat="${e(c)}">
            <div class="cat-circle">${MB.catEmoji(c)}</div><div class="cat-label">${e(MB.catName(State.lang, c))}</div>
          </button>`).join('')}
      </div>

      ${saleEndMs > Date.now() ? `
        <div class="sale-strip" id="sale-countdown-strip" data-end="${saleEndMs}">
          <span style="flex:1;font-weight:900;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">⏰ ${e(State.settings.saleName || t('saleSoon'))}</span>
          <span class="sale-timer" id="sale-timer-txt">--:--:--</span>
        </div>` : ''}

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

      ${calc.itemCount > 0 ? `
        <div class="cart-waiting-strip" data-nav="CART" style="cursor:pointer;">
          <span style="font-size:18px;">🛒</span>
          <span style="flex:1;font-size:13px;font-weight:700;">${e(t('cartWaiting', { n: calc.itemCount, amt: MB.formatMoney(calc.total) }))}</span>
          <span class="btn btn-orange" style="padding:6px 10px;font-size:12px;">${e(t('cart'))} →</span>
        </div>` : ''}

      ${activeOffer ? `<div class="offline-strip" style="background:var(--green-soft);color:var(--green);margin:4px 10px;border-radius:10px;">
        <span style="flex:1;">🏷️ ${e(t('showingOffer'))} ${e(activeOffer.title)}</span>
        <button class="btn btn-green" style="padding:5px 10px;font-size:12px;" data-offer-filter="">✕ ${e(t('showAll'))}</button>
      </div>` : ''}

      ${State.photoFilterLabel ? `<div class="offline-strip" style="background:var(--blue-soft);color:var(--blue);margin:4px 10px;border-radius:10px;">
        <span style="flex:1;">📷 ${e(t('photoSearch'))}: ${e(State.photoFilterLabel)}</span>
        <button class="btn btn-blue" style="padding:5px 10px;font-size:12px;" id="btn-clear-photo">✕ ${e(t('showAll'))}</button>
      </div>` : ''}

      <div class="row-between" style="padding:10px 12px 2px;">
        <strong style="font-size:18.5px;">⚡ ${e(t('deals'))}</strong>
        <span style="font-size:13px;color:var(--muted);font-weight:700;">${e(t('designsCount', { n: filtered.length }))}</span>
      </div>

      <div class="filter-chips">
        <select class="f-select" id="sel-sort">
          <option value="best" ${State.sortMode === 'best' ? 'selected' : ''}>${e(t('bestFirst'))}</option>
          <option value="low" ${State.sortMode === 'low' ? 'selected' : ''}>${e(t('priceLow'))}</option>
          <option value="high" ${State.sortMode === 'high' ? 'selected' : ''}>${e(t('priceHigh'))}</option>
          <option value="discount" ${State.sortMode === 'discount' ? 'selected' : ''}>${e(t('discountFirst'))}</option>
          <option value="new" ${State.sortMode === 'new' ? 'selected' : ''}>${e(t('newest'))}</option>
          <option value="trending" ${State.sortMode === 'trending' ? 'selected' : ''}>${e(t('trendingFirst'))}</option>
        </select>
        ${allSizes.length ? `<select class="f-select" id="sel-size-filter">
          <option value="">${e(t('allSizes'))}</option>
          ${allSizes.map((s) => `<option value="${e(s)}" ${State.sizeFilter === s ? 'selected' : ''}>${e(t('size'))} ${e(s)}</option>`).join('')}
        </select>` : ''}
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

      ${filtered.length === 0 ? `<div style="padding:12px;"><div class="card" style="text-align:center;padding:28px;">
        <div style="font-size:48px;">👕</div>
        <div style="font-weight:800;font-size:17px;margin-top:8px;">${e(State.products.length === 0 ? t('emptyShop') : t('noResult'))}</div>
        <div style="color:var(--muted);font-size:13.5px;margin-top:4px;">${e(State.products.length === 0 ? t('emptyShopP') : t('noResultP'))}</div>
      </div></div>` : `<div class="prod-grid">${filtered.map(renderProductCard).join('')}</div>`}

      ${recentProds.length && !State.searchQuery && !State.selectedCategory ? `
        <div style="padding:16px 12px 4px;font-weight:900;font-size:17.5px;">👀 ${e(t('recentlyViewed'))}</div>
        <div class="horiz-row">${recentProds.map(renderMiniCard).join('')}</div>` : ''}

      ${forYou.length && !State.searchQuery && !State.selectedCategory ? `
        <div style="padding:14px 12px 4px;font-weight:900;font-size:17.5px;">🎯 ${e(t('forYou'))}</div>
        <div class="horiz-row">${forYou.map(renderMiniCard).join('')}</div>` : ''}

      ${State.offers.length ? `
        <div style="padding:14px 12px 4px;font-weight:900;font-size:17.5px;">🏷️ ${e(t('offers'))}</div>
        <div class="horiz-row">${State.offers.map((o) => `
          <div class="offer-promo-card">
            <div style="color:var(--yellow);font-size:11.5px;font-weight:800;">🏷️ ${e(o.kind.toUpperCase())}</div>
            <div style="font-size:19px;font-weight:900;">${e(o.title)}</div>
            <div style="font-size:13px;opacity:0.9;">${e(o.subtitle)}</div>
            <div class="row-gap" style="margin-top:8px;">
              <button class="btn" style="background:#fff;color:var(--blue);padding:7px 12px;font-size:12px;" data-offer-filter="${o.id}">${e(t('seeOfferProducts'))}</button>
              ${o.kind === 'combo' ? `<button class="btn" style="background:rgba(0,0,0,0.3);color:#fff;padding:7px 12px;font-size:12px;" data-add-combo="${o.id}">${e(t('addCombo', { n: MB.formatMoney(o.value) }))}</button>` : ''}
            </div>
          </div>`).join('')}</div>` : ''}

      <div class="trust-strip">
        <div><div style="font-size:21px;">🛡️</div><div style="font-weight:800;font-size:11.5px;">${e(t('upiPay'))}</div><div style="font-size:10px;color:var(--muted);">${e(t('upiPayShort'))}</div></div>
        <div data-nav="ORDERS" style="cursor:pointer;"><div style="font-size:21px;">🚚</div><div style="font-weight:800;font-size:11.5px;">${e(t('track'))}</div><div style="font-size:10px;color:var(--muted);">${e(t('trackShort'))}</div></div>
        <div data-nav="CATEGORIES" style="cursor:pointer;"><div style="font-size:21px;">🏷️</div><div style="font-weight:800;font-size:11.5px;">${e(t('offers'))}</div><div style="font-size:10px;color:var(--muted);">${e(t('offersP'))}</div></div>
        <div data-nav="SUPPORT" style="cursor:pointer;"><div style="font-size:21px;">💬</div><div style="font-weight:800;font-size:11.5px;">Golu</div><div style="font-size:10px;color:var(--muted);">24×7 Chat</div></div>
      </div>

      <footer class="dark-footer">
        <div style="font-size:24px;font-weight:900;font-style:italic;">Mini <span style="color:var(--yellow);">Bazaar</span></div>
        <div style="font-size:13.5px;opacity:0.88;">📍 ${e(State.settings.shopAddress)}</div>
        <div style="font-size:12.5px;opacity:0.74;">${e(t('payUpiLine'))}</div>
        <div class="row-gap">
          <button class="btn" style="flex:1;background:rgba(255,255,255,0.14);color:#fff;" data-nav="ORDERS">🚚 ${e(t('myOrders'))}</button>
          <button class="btn btn-blue" style="flex:1;" data-nav="SUPPORT">💬 Golu</button>
        </div>
        <div style="font-size:11.5px;opacity:0.5;text-align:center;">© ${e(State.settings.shopName)} • ${e(State.settings.shopAddress)}</div>
      </footer>`;
  }

  function renderCategories() {
    const counts = {};
    State.products.forEach((p) => { if (p.category) counts[p.category] = (counts[p.category] || 0) + 1; });
    const entries = [['', State.products.length], ...Object.entries(counts)];
    return `<div class="section-wrap">
      <div style="font-size:21px;font-weight:900;">${e(t('allCategories'))}</div>
      <div class="cat-grid-3">
        ${entries.map(([cat, count]) => `
          <div class="card" data-cat-jump="${e(cat)}" style="text-align:center;cursor:pointer;padding:14px 6px;">
            <div style="width:54px;height:54px;border-radius:50%;margin:0 auto 6px;display:flex;align-items:center;justify-content:center;font-size:25px;background:${State.selectedCategory === cat ? 'var(--blue)' : '#e8f0fe'};">
              ${cat === '' ? '🛍️' : MB.catEmoji(cat)}
            </div>
            <div style="font-weight:800;font-size:12.5px;">${e(cat === '' ? t('all') : MB.catName(State.lang, cat))}</div>
            <div style="font-size:11px;color:var(--muted);">${e(t('designsCount', { n: count }))}</div>
          </div>`).join('')}
      </div>
      <div class="card row-between" data-nav="WISHLIST" style="cursor:pointer;">
        <span>❤️ <strong>${e(t('wishlist'))}</strong></span>
        <span class="pill" style="background:var(--pink);color:#fff;">${Object.keys(State.wishlist).length} ›</span>
      </div>
      ${State.offers.length ? `<div class="card row-between" data-offer-filter="${State.offers[0].id}" style="cursor:pointer;">
        <span>🏷️ <strong>${e(t('offers'))}</strong></span>
        <span class="pill pill-green">${e(t('offersLive', { n: State.offers.length }))} ›</span>
      </div>` : ''}
    </div>`;
  }

  function renderDetail() {
    const p = State.products.find((x) => x.id === State.detailProductId);
    if (!p) { State.screen = 'HOME'; return renderHome(); }
    const photos = p.photos && p.photos.length ? p.photos : [''];
    const photo = photos[State.detailPhotoIdx % photos.length];
    const isWished = State.wishlist[p.id] != null;
    const pairProd = State.products.find((x) => x.id !== p.id && x.qty > 0 && x.category !== p.category);
    const similar = State.products.filter((x) => x.id !== p.id && x.category === p.category).slice(0, 8);
    const stockTxt = p.qty <= 0 ? t('outOfStock') : p.qty <= 5 ? `🔥 ${t('onlyLeft', { n: p.qty })}` : `✓ ${t('inStock')} (${p.qty})`;

    return `
      <div class="row-between" style="background:#fff;padding:6px 8px;border-bottom:1px solid var(--line);">
        <button class="icon-btn" data-nav="HOME">←</button>
        <strong style="flex:1;">${e(MB.catName(State.lang, p.category))}</strong>
        <button class="icon-btn" id="btn-share-prod">📤</button>
        <button class="icon-btn" data-wish="${p.id}">${isWished ? '❤️' : '🤍'}</button>
      </div>
      <div style="background:#fff;">
        <div style="position:relative;aspect-ratio:1;width:100%;display:flex;align-items:center;justify-content:center;background:#fff;">
          ${photo ? `<img src="${e(photo)}" alt="${e(p.name)}" style="max-height:100%;max-width:100%;object-fit:contain;${p.qty <= 0 ? 'filter:grayscale(1);opacity:0.6;' : ''}" />` : `<div style="font-size:78px;">${MB.catEmoji(p.category)}</div>`}
          ${p.qty <= 0 ? `<div class="oos-overlay">${e(t('outOfStock'))}</div>` : ''}
        </div>
        ${photos.length > 1 ? `<div class="horiz-row" style="padding:10px;">
          ${photos.map((u, idx) => `<img src="${e(u)}" data-detail-photo="${idx}" style="width:56px;height:56px;object-fit:cover;border-radius:8px;border:2px solid ${idx === (State.detailPhotoIdx % photos.length) ? 'var(--blue)' : 'var(--line)'};cursor:pointer;" />`).join('')}
        </div>` : ''}
      </div>

      <div class="card" style="margin-top:8px;border-radius:0;">
        <div class="row-gap">
          <span style="color:var(--muted);font-size:13px;font-weight:700;">${e(MB.catName(State.lang, p.category))}</span>
          ${p.trending ? `<span class="pill pill-orange">🔥 ${e(t('trending'))}</span>` : ''}
        </div>
        <h2 style="margin:6px 0 4px;font-size:19px;">${e(p.name)}</h2>
        ${p.color ? `<div style="color:var(--muted);font-size:13px;margin-bottom:6px;">${e(t('colour'))}: ${e(p.color)}</div>` : ''}
        ${renderPriceBlock(p, true)}
        <div style="margin-top:6px;font-size:13.5px;font-weight:800;color:${p.qty <= 5 ? 'var(--red)' : 'var(--green)'};">
          ${e(stockTxt)} <span style="color:var(--ink);font-weight:500;">• ${e(t('deliveryIn', { d: State.settings.deliveryTime }))}</span>
        </div>
        <div style="font-size:12px;color:var(--muted);margin-top:2px;">${e(t('soldBy'))}</div>

        ${(State.offers.length || State.settings.freeDeliveryAbove > 0) ? `<div style="margin-top:10px;background:#f9fafb;border:1px solid #e5e7eb;border-radius:10px;padding:12px;" class="col-gap">
          <strong style="font-size:14px;">${e(t('availableOffers'))}</strong>
          ${State.offers.slice(0, 3).map((o) => `<div style="font-size:13px;">🏷️ ${e(o.title)}${o.subtitle ? ' — ' + e(o.subtitle) : ''}</div>`).join('')}
          ${State.settings.freeDeliveryAbove > 0 ? `<div style="font-size:13px;">🚚 ${e(t('freeDelAbove', { n: MB.formatMoney(State.settings.freeDeliveryAbove) }))}</div>` : ''}
          <div style="font-size:12.5px;color:#92400e;">🪙 Earn ${Math.max(1, Math.floor(p.sellPrice / 50))} Mini Coins on this item</div>
        </div>` : ''}

        ${p.sizes && p.sizes.length ? `
          <div class="row-between" style="margin-top:12px;">
            <strong style="font-size:15px;">${e(t('selectSize'))}</strong>
            <button id="btn-size-guide" style="color:var(--blue);font-weight:700;font-size:13px;">📏 Size Guide</button>
          </div>
          <div class="horiz-row" style="padding:8px 0;">
            ${p.sizes.map((s) => `
              <button class="size-btn ${State.detailSize === s.size ? 'selected' : ''} ${s.qty <= 0 ? 'disabled' : ''}" ${s.qty > 0 ? `data-pick-size="${e(s.size)}"` : 'disabled'}>
                <div style="font-weight:800;">${e(s.size)}</div>
                <div style="font-size:10.5px;">${s.qty > 0 ? e(t('sizeStock', { n: s.qty })) : e(t('outOfStock'))}</div>
              </button>`).join('')}
          </div>` : ''}

        ${p.qty > 0 ? `<div class="row-gap" style="margin-top:10px;">
          <strong>${e(t('qty'))}:</strong>
          <div class="row-gap" style="border:1.5px solid var(--line);border-radius:8px;padding:2px 6px;">
            <button id="btn-dqty-dec" style="padding:6px 10px;font-weight:900;">−</button>
            <strong style="min-width:20px;text-align:center;">${State.detailQty}</strong>
            <button id="btn-dqty-inc" style="padding:6px 10px;font-weight:900;">+</button>
          </div>
        </div>` : ''}

        <hr style="border:none;border-top:1px solid #f0f0f0;margin:12px 0;" />
        <div class="row-gap">
          <span>📍</span>
          <input class="input" id="inp-detail-pin" value="${e(State.detailPinInput || State.profile.pincode)}" placeholder="${e(t('enterPin'))}" maxlength="6" style="flex:1;" />
          <button class="btn btn-soft-blue" id="btn-detail-pin-check">${e(t('checkPin'))}</button>
        </div>
        ${State.detailPinResult ? `<div style="margin-top:6px;font-size:12.5px;font-weight:800;color:${State.detailPinResult.startsWith('✓') ? 'var(--green)' : 'var(--red)'};">${e(State.detailPinResult)}</div>` : ''}

        <div style="margin-top:12px;"><strong>${e(t('highlights'))}</strong></div>
        <div class="col-gap" style="font-size:13px;margin-top:6px;">
          <div>• ${e(t('hlCategory'))}: ${e(MB.catName(State.lang, p.category))}</div>
          ${p.color ? `<div>• ${e(t('hlColour'))}: ${e(p.color)}</div>` : ''}
          ${p.sizes && p.sizes.length ? `<div>• ${e(t('hlSizes'))}: ${e(p.sizes.map((s) => s.size).join(', '))}</div>` : ''}
          <div>• ${e(t('hlDelivery', { d: State.settings.deliveryTime }))}</div>
          <div>• ${e(t('hlStock'))}</div>
        </div>
        ${p.description ? `<p style="color:var(--muted);font-size:13.5px;">${e(p.description)}</p>` : ''}
        ${p.videoUrl ? `<a class="btn btn-outline" href="${e(p.videoUrl)}" target="_blank" rel="noopener" style="margin-top:8px;">${e(t('videoWatch'))}</a>` : ''}

        ${p.qty <= 0 ? `<div style="margin-top:14px;background:var(--blue-soft);padding:14px;border-radius:12px;" class="col-gap">
          <strong>🔔 ${e(t('notifyMe'))}</strong>
          <input class="input" id="inp-notify-name" value="${e(State.profile.name)}" placeholder="${e(t('yourName'))}" />
          <input class="input" id="inp-notify-phone" value="${e(State.profile.phone)}" placeholder="${e(t('mobile'))}" maxlength="10" />
          <button class="btn btn-blue btn-full" id="btn-notify-me">${e(t('notifyMe'))}</button>
        </div>` : ''}
      </div>

      ${pairProd && p.qty > 0 ? `<div class="card" style="margin-top:8px;border-radius:0;">
        <strong>👌 ${e(t('completeSet'))}</strong>
        <div style="font-size:12.5px;color:var(--muted);margin:3px 0 8px;">${e(t('completeSetP'))}</div>
        <div class="row-gap" style="margin-bottom:8px;">
          <div style="width:66px;height:80px;border-radius:8px;overflow:hidden;">${renderPhotoHtml(pairProd.photos?.[0], pairProd.category)}</div>
          <div style="flex:1;">
            <div style="font-weight:800;">${e(pairProd.name)}</div>
            <div style="font-size:12px;color:var(--muted);">${e(pairProd.category)}</div>
            ${renderPriceBlock(pairProd, false)}
          </div>
        </div>
        <button class="btn btn-soft-blue btn-full" data-open-prod="${pairProd.id}">${e(t('addSet'))} ›</button>
      </div>` : ''}

      ${similar.length ? `<div class="card" style="margin-top:8px;border-radius:0;padding:12px 0;">
        <strong style="padding:0 14px;display:block;margin-bottom:6px;">${e(t('similar'))}</strong>
        <div class="horiz-row">${similar.map(renderMiniCard).join('')}</div>
      </div>` : ''}

      ${p.qty > 0 ? `<div class="sticky-split-bar">
        <button id="btn-add-cart" style="background:var(--add-yellow);color:var(--ink);">🛒 ${e(t('addCart').toUpperCase())}</button>
        <button id="btn-buy-now" style="background:var(--orange);color:#fff;">⚡ ${e(t('buyNow').toUpperCase())}</button>
      </div>` : ''}`;
  }

  function renderCart() {
    const calc = getCartCalc();
    if (calc.items.length === 0) {
      return `<div style="padding:60px 20px;text-align:center;">
        <div style="font-size:62px;">🛒</div>
        <h2 style="margin:8px 0 4px;">${e(t('cartEmpty'))}</h2>
        <div style="color:var(--muted);font-size:14px;margin-bottom:16px;">${e(t('cartEmptyP'))}</div>
        <button class="btn btn-orange" data-nav="HOME">${e(t('shopNow'))}</button>
      </div>`;
    }
    return `
      <div class="row-gap" style="background:#fff;padding:6px 8px;border-bottom:1px solid var(--line);">
        <button class="icon-btn" data-nav="HOME">←</button>
        <strong style="font-size:18px;">${e(t('cart'))} (${calc.itemCount})</strong>
      </div>
      <div style="background:#fff;padding:12px 14px;margin-top:6px;font-size:13.5px;font-weight:600;">
        📍 ${e(t('deliverTo'))} ${e(State.deliverPin || State.settings.shopAddress)}
      </div>
      ${calc.items.map(({ item, product }) => `
        <div class="card" style="margin-top:8px;border-radius:0;">
          <div class="row-gap" style="align-items:flex-start;">
            <div data-open-prod="${product.id}" style="width:82px;height:100px;border-radius:8px;overflow:hidden;flex-shrink:0;cursor:pointer;">
              ${renderPhotoHtml(product.photos?.[0], product.category)}
            </div>
            <div style="flex:1;min-width:0;">
              <div style="font-weight:700;font-size:15px;">${e(product.name)}</div>
              <div style="font-size:12.5px;color:var(--muted);margin:2px 0;">${e([MB.catName(State.lang, product.category), product.color, item.size ? `${t('size')} ${item.size}` : ''].filter(Boolean).join(' • '))}</div>
              ${renderPriceBlock(product, false)}
              <div style="font-size:12px;color:var(--green);margin-top:3px;">${e(t('deliveryIn', { d: State.settings.deliveryTime }))}</div>
            </div>
          </div>
          <hr style="border:none;border-top:1px solid #f0f0f0;margin:10px 0 6px;" />
          <div class="row-gap" style="flex-wrap:wrap;">
            <div class="row-gap" style="border:1px solid var(--line);border-radius:6px;padding:2px 6px;">
              <button data-cart-qty="${e(item.key)}:-1" style="padding:4px 8px;font-weight:900;">−</button>
              <strong>${item.qty}</strong>
              <button data-cart-qty="${e(item.key)}:1" style="padding:4px 8px;font-weight:900;">+</button>
            </div>
            <button class="btn btn-outline" style="padding:6px 10px;font-size:12px;" data-cart-rem="${e(item.key)}">🗑️ ${e(t('remove'))}</button>
            <button class="btn btn-soft-blue" style="padding:6px 10px;font-size:12px;" data-cart-wish="${e(item.key)}">🤍 ${e(t('moveWish'))}</button>
          </div>
        </div>`).join('')}

      <div class="card" style="margin-top:8px;border-radius:0;">
        <strong style="font-size:14.5px;">🎟️ Coupon Code</strong>
        <div class="row-gap" style="margin-top:8px;">
          <input class="input" id="inp-coupon" value="${e(State.appliedCouponCode || '')}" placeholder="Enter coupon code" style="flex:1;text-transform:uppercase;" />
          <button class="btn btn-blue" id="btn-apply-coupon">${calc.appliedCoupon ? 'Update' : 'Apply'}</button>
        </div>
        ${State.profile.miniCoins > 0 ? `
          <label class="row-gap" style="margin-top:10px;background:#fff8e1;padding:10px;border-radius:10px;cursor:pointer;">
            <input type="checkbox" id="chk-coins" ${State.useMiniCoins ? 'checked' : ''} />
            <div>
              <div style="font-weight:800;font-size:13.5px;">🪙 Use Mini Coins (${State.profile.miniCoins} available)</div>
              <div style="font-size:11.5px;color:var(--muted);">Save up to 15% instantly</div>
            </div>
          </label>` : ''}
      </div>

      <div class="card col-gap" style="margin-top:8px;border-radius:0;">
        <strong style="color:var(--muted);font-size:13px;">${e(t('priceDetailsT'))}</strong>
        ${renderPriceSummaryRows(calc)}
      </div>

      <div class="sticky-bar">
        <div style="flex:1;">
          <div style="font-size:20px;font-weight:900;">${MB.formatMoney(calc.total)}</div>
          <div style="font-size:12px;color:var(--blue);font-weight:700;">${e(t('viewPriceDetails'))}</div>
        </div>
        <button class="btn btn-orange" id="btn-go-checkout" style="padding:14px 24px;">${e(t('placeOrderBar').toUpperCase())}</button>
      </div>`;
  }

  function renderCheckout() {
    const calc = getCartCalc();
    if (calc.items.length === 0) { State.screen = 'CART'; return renderCart(); }
    const p = State.profile;
    return `
      <div class="row-gap" style="background:#fff;padding:6px 8px;border-bottom:1px solid var(--line);">
        <button class="icon-btn" data-nav="CART">←</button>
        <strong style="font-size:18px;">${e(t('checkoutT'))}</strong>
      </div>
      <div class="stepper">
        <div class="step-item active"><span class="step-dot">1</span>${e(t('stepAddress'))}</div>
        <div class="step-item"><span class="step-dot">2</span>${e(t('stepSummary'))}</div>
        <div class="step-item"><span class="step-dot">3</span>${e(t('stepPayment'))}</div>
      </div>
      ${(p.name || p.address) ? `<div style="margin:8px 10px 0;background:var(--green-soft);color:var(--green);padding:10px;border-radius:10px;font-size:13px;font-weight:800;">${e(t('detailsSaved'))}</div>` : ''}
      <div class="card col-gap" style="margin-top:8px;border-radius:0;">
        <div><label class="field-label">${e(t('fullName'))}</label><input class="input co-field" id="co-name" value="${e(p.name)}" /></div>
        <div><label class="field-label">${e(t('mobile'))}</label><input class="input co-field" id="co-phone" value="${e(p.phone)}" maxlength="10" inputmode="numeric" /></div>
        <div><label class="field-label">${e(t('address'))}</label><textarea class="textarea co-field" id="co-address" rows="2">${e(p.address)}</textarea></div>
        <div class="row-gap">
          <div style="flex:1;"><label class="field-label">${e(t('village'))}</label><input class="input co-field" id="co-village" value="${e(p.village)}" /></div>
          <div style="flex:1;"><label class="field-label">${e(t('pincode'))}</label><input class="input co-field" id="co-pin" value="${e(p.pincode || State.deliverPin)}" maxlength="6" inputmode="numeric" /></div>
        </div>
        ${(p.pincode || State.deliverPin).length === 6 ? `<div style="color:var(--green);font-size:12.5px;font-weight:700;">✓ ${e(t('pinOk', { pin: p.pincode || State.deliverPin, d: State.settings.deliveryTime }))}</div>` : ''}
        <div><label class="field-label">${e(t('note'))}</label><input class="input co-field" id="co-note" value="${e(p.note)}" /></div>
      </div>

      <div class="card col-gap" style="margin-top:8px;border-radius:0;">
        <strong>Payment Method</strong>
        <label class="row-gap" style="padding:10px;border-radius:10px;background:${State.paymentMode === 'UPI' ? 'var(--blue-soft)' : '#f9fafb'};cursor:pointer;">
          <input type="radio" name="paymode" value="UPI" ${State.paymentMode === 'UPI' ? 'checked' : ''} />
          <div><strong>UPI / QR Code Payment</strong><div style="font-size:12px;color:var(--muted);">Scan shop QR directly + submit payer name & UTR</div></div>
        </label>
        <label class="row-gap" style="padding:10px;border-radius:10px;background:${State.paymentMode === 'COD' ? 'var(--blue-soft)' : '#f9fafb'};cursor:pointer;">
          <input type="radio" name="paymode" value="COD" ${State.paymentMode === 'COD' ? 'checked' : ''} />
          <div><strong>Cash on Delivery / Pay at Shop</strong><div style="font-size:12px;color:var(--muted);">Reserve live stock now & pay at delivery or shop</div></div>
        </label>
      </div>

      <div class="card col-gap" style="margin-top:8px;border-radius:0;">
        <strong style="color:var(--muted);font-size:13px;">${e(t('orderSummary'))}</strong>
        ${calc.items.map((ri) => `<div class="row-between" style="font-size:13.5px;"><span>${e(ri.product.name)}${ri.item.size ? ` (${e(ri.item.size)})` : ''} × ${ri.item.qty}</span><strong>${MB.formatMoney(ri.product.sellPrice * ri.item.qty)}</strong></div>`).join('')}
        <hr style="border:none;border-top:1px solid var(--line);" />
        ${renderPriceSummaryRows(calc)}
      </div>

      <div class="sticky-bar">
        <div style="flex:1;">
          <div style="font-size:20px;font-weight:900;">${MB.formatMoney(calc.total)}</div>
          <div style="font-size:12px;color:var(--blue);font-weight:700;">${e(t('totalAmount'))}</div>
        </div>
        <button class="btn btn-orange" id="btn-confirm-order" style="padding:14px 22px;">${e(t('placeOrder').toUpperCase())}</button>
      </div>`;
  }

  function renderPayment() {
    const o = State.activePayOrder;
    if (!o) { State.screen = 'ORDERS'; return renderOrders(); }
    const hiMode = State.lang === 'hi' || State.lang === 'hry';
    const paid = o.paymentStatus === 'paid';
    const claimed = o.paymentStatus === 'claimed';
    const rejected = o.paymentStatus === 'rejected';
    const hasCustomQr = !!State.settings.shopQrImage;
    const upiUrl = State.settings.upiId ? MB.WhatsAppHelper.buildUpiLink(State.settings.upiId, State.settings.shopName, o.grandTotal, o.orderCode) : '';

    return `
      <div class="stepper">
        <div class="step-item done"><span class="step-dot">✓</span>${e(t('stepAddress'))}</div>
        <div class="step-item done"><span class="step-dot">✓</span>${e(t('stepSummary'))}</div>
        <div class="step-item active"><span class="step-dot">3</span>${e(t('stepPayment'))}</div>
      </div>
      <div class="section-wrap">
        <div class="card col-gap" style="text-align:center;">
          <div style="font-size:44px;">${paid ? '✅' : rejected ? '⚠️' : '🎉'}</div>
          <h2 style="margin:0;">${e(t('orderPlaced'))}</h2>
          <div style="font-weight:800;color:var(--blue);">${e(t('orderNo'))}: ${e(o.orderCode)}</div>
          <div class="row-gap" style="justify-content:center;">${renderPaymentPill(o)} <span class="pill pill-blue">${e(o.status.toUpperCase())}</span></div>
          ${renderOrderTracker(o.status)}
          <button class="btn btn-wa btn-full" id="btn-send-order-wa">
            📲 ${hiMode ? 'ऑर्डर डिटेल्स + फोटो Shop WhatsApp पर भेजें' : 'Send Order Details + Photos on Shop WhatsApp'}
          </button>
        </div>

        ${!paid && o.paymentMode === 'UPI' ? `
          <div class="card col-gap" style="text-align:center;align-items:center;">
            <strong style="font-size:18px;">💳 ${e(t('payT'))}</strong>
            <div style="font-size:22px;font-weight:900;">${e(t('payAmount'))}: ${MB.formatMoney(o.grandTotal)}</div>
            ${hasCustomQr ? `
              <div style="color:var(--green);font-size:13px;font-weight:700;">${hiMode ? 'दुकान का QR स्कैन करके सीधे पेमेंट करें' : 'Scan shop QR to pay directly to owner'}</div>
              <img src="${e(State.settings.shopQrImage)}" style="width:220px;height:220px;object-fit:contain;border:1.5px solid var(--line);border-radius:12px;padding:8px;background:#fff;" />
            ` : ''}
            ${upiUrl ? `
              <a class="btn btn-green btn-full" href="${e(upiUrl)}">📱 ${e(t('payNow'))} • ${MB.formatMoney(o.grandTotal)}</a>
              ${!hasCustomQr ? `<div style="font-size:12.5px;color:var(--muted);">${e(t('scanQr'))}</div><canvas id="upi-qr-canvas" data-upi="${e(upiUrl)}" width="210" height="210" style="border:1px solid var(--line);border-radius:10px;padding:6px;background:#fff;"></canvas>` : ''}
            ` : (!hasCustomQr ? `<div style="font-size:12.5px;color:var(--muted);">${hiMode ? 'दुकान पर भी पेमेंट कर सकते हैं।' : 'Shop QR/UPI not set yet. Pay at shop.'}</div>` : '')}
          </div>

          <div class="card col-gap">
            <strong style="text-align:center;">✅ ${hiMode ? 'मैंने पेमेंट कर दी (डिटेल भरें)' : 'I Paid — Submit Payment Details'}</strong>
            ${claimed ? `<div style="background:var(--orange-soft);color:#c24e0a;padding:10px;border-radius:8px;font-size:13px;font-weight:700;text-align:center;">⏳ ${hiMode ? 'पेमेंट जाँच के लिए भेज दी गई' : 'Payment submitted for verification'}</div>` : ''}
            ${o.paymentScreenshot ? `<img src="${e(o.paymentScreenshot)}" style="width:170px;height:210px;object-fit:cover;border-radius:10px;margin:0 auto;" />` : ''}
            <input class="input" id="inp-pay-name" value="${e(o.paymentPayerName || o.name)}" placeholder="${hiMode ? 'किसके नाम से पेमेंट की (Payer Name)' : 'Who paid? (Payer Name)'}" />
            <input class="input" id="inp-pay-utr" value="${e(o.paymentUtr || '')}" placeholder="${hiMode ? 'UTR / Ref No. (12 अंक)' : 'UPI / UTR Ref No.'}" />
            <div class="row-gap">
              <label class="btn btn-blue" style="flex:1;cursor:pointer;">📷 ${e(t('uploadShot'))}<input type="file" accept="image/*" id="inp-pay-shot" hidden /></label>
              <button class="btn btn-green" id="btn-submit-pay-claim" style="flex:1;">${hiMode ? 'मैंने पेमेंट की ✓' : 'I Paid ✓'}</button>
            </div>
          </div>

          ${(!State.showPaymentIssueHelp && !rejected) ? `
            <button id="btn-toggle-pay-issue" style="color:#b45309;font-size:12.5px;font-weight:700;padding:6px;">
              ⚠️ ${hiMode ? 'पेमेंट में कोई दिक्कत आ रही है? स्क्रीनशॉट WhatsApp पर भेजें' : 'Payment issue? Send screenshot on WhatsApp'}
            </button>` : `
            <div class="card col-gap" style="background:${rejected ? 'var(--red-soft)' : '#fff7ed'};border:1.5px solid ${rejected ? 'var(--red)' : '#f59e0b'};text-align:center;">
              <strong style="color:${rejected ? 'var(--red)' : '#9a3412'};">⚠️ ${hiMode ? 'पेमेंट से जुड़ी दिक्कत के लिए WhatsApp करें' : 'WhatsApp Support for Payment Issues'}</strong>
              <button class="btn btn-wa btn-full" id="btn-pay-issue-wa">💬 ${hiMode ? 'स्क्रीनशॉट WhatsApp पर भेजें' : 'Send Screenshot on WhatsApp'}</button>
            </div>`}
        ` : ''}

        <div class="card col-gap">
          <strong>${e(t('orderSummary'))}</strong>
          ${(o.items || []).map((it) => `<div class="row-between" style="font-size:13.5px;"><span>${e(it.name)}${it.size ? ` (${e(it.size)})` : ''} × ${it.qty}</span><strong>${it.price === 0 ? e(t('free')) : MB.formatMoney(it.price * it.qty)}</strong></div>`).join('')}
          <hr style="border:none;border-top:1px solid var(--line);" />
          <div class="row-between" style="font-weight:900;"><span>${e(t('totalPay'))}</span><span>${MB.formatMoney(o.grandTotal)}</span></div>
          <button class="btn btn-blue btn-full" data-nav="ORDERS">${e(t('viewOrders'))}</button>
          <button class="btn btn-outline btn-full" data-nav="HOME">${e(t('keepShopping'))}</button>
        </div>
      </div>`;
  }

  function renderOrders() {
    const hiMode = State.lang === 'hi' || State.lang === 'hry';
    const list = State.orderFilterPhone ? State.orders.filter((o) => MB.cleanPhone(o.phone) === State.orderFilterPhone) : State.orders;
    return `<div class="section-wrap">
      <div class="card" style="padding:14px;"><strong style="font-size:19px;">📦 ${e(t('myOrders'))}</strong></div>
      <div class="card col-gap">
        <strong style="font-size:17px;">🔍 ${e(t('trackT'))}</strong>
        <div style="font-size:12.5px;color:var(--muted);">${hiMode ? 'मोबाइल नंबर डालकर ऑर्डर देखें। दूसरे फ़ोन के ऑर्डर के लिए ऑर्डर नंबर भी जोड़ें।' : 'Enter your mobile number to view your orders. Add order code for another device.'}</div>
        <input class="input" id="inp-track-phone" value="${e(State.profile.phone)}" placeholder="${e(t('mobile'))} *" maxlength="10" />
        <input class="input" id="inp-track-code" placeholder="${e(t('orderNo'))} (Optional)" style="text-transform:uppercase;" />
        <button class="btn btn-blue btn-full" id="btn-track-order">${e(t('trackBtn'))}</button>
      </div>
      ${State.orderFilterPhone ? `<div class="card row-between" style="background:var(--blue-soft);">
        <strong style="color:var(--blue-dark);font-size:13px;">📱 ${e(State.orderFilterPhone)} • ${list.length} order(s)</strong>
        <button id="btn-clear-order-filter" style="color:var(--blue);font-weight:800;font-size:12.5px;">Show all</button>
      </div>` : ''}
      ${list.length === 0 ? `<div class="card" style="text-align:center;padding:28px;">
        <div style="font-size:48px;">📦</div>
        <div style="font-weight:800;font-size:17px;margin-top:6px;">${e(t('ordersEmpty'))}</div>
        <div style="color:var(--muted);font-size:13px;margin-top:4px;">${e(t('ordersEmptyP'))}</div>
      </div>` : list.map((o) => `
        <div class="card col-gap" style="${State.focusOrderCode === o.orderCode ? 'border:2px solid var(--blue);' : ''}">
          <div class="row-between"><strong>${e(o.orderCode)}</strong><div class="row-gap">${renderPaymentPill(o)}<span class="pill pill-blue">${e(o.status.toUpperCase())}</span></div></div>
          ${renderOrderTracker(o.status)}
          <div style="font-size:12px;color:var(--muted);">📍 ${e([o.name, o.phone, o.address, o.village, o.pincode].filter(Boolean).join(', '))}</div>
          ${(o.items || []).map((it) => `<div class="row-between" style="font-size:13px;"><span>${e(it.name)}${it.size ? ` (${e(it.size)})` : ''} × ${it.qty}</span><strong>${MB.formatMoney(it.price * it.qty)}</strong></div>`).join('')}
          <div class="row-between" style="border-top:1px solid #f0f0f0;padding-top:6px;"><strong>${e(t('totalPay'))}</strong><strong>${MB.formatMoney(o.grandTotal)}</strong></div>
          <div class="row-gap">
            ${o.paymentStatus !== 'paid' && o.status !== 'cancelled' ? `<button class="btn btn-green" style="flex:1;" data-open-pay="${e(o.orderCode)}">💳 ${e(t('payNow'))}</button>` : ''}
            <button class="btn btn-wa" style="padding:10px 12px;" data-wa-order="${e(o.orderCode)}">📲 WhatsApp</button>
            ${['new', 'confirmed'].includes(o.status) ? `<button class="btn btn-outline" style="color:var(--red);" data-cancel-order="${e(o.orderCode)}">${e(t('cancelOrder'))}</button>` : ''}
          </div>
        </div>`).join('')}
    </div>`;
  }

  function renderWishlist() {
    const list = Object.keys(State.wishlist).map((id) => State.products.find((p) => p.id === Number(id))).filter(Boolean);
    return `<div class="section-wrap">
      <div class="card row-gap" style="padding:8px;">
        <button class="icon-btn" data-nav="HOME">←</button>
        <strong style="font-size:18px;">❤️ ${e(t('myWishlist'))} (${list.length})</strong>
      </div>
      ${list.length === 0 ? `<div class="card" style="text-align:center;padding:32px;">
        <div style="font-size:50px;">🤍</div><strong>${e(t('wishlistEmpty'))}</strong>
        <div style="color:var(--muted);font-size:13px;margin:6px 0 14px;">${e(t('wishlistEmptyP'))}</div>
        <button class="btn btn-blue" data-nav="HOME">${e(t('shopNow'))}</button>
      </div>` : `<div class="prod-grid">${list.map(renderProductCard).join('')}</div>`}
    </div>`;
  }

  function renderNotifications() {
    const list = buildNotifications();
    return `<div class="section-wrap">
      <div class="card row-gap" style="padding:8px;">
        <button class="icon-btn" data-nav="HOME">←</button>
        <strong style="font-size:18px;">🔔 ${e(t('notifications'))}</strong>
      </div>
      ${list.length === 0 ? `<div class="card" style="text-align:center;padding:32px;">
        <div style="font-size:50px;">🔔</div><strong>${e(t('notifEmpty'))}</strong>
        <div style="color:var(--muted);font-size:13px;margin-top:4px;">${e(t('notifEmptyP'))}</div>
      </div>` : list.map((n) => `
        <div class="card row-gap" style="align-items:flex-start;">
          <span style="font-size:24px;">${n.icon}</span>
          <div style="flex:1;" class="col-gap">
            <strong>${e(n.title)}</strong>
            <div style="font-size:13px;color:var(--muted);">${e(n.body)}</div>
            <div class="row-gap">
              <button class="btn btn-blue" style="padding:6px 12px;font-size:12px;" ${n.orderCode ? 'data-nav="ORDERS"' : n.productId ? `data-open-prod="${n.productId}"` : 'data-nav="HOME"'}>${e(t('see'))}</button>
              ${n.priceDropKey ? `<button class="btn btn-outline" style="padding:6px 12px;font-size:12px;" data-ack-drop="${n.priceDropKey}">${e(t('okNoted'))}</button>` : ''}
            </div>
          </div>
        </div>`).join('')}
    </div>`;
  }

  function renderSupport() {
    if (!State.supportStarted) {
      return `<div class="wa-shell">
        <div class="wa-header">
          <img class="wa-avatar" src="${MB.GOLU_AVATAR_SVG}" alt="Golu" />
          <div><div style="font-weight:800;">Golu • Mini Bazaar</div><div style="font-size:12px;opacity:0.85;">Online • Instant Reply</div></div>
        </div>
        <div class="section-wrap" style="overflow-y:auto;">
          <div class="card col-gap">
            <div class="row-gap"><img src="${MB.GOLU_AVATAR_SVG}" style="width:52px;height:52px;border-radius:50%;" /><div><strong>नमस्ते! मैं गोलू हूँ 👋</strong><div style="font-size:12px;color:var(--muted);">${e(t('supportIntro'))}</div></div></div>
            <input class="input" id="inp-sup-name" value="${e(State.supportName || State.profile.name)}" placeholder="${e(t('yourName'))}" />
            <input class="input" id="inp-sup-phone" value="${e(State.supportPhone || State.profile.phone)}" placeholder="${e(t('mobile'))}" maxlength="10" />
            <button class="btn btn-full" style="background:var(--wa-teal);color:#fff;" id="btn-sup-start">💬 ${e(t('startChat'))}</button>
          </div>
        </div>
      </div>`;
    }

    const chips = [t('askPrice'), t('askSize'), t('askDelivery'), t('askOrder'), t('askPay'), t('askOffer'), 'Shirt + Jeans pair?'];
    const msgs = [{ id: 'welcome', sender: 'golu', text: t('chatHello'), photo: '', createdAt: '', recommendedProductIds: [] }, ...State.supportMessages];

    return `<div class="wa-shell">
      <div class="wa-header">
        <img class="wa-avatar" src="${MB.GOLU_AVATAR_SVG}" alt="Golu" />
        <div style="flex:1;"><div style="font-weight:800;">Golu • Mini Bazaar</div><div style="font-size:12px;opacity:0.85;">${State.goluTyping ? 'typing...' : 'online • instant helper'}</div></div>
        <button class="icon-btn" id="btn-sup-refresh" style="color:#fff;">🔄</button>
      </div>
      ${State.supportLocalOnly ? `<div style="background:#fff8dc;color:#5d4037;font-size:11.5px;padding:6px 12px;">${e(MB.localChatNote(State.lang))}</div>` : ''}
      <div class="wa-messages" id="wa-msg-list">
        ${msgs.map((m) => {
          const isMe = m.sender === 'customer';
          const clean = (m.text || '').replace(/^🤖\s*[^:\n]{1,25}:\s*/, '').replace(/\*\*/g, '');
          const recs = (m.recommendedProductIds || []).map((id) => State.products.find((p) => p.id === id)).filter(Boolean);
          return `<div class="wa-bubble ${isMe ? 'me' : 'them'}">
            ${!isMe ? `<div style="font-size:11px;font-weight:800;color:var(--wa-teal);">${m.sender === 'owner' ? '🏪 Shop Owner' : 'Golu'}</div>` : ''}
            ${clean ? `<div style="white-space:pre-line;">${e(clean)}</div>` : ''}
            ${m.photo ? `<img src="${e(m.photo)}" style="width:180px;border-radius:8px;margin-top:6px;" />` : ''}
            <div style="font-size:10px;color:var(--muted);text-align:right;margin-top:2px;">${isMe ? '<span style="color:var(--wa-tick);">✓✓</span>' : ''}</div>
          </div>
          ${recs.length ? `<div class="horiz-row" style="padding:2px 0;">${recs.map((p) => `
            <div class="card row-gap" data-open-prod="${p.id}" style="width:155px;padding:6px;flex-shrink:0;cursor:pointer;">
              <div style="width:44px;height:52px;border-radius:6px;overflow:hidden;">${renderPhotoHtml(p.photos?.[0], p.category)}</div>
              <div style="min-width:0;flex:1;"><div style="font-size:12px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${e(p.name)}</div><div style="font-size:12.5px;font-weight:900;color:var(--green);">${MB.formatMoney(p.sellPrice)}</div></div>
            </div>`).join('')}</div>` : ''}`;
        }).join('')}
        ${State.goluTyping ? `<div class="wa-bubble them" style="color:var(--wa-teal);font-weight:700;">Golu is typing…</div>` : ''}
      </div>
      <div class="wa-chips">${chips.map((c) => `<button class="wa-chip" data-wa-chip="${e(c)}">${e(c)}</button>`).join('')}</div>
      <div class="wa-input-bar">
        <div class="wa-input-pill">
          <input id="inp-wa-chat" placeholder="${e(t('chatPh'))}" />
          <label style="cursor:pointer;font-size:19px;">📎<input type="file" accept="image/*" id="inp-wa-photo" hidden /></label>
        </div>
        <button class="wa-send-btn" id="btn-wa-send">➤</button>
      </div>
    </div>`;
  }

  // ---- Owner Panel ----
  function renderOwnerPanel() {
    if (!State.ownerAuth) {
      const configured = MB.Security.isConfigured();
      const hasPin = MB.Security.hasPin();
      const savedUser = MB.Security.getUsername();
      return `<div style="min-height:100vh;background:linear-gradient(180deg,var(--owner-orange-dark),var(--owner-orange),var(--owner-bg));padding:16px;">
        <div class="row-gap" style="color:#fff;margin-bottom:20px;">
          <button class="icon-btn" id="btn-exit-owner" style="color:#fff;">←</button>
          <strong>Customer Shop</strong>
        </div>
        <div class="card col-gap" style="padding:22px;border-radius:24px;text-align:center;">
          <div style="width:60px;height:60px;border-radius:50%;background:var(--owner-orange-soft);margin:0 auto;display:flex;align-items:center;justify-content:center;font-size:28px;">🛡️</div>
          <h2 style="margin:4px 0 0;">${configured ? 'MINI BAZAAR OWNER' : 'Owner Security Setup'}</h2>
          <div style="font-size:12px;color:var(--muted);">${configured ? 'PBKDF2 एन्क्रिप्टेड लॉक • 5 गलत प्रयास पर ऑटो लॉकआउट' : 'पहली बार अपना Username, मजबूत Password और Quick PIN सेट करें।'}</div>
          ${configured && hasPin ? `<div class="row-gap" style="justify-content:center;">
            <button class="f-chip ${State.ownerPinLoginMode ? 'active' : ''}" id="btn-mode-pin">Quick PIN</button>
            <button class="f-chip ${!State.ownerPinLoginMode ? 'active' : ''}" id="btn-mode-pass">Password</button>
          </div>` : ''}
          ${configured && State.ownerPinLoginMode ? `
            <input class="input" type="password" id="inp-own-pin" placeholder="Owner PIN" inputmode="numeric" maxlength="8" />
            <button class="btn btn-owner btn-full" id="btn-own-login">अनलॉक करें 🔓</button>
          ` : `
            <input class="input" id="inp-own-user" value="${e(savedUser)}" placeholder="Username (e.g. ravinderbangrwa0@gmail)" />
            <input class="input" type="password" id="inp-own-pass" placeholder="Password (min 6 chars)" />
            ${!configured ? `<input class="input" type="password" id="inp-own-setup-pin" placeholder="Quick PIN (4–8 digits, optional)" inputmode="numeric" maxlength="8" />` : ''}
            <button class="btn btn-owner btn-full" id="btn-own-login">${configured ? 'लॉगिन करें' : 'सेटअप पूरा करें ✓'}</button>
          `}
          ${State.ownerAuthError ? `<div style="color:var(--red);font-size:12.5px;font-weight:800;">${e(State.ownerAuthError)}</div>` : ''}
        </div>
      </div>`;
    }

    if (State.ownerTab === 'JARVIS') return renderJarvisCoreScreen();

    const pendingOrders = State.orders.filter((o) => o.status === 'new' || o.paymentStatus === 'claimed').length;
    const tabs = [
      ['DASHBOARD', '🏠 Home'], ['JARVIS', '🎙️ J.A.R.V.I.S.'], ['GROWTH', '📈 Growth'],
      ['PRODUCTS', '👕 Stock'], ['SALES', '🧾 Bill'], ['KHATA', '📒 Khata'],
      ['OFFERS', '🏷️ Offers'], ['ORDERS', pendingOrders ? `📦 Orders (${pendingOrders})` : '📦 Orders'],
      ['REPORTS', '📊 Reports'], ['SETTINGS', '⚙️ Settings']
    ];
    return `
      <div class="owner-topbar">
        <button class="icon-btn" id="btn-exit-owner" style="color:#fff;">←</button>
        <div style="flex:1;"><div style="font-weight:900;font-size:17px;">MINI BAZAAR</div><div style="font-size:11.5px;opacity:0.9;">Owner • ${e(MB.Security.getUsername() || 'Local')}</div></div>
        <button class="btn" id="btn-own-lock" style="background:rgba(255,255,255,0.2);color:#fff;padding:7px 11px;font-size:12px;">🔒 Lock</button>
      </div>
      <div class="owner-tabs">
        ${tabs.map(([id, lbl]) => `<button class="owner-tab ${State.ownerTab === id ? 'active' : ''}" data-own-tab="${id}">${e(lbl)}</button>`).join('')}
      </div>
      <div class="section-wrap" style="padding-bottom:30px;">
        ${renderOwnerTabBody()}
      </div>`;
  }

  function renderOwnerTabBody() {
    const r = getOwnerReport();
    if (State.ownerTab === 'DASHBOARD') {
      const low = State.products.filter((p) => p.qty <= 3);
      return `
        <div class="card row-gap" data-own-tab="JARVIS" style="background:linear-gradient(90deg,#020814,#06253a,#0891b2);color:#fff;cursor:pointer;">
          <div style="width:46px;height:46px;border-radius:50%;background:rgba(34,211,238,0.2);display:flex;align-items:center;justify-content:center;font-size:24px;">🌀</div>
          <div style="flex:1;"><strong style="color:#67e8f9;">J.A.R.V.I.S. • Offline Core</strong><div style="font-size:11.5px;opacity:0.85;">बोलकर बात करें • मेमोरी • App Doctor • बिना API Key</div></div>
          <span class="pill" style="background:#22d3ee;color:#020814;">OPEN</span>
        </div>
        <div class="kpi-grid">
          <div class="kpi-card" data-own-tab="PRODUCTS"><div style="font-size:22px;">👕</div><div style="font-size:12px;color:var(--muted);font-weight:700;">प्रोडक्ट</div><div style="font-size:21px;font-weight:900;color:var(--owner-orange-dark);">${State.products.length}</div><div style="font-size:11px;color:var(--muted);">${r.totalStockPieces} पीस</div></div>
          <div class="kpi-card" data-own-tab="SALES"><div style="font-size:22px;">💰</div><div style="font-size:12px;color:var(--muted);font-weight:700;">आज की बिक्री</div><div style="font-size:21px;font-weight:900;color:var(--owner-emerald);">${MB.formatMoney(r.todaySales)}</div><div style="font-size:11px;color:var(--muted);">लाभ ${MB.formatMoney(r.todayProfit)}</div></div>
          <div class="kpi-card" data-own-tab="KHATA"><div style="font-size:22px;">🧾</div><div style="font-size:12px;color:var(--muted);font-weight:700;">लेना (Udhaar)</div><div style="font-size:21px;font-weight:900;color:var(--blue-dark);">${MB.formatMoney(r.udhaarToReceive)}</div><div style="font-size:11px;color:var(--muted);">देना ${MB.formatMoney(r.udhaarToPay)}</div></div>
          <div class="kpi-card" data-own-tab="REPORTS"><div style="font-size:22px;">📈</div><div style="font-size:12px;color:var(--muted);font-weight:700;">नेट मुनाफा</div><div style="font-size:21px;font-weight:900;color:#7e22ce;">${MB.formatMoney(r.netProfit)}</div><div style="font-size:11px;color:var(--muted);">खर्च ${MB.formatMoney(r.totalExpenses)}</div></div>
        </div>
        <div class="card col-gap">
          <strong>⚡ Quick Actions</strong>
          <div class="quick-actions">
            <button class="qa-tile" data-own-tab="PRODUCTS">➕<br/>नया स्टॉक</button>
            <button class="qa-tile" data-own-tab="SALES" style="background:var(--green-soft);color:var(--owner-emerald);">🧾<br/>बिल बनाएँ</button>
            <button class="qa-tile" data-own-tab="KHATA" style="background:var(--blue-soft);color:var(--blue-dark);">📒<br/>खाता</button>
            <button class="qa-tile" data-own-tab="OFFERS" style="background:#fdf2f8;color:#db2777;">🏷️<br/>ऑफ़र</button>
          </div>
        </div>
        <div class="card col-gap">
          <strong>⚠️ कम स्टॉक अलर्ट (${low.length})</strong>
          ${low.length === 0 ? '<div style="color:var(--green);font-size:13px;">✅ सभी प्रोडक्ट में पर्याप्त स्टॉक है।</div>' : low.slice(0, 6).map((p) => `
            <div class="row-gap" style="background:var(--red-soft);padding:8px;border-radius:10px;">
              <div style="width:42px;height:42px;border-radius:8px;overflow:hidden;">${renderPhotoHtml(p.photos?.[0], p.category)}</div>
              <div style="flex:1;"><strong>${e(p.name)}</strong><div style="color:var(--red);font-size:12px;font-weight:700;">${p.qty} पीस बाकी</div></div>
              <button class="btn btn-owner" style="padding:6px 10px;font-size:12px;" data-quick-stock="${p.id}:5">+5</button>
            </div>`).join('')}
        </div>
        <div class="card col-gap">
          <strong>🤖 AI दुकान सहायक (फ्री)</strong>
          <div class="row-gap">
            <input class="input" id="inp-own-ai" placeholder="जैसे: कम स्टॉक / मुनाफा / खर्च" style="flex:1;" />
            <button class="btn btn-blue" id="btn-own-ai-ask">पूछें</button>
          </div>
          ${State.ownerAiAnswer ? `<div style="background:var(--blue-soft);padding:10px;border-radius:10px;font-size:13.5px;font-weight:700;">${e(State.ownerAiAnswer)}</div>` : ''}
        </div>`;
    }

    if (State.ownerTab === 'PRODUCTS') {
      const ep = State.ownerEditingProduct;
      const previewUrl = State.ownerPickedPhoto || ep?.photos?.[0] || '';
      return `
        <div class="card col-gap">
          <strong>${ep ? '✏️ कपड़ा बदलें' : '➕ नया कपड़ा जोड़ें (फोटो के साथ)'}</strong>
          <div class="row-gap">
            <label style="width:74px;height:74px;border-radius:12px;background:var(--owner-orange-soft);display:flex;align-items:center;justify-content:center;overflow:hidden;cursor:pointer;flex-shrink:0;">
              ${previewUrl ? `<img src="${e(previewUrl)}" style="width:100%;height:100%;object-fit:cover;" />` : '📷'}
              <input type="file" accept="image/*" id="inp-prod-photo" hidden />
            </label>
            <div class="col-gap" style="flex:1;">
              <input class="input" id="inp-p-name" value="${e(ep?.name || '')}" placeholder="नाम *" />
              <select class="select" id="inp-p-cat">
                ${['Shirt','Jeans','T-Shirt','Lower','Hoodie','Jacket','Kurta','Shoes','Cap','Kids','Other'].map((c) => `<option value="${c}" ${ep?.category === c ? 'selected' : ''}>${MB.catEmoji(c)} ${c}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="row-gap">
            <input class="input" id="inp-p-cost" value="${ep ? ep.costPrice : ''}" placeholder="खरीद ₹" type="number" />
            <input class="input" id="inp-p-mrp" value="${ep ? ep.mrp : ''}" placeholder="MRP ₹" type="number" />
            <input class="input" id="inp-p-sell" value="${ep ? ep.sellPrice : ''}" placeholder="बिक्री ₹ *" type="number" />
          </div>
          <div class="row-gap">
            <input class="input" id="inp-p-qty" value="${ep ? ep.qty : '10'}" placeholder="स्टॉक पीस" type="number" style="flex:1;" />
            <input class="input" id="inp-p-sizes" value="${e(ep ? (ep.sizes || []).map((s) => s.size).join(', ') : 'M, L, XL')}" placeholder="साइज (M, L, XL)" style="flex:1.4;" />
          </div>
          <div class="row-gap">
            <input class="input" id="inp-p-color" value="${e(ep?.color || '')}" placeholder="रंग" />
            <input class="input" id="inp-p-sku" value="${e(ep?.sku || '')}" placeholder="SKU" />
            <input class="input" id="inp-p-gst" value="${ep ? ep.gstPercent : '5'}" placeholder="GST %" type="number" style="max-width:80px;" />
          </div>
          <div class="row-gap">
            <label class="row-gap"><input type="checkbox" id="chk-p-trend" ${ep?.trending ? 'checked' : ''} /> 🔥 Trending</label>
            <label class="row-gap"><input type="checkbox" id="chk-p-feat" ${ep?.featured ? 'checked' : ''} /> ⭐ Featured</label>
          </div>
          <div class="row-gap">
            <button class="btn btn-owner" style="flex:1;" id="btn-save-product">सेव करें ✓</button>
            <button class="btn btn-outline" id="btn-clear-product">साफ</button>
          </div>
        </div>
        <strong style="font-size:16px;">📦 लाइव स्टॉक (${State.products.length})</strong>
        ${State.products.map((p) => `
          <div class="card row-gap">
            <div style="width:54px;height:54px;border-radius:10px;overflow:hidden;flex-shrink:0;">${renderPhotoHtml(p.photos?.[0], p.category)}</div>
            <div style="flex:1;min-width:0;">
              <div style="font-weight:800;">${e(p.name)}</div>
              <div style="font-size:12px;color:var(--muted);">खरीद ${MB.formatMoney(p.costPrice)} • बिक्री ${MB.formatMoney(p.sellPrice)}</div>
              <div class="row-gap" style="margin-top:4px;">
                <button class="btn btn-outline" style="padding:3px 9px;" data-quick-stock="${p.id}:-1">−</button>
                <strong style="color:${p.qty <= 3 ? 'var(--red)' : 'var(--owner-emerald)'};">${p.qty} पीस</strong>
                <button class="btn btn-outline" style="padding:3px 9px;" data-quick-stock="${p.id}:1">+</button>
              </div>
            </div>
            <button class="icon-btn" data-edit-prod="${p.id}">✏️</button>
            <button class="icon-btn" data-del-prod="${p.id}">🗑️</button>
          </div>`).join('')}`;
    }

    if (State.ownerTab === 'SALES') {
      const sales = MB.Storage.getSales(), purchases = MB.Storage.getPurchases(), expenses = MB.Storage.getExpenses();
      return `
        <div class="row-gap">
          <button class="f-chip ${State.ownerSalesMode === 0 ? 'active' : ''}" data-sales-mode="0">🧾 बिक्री/बिल</button>
          <button class="f-chip ${State.ownerSalesMode === 1 ? 'active' : ''}" data-sales-mode="1">📥 खरीद</button>
          <button class="f-chip ${State.ownerSalesMode === 2 ? 'active' : ''}" data-sales-mode="2">💸 खर्च</button>
        </div>
        ${State.ownerSalesMode === 0 ? `
          <div class="card col-gap">
            <strong>🧾 नया GST बिल / बिक्री दर्ज करें</strong>
            <select class="select" id="sel-sale-prod">${State.products.map((p) => `<option value="${p.id}">${e(p.name)} — ${MB.formatMoney(p.sellPrice)} (${p.qty} left)</option>`).join('')}</select>
            <div class="row-gap"><input class="input" id="inp-s-qty" value="1" type="number" placeholder="पीस" /><input class="input" id="inp-s-price" type="number" placeholder="रेट ₹ (खाली = Sell Price)" /></div>
            <select class="select" id="sel-s-pay"><option value="Cash">Cash</option><option value="UPI">UPI</option><option value="Udhaar">Udhaar (Auto Khata)</option></select>
            <div class="row-gap"><input class="input" id="inp-s-cname" placeholder="ग्राहक नाम" /><input class="input" id="inp-s-cphone" placeholder="मोबाइल" maxlength="10" /></div>
            <button class="btn btn-green btn-full" id="btn-rec-sale">बिक्री सेव करें & स्टॉक घटाएँ ✓</button>
          </div>
          ${sales.map((s) => `<div class="card row-gap">
            <div style="flex:1;"><strong>${e(s.productName)} × ${s.qty} — ${MB.formatMoney(s.total)}</strong><div style="font-size:12px;color:var(--muted);">${e(s.billNo)} • ${e(s.paymentMode)} • लाभ ${MB.formatMoney(s.total - s.unitCost * s.qty)}</div></div>
            <button class="icon-btn" data-view-bill="${s.id}" title="Print/View GST Bill">🧾</button>
            <button class="icon-btn" data-wa-bill="${s.id}" title="WhatsApp Bill">📲</button>
            <button class="icon-btn" data-del-sale="${s.id}">🗑️</button>
          </div>`).join('')}
        ` : State.ownerSalesMode === 1 ? `
          <div class="card col-gap">
            <strong>📥 माल खरीद (Purchase Entry)</strong>
            <select class="select" id="sel-pur-prod">${State.products.map((p) => `<option value="${p.id}">${e(p.name)}</option>`).join('')}</select>
            <input class="input" id="inp-pu-sup" placeholder="सप्लायर का नाम" />
            <div class="row-gap"><input class="input" id="inp-pu-qty" value="10" type="number" placeholder="पीस" /><input class="input" id="inp-pu-cost" type="number" placeholder="खरीद रेट ₹" /></div>
            <select class="select" id="sel-pu-pay"><option value="Cash">Cash</option><option value="UPI">UPI</option><option value="Udhaar">Udhaar</option></select>
            <button class="btn btn-blue btn-full" id="btn-rec-pur">खरीद सेव करें & स्टॉक बढ़ाएँ ✓</button>
          </div>
          ${purchases.map((pu) => `<div class="card"><strong>${e(pu.productName)} × ${pu.qty} — ${MB.formatMoney(pu.total)}</strong><div style="font-size:12px;color:var(--muted);">${e(pu.supplierName)} • ${e(pu.paymentMode)}</div></div>`).join('')}
        ` : `
          <div class="card col-gap">
            <strong>💸 नया खर्च दर्ज करें</strong>
            <input class="input" id="inp-ex-title" placeholder="खर्च का कारण (Rent, Electricity, Packaging)" />
            <input class="input" id="inp-ex-amt" type="number" placeholder="रकम ₹" />
            <button class="btn btn-owner btn-full" id="btn-rec-exp">खर्च सेव करें ✓</button>
          </div>
          ${expenses.map((ex) => `<div class="card row-between"><div><strong>${e(ex.title)} — ${MB.formatMoney(ex.amount)}</strong><div style="font-size:12px;color:var(--muted);">${e(ex.category)}</div></div><button class="icon-btn" data-del-exp="${ex.id}">🗑️</button></div>`).join('')}
        `}`;
    }

    if (State.ownerTab === 'KHATA') {
      const parties = MB.Storage.getParties();
      return `
        <div class="row-gap">
          <div class="card" style="flex:1;background:var(--green-soft);"><div style="font-size:11.5px;font-weight:700;color:var(--owner-emerald);">आपको मिलेंगे</div><div style="font-size:20px;font-weight:900;color:var(--owner-emerald);">${MB.formatMoney(r.udhaarToReceive)}</div></div>
          <div class="card" style="flex:1;background:var(--red-soft);"><div style="font-size:11.5px;font-weight:700;color:var(--red);">आपको देने हैं</div><div style="font-size:20px;font-weight:900;color:var(--red);">${MB.formatMoney(r.udhaarToPay)}</div></div>
        </div>
        <div class="card col-gap">
          <strong>➕ नई पार्टी / ग्राहक खाता</strong>
          <div class="row-gap"><input class="input" id="inp-kh-name" placeholder="नाम" /><input class="input" id="inp-kh-phone" placeholder="मोबाइल" maxlength="10" /></div>
          <div class="row-gap">
            <select class="select" id="sel-kh-type" style="flex:1;"><option value="customer">ग्राहक</option><option value="supplier">सप्लायर</option></select>
            <button class="btn btn-owner" id="btn-add-party">जोड़ें</button>
          </div>
        </div>
        ${parties.map((pt) => `<div class="card row-gap" data-open-party="${pt.id}" style="cursor:pointer;">
          <div style="flex:1;"><strong>${e(pt.name)}</strong><div style="font-size:12px;color:var(--muted);">${e(pt.type.toUpperCase())}${pt.phone ? ' • ' + e(pt.phone) : ''}</div></div>
          <div style="text-align:right;"><strong style="color:${pt.balance >= 0 ? 'var(--owner-emerald)' : 'var(--red)'};">${MB.formatMoney(Math.abs(pt.balance))}</strong><div style="font-size:11px;color:var(--muted);">${pt.balance >= 0 ? 'लेना है' : 'देना है'}</div></div>
          ${pt.phone.length === 10 ? `<button class="icon-btn" data-wa-party="${pt.id}" title="WhatsApp Reminder">💬</button><a class="icon-btn" href="tel:+91${e(pt.phone)}" onclick="event.stopPropagation()">📞</a>` : ''}
        </div>`).join('')}`;
    }

    if (State.ownerTab === 'OFFERS') {
      return `
        <div class="card col-gap">
          <strong>⏰ लाइव सेल टाइमर (Flash Sale Timer)</strong>
          <input class="input" id="inp-sale-name" value="${e(State.settings.saleName)}" placeholder="सेल नाम (e.g. Weekend Dhamaka)" />
          <input class="input" id="inp-sale-hrs" value="24" type="number" placeholder="कितने घंटे चलाएँ" />
          <div class="row-gap">
            <button class="btn btn-red" style="flex:1;" id="btn-start-sale-timer">टाइमर शुरू करें 🔥</button>
            <button class="btn btn-outline" id="btn-stop-sale-timer">रोकें</button>
          </div>
        </div>
        <div class="card col-gap">
          <strong>🎁 नया ऑफ़र बनाएँ</strong>
          <input class="input" id="inp-of-title" placeholder="ऑफ़र नाम (e.g. Buy 2 Get 1)" />
          <input class="input" id="inp-of-sub" placeholder="विवरण" />
          <div class="row-gap">
            <select class="select" id="sel-of-kind" style="flex:1;"><option value="b2g1">B2G1</option><option value="percent">% Off</option><option value="flat">₹ Off</option></select>
            <input class="input" id="inp-of-val" value="10" type="number" placeholder="वैल्यू" style="flex:1;" />
          </div>
          <button class="btn btn-owner btn-full" id="btn-add-offer">ऑफ़र लाइव करें ✓</button>
        </div>
        ${State.offers.map((o) => `<div class="card row-between">
          <div><strong>${e(o.title)}</strong><div style="font-size:12px;color:var(--muted);">${e(o.kind.toUpperCase())} • ${o.value}</div></div>
          <div class="row-gap"><button class="icon-btn" data-wa-offer="${o.id}">💬</button><button class="icon-btn" data-del-offer="${o.id}">🗑️</button></div>
        </div>`).join('')}
        <div class="card col-gap">
          <strong>🎟️ कूपन कोड बनाएँ</strong>
          <input class="input" id="inp-cp-code" placeholder="कोड (e.g. DIWALI100)" style="text-transform:uppercase;" />
          <div class="row-gap"><input class="input" id="inp-cp-val" value="100" type="number" placeholder="छूट" /><input class="input" id="inp-cp-min" value="500" type="number" placeholder="Min Order ₹" /></div>
          <select class="select" id="sel-cp-kind"><option value="flat">Flat ₹</option><option value="percent">% Off</option></select>
          <button class="btn btn-blue btn-full" id="btn-add-coupon">कूपन सेव करें ✓</button>
        </div>
        ${State.coupons.map((c) => `<div class="card row-between">
          <div><strong style="color:var(--blue);">${e(c.code)}</strong><div style="font-size:12px;color:var(--muted);">${e(c.kind)} ${c.value} • Min ${MB.formatMoney(c.minOrder)}</div></div>
          <button class="icon-btn" data-del-coupon="${e(c.code)}">🗑️</button>
        </div>`).join('')}`;
    }

    if (State.ownerTab === 'ORDERS') {
      return `
        <strong style="font-size:17px;">📦 ऑनलाइन ऑर्डर व पेमेंट जाँच (${State.orders.length})</strong>
        ${State.orders.length === 0 ? '<div class="card" style="color:var(--muted);">अभी कोई ऑर्डर नहीं आया है।</div>' : State.orders.map((o) => `
          <div class="card col-gap" style="border:${o.paymentStatus === 'claimed' ? '1.5px solid #f59e0b' : o.paymentStatus === 'rejected' ? '1.5px solid var(--red)' : 'none'};">
            <div class="row-between"><strong>${e(o.orderCode)}</strong><strong style="color:var(--owner-emerald);">${MB.formatMoney(o.grandTotal)}</strong></div>
            <div style="font-size:13px;font-weight:700;">${e(o.name)} • ${e(o.phone)}</div>
            <div style="font-size:12px;color:var(--muted);">${e([o.address, o.village, o.pincode].filter(Boolean).join(', '))}</div>
            ${(o.paymentPayerName || o.paymentUtr || o.paymentScreenshot) ? `
              <div class="row-gap" style="background:#f0fdf4;border:1px solid #bbf7d0;padding:10px;border-radius:10px;">
                <div style="flex:1;font-size:12px;">
                  <div><strong>👤 पेमेंट: ${e(o.paymentPayerName || o.name)}</strong></div>
                  ${o.paymentTimeIso ? `<div style="color:var(--muted);">🕒 ${e(MB.formatDisplayDateTime(o.paymentTimeIso))}</div>` : ''}
                  ${o.paymentUtr ? `<div style="color:var(--blue);font-weight:800;">UTR: ${e(o.paymentUtr)}</div>` : ''}
                </div>
                ${o.paymentScreenshot ? `<img src="${e(o.paymentScreenshot)}" data-preview-shot="${e(o.orderCode)}" style="width:58px;height:74px;object-fit:cover;border-radius:8px;cursor:pointer;" />` : ''}
              </div>` : ''}
            <div class="row-gap">${renderPaymentPill(o)} <span class="pill pill-blue">${e(o.status.toUpperCase())}</span></div>
            <div class="row-gap">
              <button class="btn btn-green" style="flex:1;padding:8px;font-size:11.5px;" data-ord-act="${e(o.orderCode)}:confirmed:paid:verified">Confirm & Paid</button>
              <button class="btn btn-outline" style="padding:8px 10px;font-size:11.5px;" data-ord-act="${e(o.orderCode)}:shipped:${e(o.paymentStatus)}:${e(o.verificationStatus)}">Ship</button>
              <button class="btn btn-outline" style="padding:8px 10px;font-size:11.5px;color:var(--red);" data-ord-act="${e(o.orderCode)}:${e(o.status)}:rejected:flagged">Reject Pay</button>
            </div>
            <div class="row-gap">
              <button class="btn btn-outline" style="padding:6px 10px;font-size:11.5px;color:var(--wa-header);" data-wa-order="${e(o.orderCode)}">WhatsApp</button>
              ${o.phone ? `<a class="btn btn-outline" style="padding:6px 10px;font-size:11.5px;" href="tel:+91${e(o.phone)}">Call</a>` : ''}
            </div>
          </div>`).join('')}`;
    }

    if (State.ownerTab === 'GROWTH') {
      const selProd = State.products.find((p) => p.id === State.ownerGrowthProductId) || State.products[0];
      const deadStock = State.products.filter((p) => p.qty >= 3 && (p.soldQty || 0) === 0);
      const topMargin = [...State.products].filter((p) => p.sellPrice > 0).sort((a, b) => (b.sellPrice - b.costPrice) - (a.sellPrice - a.costPrice)).slice(0, 5);
      const vipMap = {};
      State.orders.filter((o) => MB.cleanPhone(o.phone).length === 10 && o.status !== 'cancelled').forEach((o) => {
        const ph = MB.cleanPhone(o.phone);
        if (!vipMap[ph]) vipMap[ph] = { name: o.name || 'Customer', phone: ph, count: 0, spend: 0 };
        vipMap[ph].count++; vipMap[ph].spend += o.grandTotal;
      });
      const vips = Object.values(vipMap).sort((a, b) => b.count - a.count || b.spend - a.spend).slice(0, 6);
      const caption = selProd
        ? `🔥 नया धमाकेदार डिज़ाइन — ${selProd.name}!\n💰 सिर्फ़ ${MB.formatMoney(selProd.sellPrice)}\n⚡ लाइव स्टॉक: सिर्फ़ ${selProd.qty} पीस बाकी!\n📍 ${State.settings.shopName}, ${State.settings.shopAddress}\n#MiniBazaar #TrendingReel #ViralFashion`
        : '🔥 नया कलेक्शन आ चुका है Mini Bazaar में!';
      const broadcast = `🛍️ *${State.settings.shopName} — लाइव स्टॉक अपडेट!*\nअभी दुकान में *${State.products.filter((p) => p.qty > 0).length}* ट्रेंडिंग डिज़ाइन लाइव हैं।\n${State.offers[0] ? `🎁 *ऑफ़र:* ${State.offers[0].title}\n` : ''}📍 ${State.settings.shopAddress}`;

      return `
        <div class="card" style="background:linear-gradient(90deg,#0f766e,#0284c7);color:#fff;">
          <strong style="font-size:18px;">📈 Mini Bazaar Growth Engine</strong>
          <div style="font-size:12.5px;opacity:0.9;margin-top:4px;">Instagram Reels कैप्शन, WhatsApp ब्रॉडकास्ट, डेड स्टॉक अलर्ट और VIP ग्राहक फ़ॉलो-अप!</div>
        </div>
        <div class="card col-gap">
          <strong>📣 Instagram Reel कैप्शन जनरेटर</strong>
          ${State.products.length ? `
            <div class="horiz-row" style="padding:2px 0;">
              ${State.products.slice(0, 15).map((p) => `<button class="f-chip ${selProd?.id === p.id ? 'active' : ''}" data-growth-prod="${p.id}">${MB.catEmoji(p.category)} ${e(p.name)}</button>`).join('')}
            </div>
            <div id="growth-caption-box" style="background:#fff1f2;padding:12px;border-radius:12px;font-size:12.5px;white-space:pre-line;">${e(caption)}</div>
            <div class="row-gap">
              <button class="btn btn-outline" style="flex:1;" id="btn-copy-reel">📋 Copy</button>
              <button class="btn" style="flex:1;background:#db2777;color:#fff;" id="btn-wa-reel">📲 Share</button>
            </div>` : '<div style="color:var(--muted);font-size:13px;">पहले Stock में प्रोडक्ट जोड़ें।</div>'}
        </div>
        <div class="card col-gap">
          <strong>📢 WhatsApp स्टेटस / ग्रुप ब्रॉडकास्ट</strong>
          <div id="growth-broadcast-box" style="background:var(--green-soft);padding:12px;border-radius:12px;font-size:12.5px;white-space:pre-line;">${e(broadcast)}</div>
          <button class="btn btn-wa btn-full" id="btn-wa-broadcast">📲 WhatsApp भेजें</button>
        </div>
        <div class="card col-gap">
          <strong>⚠️ रुका हुआ माल (Dead Stock — ${deadStock.length})</strong>
          ${deadStock.length === 0 ? '<div style="color:var(--green);font-size:13px;">✅ कोई रुका हुआ स्टॉक नहीं है।</div>' : deadStock.slice(0, 5).map((p) => `
            <div class="row-gap" style="background:var(--owner-orange-soft);padding:8px;border-radius:10px;">
              <div style="flex:1;"><strong>${e(p.name)}</strong><div style="font-size:11.5px;color:var(--muted);">${p.qty} पीस • ${MB.formatMoney(p.sellPrice)}</div></div>
              <button class="btn btn-owner" style="padding:6px 10px;font-size:12px;" data-wa-dead="${p.id}">प्रमोट</button>
            </div>`).join('')}
        </div>
        <div class="card col-gap">
          <strong>💎 सबसे ज़्यादा मुनाफे वाले डिज़ाइन</strong>
          ${topMargin.map((p, i) => `<div class="row-between"><span><strong>#${i + 1} ${e(p.name)}</strong></span><span class="pill pill-green">+${MB.formatMoney(p.sellPrice - (p.costPrice || 0))}</span></div>`).join('')}
        </div>
        <div class="card col-gap">
          <strong>⭐ VIP ग्राहक (${vips.length})</strong>
          ${vips.length === 0 ? '<div style="color:var(--muted);font-size:13px;">ऑर्डर आने पर VIP ग्राहक यहाँ दिखेंगे।</div>' : vips.map((v) => `
            <div class="row-between" style="background:#fffbeb;padding:10px;border-radius:10px;">
              <div><strong>${e(v.name)}</strong><div style="font-size:11.5px;color:var(--muted);">${v.count} ऑर्डर • ${MB.formatMoney(v.spend)}</div></div>
              <button class="btn btn-wa" style="padding:6px 10px;font-size:12px;" data-wa-vip="${e(v.phone)}:${e(v.name)}">WhatsApp</button>
            </div>`).join('')}
        </div>`;
    }

    if (State.ownerTab === 'REPORTS') {
      return `
        <div class="card col-gap">
          <strong>📊 बिजनेस चार्ट (Revenue vs Cost vs Profit)</strong>
          <canvas id="owner-report-chart" width="440" height="160" style="width:100%;height:150px;"></canvas>
        </div>
        <div class="card col-gap">
          <strong>🧾 दुकान का पूरा हिसाब (P&L / GST)</strong>
          <div class="row-between"><span>कुल दर्ज बिक्री (Revenue)</span><strong>${MB.formatMoney(r.totalRevenue)}</strong></div>
          <div class="row-between"><span>बिके माल की लागत (COGS)</span><strong>${MB.formatMoney(r.totalCogs)}</strong></div>
          <div class="row-between"><span>ग्रॉस मुनाफा</span><strong style="color:var(--owner-emerald);">${MB.formatMoney(r.grossProfit)}</strong></div>
          <div class="row-between"><span>दर्ज खर्च (Expenses)</span><strong style="color:var(--red);">${MB.formatMoney(r.totalExpenses)}</strong></div>
          <hr style="border:none;border-top:1px solid var(--line);" />
          <div class="row-between"><strong>अनुमानित नेट मुनाफा</strong><strong style="color:${r.netProfit >= 0 ? 'var(--owner-emerald)' : 'var(--red)'};">${MB.formatMoney(r.netProfit)}</strong></div>
          <div class="row-between"><span>GST एकत्रित</span><strong>${MB.formatMoney(r.totalGstCollected)}</strong></div>
          <div class="row-between"><span>कुल खरीद</span><strong>${MB.formatMoney(r.totalPurchases)}</strong></div>
          <div class="row-between"><span>स्टॉक मूल्य (Cost / Sale)</span><strong>${MB.formatMoney(r.stockValuationCost)} / ${MB.formatMoney(r.stockValuationSale)}</strong></div>
          <div class="row-between"><span>उधार लेना / देना</span><strong>${MB.formatMoney(r.udhaarToReceive)} / ${MB.formatMoney(r.udhaarToPay)}</strong></div>
        </div>
        <div class="card col-gap">
          <strong>💾 डेटा बैकअप & रिस्टोर (Offline JSON)</strong>
          <div class="row-gap">
            <button class="btn btn-owner" style="flex:1;" id="btn-export-backup">⬇️ Backup JSON</button>
            <label class="btn btn-outline" style="flex:1;cursor:pointer;">⬆️ Restore JSON<input type="file" accept="application/json,.json" id="inp-import-backup" hidden /></label>
          </div>
        </div>`;
    }

    // SETTINGS
    const s = State.settings;
    const logs = MB.Storage.getAuditLogs();
    return `
      <div class="card col-gap" style="text-align:center;">
        <strong style="text-align:left;">📷 दुकान का QR स्कैनर फोटो (सीधे बैंक में पेमेंट — बिना API)</strong>
        ${s.shopQrImage ? `<img src="${e(s.shopQrImage)}" style="width:180px;height:180px;object-fit:contain;margin:0 auto;border:1px solid var(--line);border-radius:10px;" />` : ''}
        <div class="row-gap">
          <label class="btn btn-green" style="flex:1;cursor:pointer;">${s.shopQrImage ? 'QR फोटो बदलें' : 'QR स्कैनर फोटो लगाएँ'}<input type="file" accept="image/*" id="inp-shop-qr" hidden /></label>
          ${s.shopQrImage ? `<button class="btn btn-outline" style="color:var(--red);" id="btn-rem-qr">हटाएँ</button>` : ''}
        </div>
      </div>
      <div class="card col-gap">
        <strong>🏪 दुकान व WhatsApp सेटिंग्स</strong>
        <input class="input" id="set-sname" value="${e(s.shopName)}" placeholder="दुकान नाम" />
        <input class="input" id="set-saddr" value="${e(s.shopAddress)}" placeholder="पता" />
        <input class="input" id="set-swa" value="${e(s.whatsappNumber)}" placeholder="WhatsApp नंबर (10 अंक)" maxlength="10" />
        <input class="input" id="set-supi" value="${e(s.upiId)}" placeholder="UPI ID (e.g. shop@upi)" />
        <input class="input" id="set-sgst" value="${e(s.gstNumber)}" placeholder="GST Number (optional)" />
        <div class="row-gap">
          <input class="input" id="set-sdel" value="${s.deliveryCharge}" type="number" placeholder="डिलीवरी ₹" />
          <input class="input" id="set-sfree" value="${s.freeDeliveryAbove}" type="number" placeholder="फ्री ऊपर ₹" />
          <input class="input" id="set-sdays" value="${e(s.deliveryTime)}" placeholder="दिन" />
        </div>
        <input class="input" id="set-sann" value="${e(s.announcement)}" placeholder="बैनर घोषणा" />
        <button class="btn btn-owner btn-full" id="btn-save-settings">सेटिंग्स सेव करें ✓</button>
      </div>
      <div class="card col-gap">
        <strong>🔐 सुरक्षा — Username / Password / PIN बदलें</strong>
        <input class="input" id="set-sec-user" value="${e(MB.Security.getUsername())}" placeholder="नया Username" />
        <input class="input" type="password" id="set-sec-pass" placeholder="नया Password (min 6 chars)" />
        <input class="input" type="password" id="set-sec-pin" placeholder="नया Quick PIN (4–8 digits)" maxlength="8" />
        <button class="btn btn-blue btn-full" id="btn-update-creds">सुरक्षा अपडेट करें</button>
      </div>
      <div class="card col-gap">
        <strong>🛡️ सिक्योरिटी ऑडिट लॉग (${logs.length})</strong>
        ${logs.slice(0, 10).map((l) => `<div style="font-size:12px;border-bottom:1px solid #f3f4f6;padding:4px 0;"><strong>${e(l.action)}</strong>: ${e(l.detail)}<div style="font-size:10px;color:var(--muted);">${e(l.timestampIso)}</div></div>`).join('')}
      </div>
      <button class="btn btn-full" style="background:var(--red-soft);color:var(--red);" id="btn-clear-owner-data">सारा लोकल बिजनेस डेटा मिटाएँ</button>`;
  }

  function renderJarvisCoreScreen() {
    const statusMap = {
      LISTENING: 'LISTENING', THINKING: 'PROCESSING', REPAIRING: 'REPAIRING',
      SPEAKING: 'SPEAKING', HEALTHY: 'SYSTEMS HEALTHY', IDLE: 'J.A.R.V.I.S. • TAP CORE'
    };
    const clock = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false });
    return `<div class="jarvis-screen">
      <div class="jarvis-top">
        <div class="row-gap">
          <button class="icon-btn" id="btn-jarvis-exit" style="color:#67e8f9;">←</button>
          <span style="font-size:12px;font-weight:800;color:#67e8f9;letter-spacing:1px;">${e(clock)}</span>
          <span class="row-gap" style="margin-left:8px;"><span class="mic-dot ${MB.JarvisVoice.isListening ? 'live' : ''}"></span><span style="font-size:10px;letter-spacing:1px;opacity:0.6;">MIC</span></span>
        </div>
        <div class="row-gap">
          <button class="icon-btn" id="btn-jarvis-hud" style="color:#67e8f9;" title="DHASU Console">🎛️</button>
          <button class="icon-btn" id="btn-jarvis-mute" style="color:#67e8f9;">${State.jarvisMuted ? '🔇' : '🔊'}</button>
        </div>
      </div>
      <div class="jarvis-center">
        <canvas id="jarvis-canvas" width="300" height="300"></canvas>
        <div class="jarvis-status">${e(statusMap[State.jarvisCoreState] || 'J.A.R.V.I.S.')}</div>
        ${State.jarvisPendingConfirm ? `<div class="row-gap" style="margin-top:16px;">
          <button class="btn btn-outline" id="btn-j-cancel-confirm" style="background:transparent;color:#fff;border-color:#22d3ee;">Cancel</button>
          <button class="btn btn-red" id="btn-j-accept-confirm">Confirm</button>
        </div>` : ''}
      </div>
      <div style="text-align:center;font-size:11px;color:rgba(255,255,255,0.45);padding-bottom:6px;">Voice-first Offline Core • Tap Orb to Speak • 🎛️ for HUD</div>
    </div>`;
  }

  function renderModals() {
    const root = document.getElementById('modal-root');
    if (!root) return;

    if (State.modal === 'lang') {
      root.innerHTML = `<div class="modal-backdrop" data-close-modal="1"><div class="modal-sheet" onclick="event.stopPropagation()">
        <div class="row-between" style="margin-bottom:10px;"><strong style="font-size:18px;">🌐 ${e(t('langTitle'))}</strong><button class="icon-btn" data-close-modal="1">✕</button></div>
        ${MB.SUPPORTED_LANGUAGES.map((l) => `
          <div class="row-gap" data-pick-lang="${l.code}" style="padding:12px 6px;border-bottom:1px solid #f3f4f6;cursor:pointer;">
            <span style="width:22px;height:22px;border-radius:50%;background:${State.lang === l.code ? 'var(--blue)' : '#e5e7eb'};color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:13px;">${State.lang === l.code ? '✓' : ''}</span>
            <div><strong>${e(l.label)}</strong><div style="font-size:12px;color:var(--muted);">${e(l.english)}</div></div>
          </div>`).join('')}
      </div></div>`;
      return;
    }

    if (State.modal === 'pin') {
      root.innerHTML = `<div class="modal-backdrop center" data-close-modal="1"><div class="modal-dialog col-gap" onclick="event.stopPropagation()">
        <strong>📍 ${e(t('deliverTo'))}</strong>
        <input class="input" id="inp-modal-pin" value="${e(State.deliverPin)}" placeholder="${e(t('pinPh'))}" maxlength="6" inputmode="numeric" />
        <div class="row-gap" style="justify-content:flex-end;">
          <button class="btn btn-outline" data-close-modal="1">Cancel</button>
          <button class="btn btn-blue" id="btn-save-modal-pin">${e(t('save'))}</button>
        </div>
      </div></div>`;
      return;
    }

    if (State.modal === 'sizeGuide') {
      root.innerHTML = `<div class="modal-backdrop" data-close-modal="1"><div class="modal-sheet col-gap" onclick="event.stopPropagation()">
        <div class="row-between"><strong>📏 Size Guide (Indian Standard)</strong><button class="icon-btn" data-close-modal="1">✕</button></div>
        ${[['S','Chest 36" • 50–56 kg'],['M','Chest 38" • 57–65 kg'],['L','Chest 40" • 66–75 kg'],['XL','Chest 42" • 76–86 kg'],['XXL','Chest 44" • 87–96 kg']].map(([s, d]) => `<div class="row-gap" style="background:#f9fafb;padding:10px;border-radius:8px;"><strong style="width:48px;">${s}</strong><span style="color:var(--muted);font-size:13px;">${d}</span></div>`).join('')}
        <div style="font-size:13px;font-weight:600;">Jeans & Trousers (Waist): 28 • 30 • 32 • 34 • 36 • 38</div>
      </div></div>`;
      return;
    }

    if (State.modal === 'khataParty' && State.ownerActivePartyId) {
      const party = MB.Storage.getParties().find((p) => p.id === State.ownerActivePartyId);
      if (!party) { State.modal = null; root.innerHTML = ''; return; }
      const entries = MB.Storage.getKhataEntries(party.id);
      root.innerHTML = `<div class="modal-backdrop center" data-close-modal="1"><div class="modal-dialog col-gap" onclick="event.stopPropagation()">
        <strong>${e(party.name)} (${MB.formatMoney(Math.abs(party.balance))})</strong>
        <input class="input" id="inp-tx-amt" type="number" placeholder="रकम ₹" />
        <input class="input" id="inp-tx-note" placeholder="विवरण / नोट" />
        <div class="row-gap">
          <button class="btn btn-red" style="flex:1;" id="btn-tx-give">उधार दिया</button>
          <button class="btn btn-green" style="flex:1;" id="btn-tx-got">जमा मिला</button>
        </div>
        <div style="max-height:140px;overflow-y:auto;">${entries.slice(0, 6).map((x) => `<div style="font-size:12px;color:var(--muted);">${x.type === 'give' ? '↑ दिया' : '↓ मिला'} ${MB.formatMoney(x.amount)} • ${e(x.note)}</div>`).join('')}</div>
        <div class="row-between">
          <button class="btn btn-outline" style="color:var(--red);" id="btn-del-party">हटाएँ</button>
          <button class="btn btn-outline" data-close-modal="1">बंद करें</button>
        </div>
      </div></div>`;
      return;
    }

    if (State.modal === 'shotPreview' && State.ownerPreviewShot) {
      root.innerHTML = `<div class="modal-backdrop center" data-close-modal="1"><div class="modal-dialog col-gap" onclick="event.stopPropagation()" style="text-align:center;">
        <strong>पेमेंट स्क्रीनशॉट</strong>
        <img src="${e(State.ownerPreviewShot)}" style="max-height:65vh;object-fit:contain;border-radius:10px;margin:0 auto;" />
        <button class="btn btn-outline" data-close-modal="1">बंद करें</button>
      </div></div>`;
      return;
    }

    if (State.modal === 'billPreview' && State.ownerPreviewBill) {
      const b = State.ownerPreviewBill;
      root.innerHTML = `<div class="modal-backdrop center" data-close-modal="1"><div class="modal-dialog col-gap" onclick="event.stopPropagation()">
        <div style="text-align:center;"><strong>🧾 ${e(State.settings.shopName)}</strong><div style="font-size:11.5px;color:var(--muted);">${e(State.settings.shopAddress)}${State.settings.gstNumber ? ' • GSTIN: ' + e(State.settings.gstNumber) : ''}</div></div>
        <hr style="border:none;border-top:1px dashed var(--line);" />
        <div class="row-between" style="font-size:12.5px;"><span>Bill: <strong>${e(b.billNo)}</strong></span><span>${e(MB.formatDisplayDateTime(b.dateIso))}</span></div>
        ${b.customerName ? `<div style="font-size:12.5px;">Customer: ${e(b.customerName)} ${e(b.customerPhone)}</div>` : ''}
        <div class="row-between" style="font-size:13.5px;"><span>${e(b.productName)} × ${b.qty}</span><strong>${MB.formatMoney(b.total)}</strong></div>
        ${b.gstAmount > 0 ? `<div class="row-between" style="font-size:12px;color:var(--muted);"><span>GST Incl.</span><span>${MB.formatMoney(b.gstAmount)}</span></div>` : ''}
        <div class="row-between" style="font-size:16px;font-weight:900;"><span>Total (${e(b.paymentMode)})</span><span>${MB.formatMoney(b.total)}</span></div>
        <div class="row-gap">
          <button class="btn btn-blue" style="flex:1;" onclick="window.print()">🖨️ Print</button>
          <button class="btn btn-wa" style="flex:1;" data-wa-bill="${b.id}">📲 WhatsApp</button>
        </div>
      </div></div>`;
      return;
    }

    if (State.modal === 'confirmClearOwner') {
      root.innerHTML = `<div class="modal-backdrop center" data-close-modal="1"><div class="modal-dialog col-gap" onclick="event.stopPropagation()">
        <strong>सारा डेटा मिटाएँ?</strong>
        <div style="font-size:13px;color:var(--muted);">पहले Reports टैब से Backup JSON डाउनलोड कर लें।</div>
        <div class="row-gap" style="justify-content:flex-end;">
          <button class="btn btn-outline" data-close-modal="1">रद्द करें</button>
          <button class="btn btn-red" id="btn-confirm-clear-all">हाँ, मिटाएँ</button>
        </div>
      </div></div>`;
      return;
    }

    if (State.showJarvisHud && State.ownerTab === 'JARVIS') {
      const store = MB.JarvisMemoryStore;
      const mems = store.loadMemories(), behaviors = store.loadBehaviors(), rems = store.loadReminders();
      const prof = store.loadProfile(), logs = store.loadLogs(), hist = store.loadConversation();
      const health = MB.Storage.runIntegrityScan();
      const voices = MB.JarvisVoice.refreshVoices();

      root.innerHTML = `<div class="modal-backdrop" id="hud-backdrop"><div class="modal-sheet hud col-gap" onclick="event.stopPropagation()">
        <div class="row-between">
          <div><strong style="color:var(--hud-cyan);letter-spacing:1px;">J.A.R.V.I.S. • DHASU CONSOLE</strong><div style="font-size:11px;opacity:0.65;">${mems.length} memories • ${behaviors.length} routines • Offline</div></div>
          <button class="icon-btn" id="btn-close-hud" style="color:var(--hud-cyan);">✕</button>
        </div>
        <div class="horiz-row" style="padding:4px 0;">
          ${['MEMORY','HABITS','TASKS','DOCTOR','CONFIG'].map((tb) => `<button class="f-chip" data-hud-tab="${tb}" style="background:${State.jarvisHudTab === tb ? 'var(--hud-cyan)' : 'var(--hud-card)'};color:${State.jarvisHudTab === tb ? 'var(--hud-bg)' : '#fff'};border:none;">${tb}</button>`).join('')}
        </div>
        ${State.jarvisHudTab === 'MEMORY' ? `
          <input class="input" id="inp-hud-mem" placeholder="Add permanent memory…" style="background:var(--hud-card);color:#fff;border-color:rgba(34,211,238,0.3);" />
          <div class="row-gap">
            <button class="btn" id="btn-hud-save-mem" style="flex:1;background:var(--hud-cyan);color:var(--hud-bg);">+ Save</button>
            <button class="btn btn-outline" id="btn-hud-backup" style="background:transparent;color:var(--hud-cyan);border-color:var(--hud-cyan);">Backup</button>
          </div>
          ${[...mems].reverse().map((m) => `<div class="row-gap" style="background:var(--hud-card);padding:10px;border-radius:12px;">
            <div style="flex:1;"><div style="font-size:10px;color:var(--hud-cyan);font-weight:800;">${e(m.category)} • IMP ${m.importance}/10</div><div style="font-size:13px;">${e(m.info)}</div></div>
            <button data-hud-pin="${m.id}">${m.pinned ? '📌' : '📍'}</button>
            <button data-hud-delmem="${m.id}">🗑️</button>
          </div>`).join('')}
        ` : State.jarvisHudTab === 'HABITS' ? `
          ${behaviors.length === 0 ? '<div style="opacity:0.7;font-size:13px;">Owner Panel use karne par real routines confidence % ke saath yahan dikhengi.</div>' : behaviors.map((b) => `
            <div style="background:var(--hud-card);padding:10px;border-radius:12px;">
              <div class="row-between"><strong>${e(b.label)}</strong><span style="color:var(--hud-cyan);font-size:12px;">${b.count}x</span></div>
            </div>`).join('')}
        ` : State.jarvisHudTab === 'TASKS' ? `
          <div class="row-gap"><input class="input" id="inp-hud-rem" placeholder="Add reminder…" style="background:var(--hud-card);color:#fff;" /><button class="btn" id="btn-hud-add-rem" style="background:var(--hud-cyan);color:var(--hud-bg);">Add</button></div>
          ${[...rems].reverse().map((rm) => `<div class="row-gap" style="background:var(--hud-card);padding:10px;border-radius:12px;">
            <button data-hud-togrem="${rm.id}">${rm.done ? '✅' : '⭕'}</button>
            <span style="flex:1;${rm.done ? 'opacity:0.5;text-decoration:line-through;' : ''}">${e(rm.title)}</span>
            <button data-hud-delrem="${rm.id}">🗑️</button>
          </div>`).join('')}
        ` : State.jarvisHudTab === 'DOCTOR' ? `
          <div class="row-gap">
            <button class="btn" id="btn-hud-scan" style="flex:1;background:var(--hud-cyan);color:var(--hud-bg);">Full Scan</button>
            <button class="btn" id="btn-hud-fix" style="flex:1;background:#34d399;color:var(--hud-bg);">🩺 Auto-Fix</button>
          </div>
          <div style="background:var(--hud-card);padding:12px;border-radius:12px;font-size:12.5px;">
            <div><strong style="color:#34d399;">DB Integrity: ${e(health.dbIntegrity.toUpperCase())}</strong> • Cache: ${health.blobFileCount} keys (${health.blobSizeKb} KB)</div>
            ${health.issues.map((i) => `<div>• ${e(i.title)}</div>`).join('')}
          </div>
          ${logs.slice(-12).reverse().map((lg) => `<div style="background:var(--hud-card);padding:8px;border-radius:8px;font-size:11px;">[${e(lg.level)}] ${e(lg.module)}: ${e(lg.message)}</div>`).join('')}
        ` : `
          <input class="input" id="inp-hud-owner" value="${e(prof.ownerName)}" placeholder="Owner Name" style="background:var(--hud-card);color:#fff;" />
          <button class="btn" id="btn-hud-save-prof" style="background:var(--hud-cyan);color:var(--hud-bg);">Save Profile</button>
          <select class="select" id="sel-hud-voice" style="background:var(--hud-card);color:#fff;">
            <option value="">Auto Male Voice</option>
            ${voices.map((v) => `<option value="${e(v.name)}" ${prof.preferredVoiceName === v.name ? 'selected' : ''}>${e(v.label)}</option>`).join('')}
          </select>
          <button class="btn btn-outline" id="btn-hud-test-voice" style="background:transparent;color:var(--hud-cyan);border-color:var(--hud-cyan);">🎙️ Test Male Voice</button>
          ${hist.slice(-8).reverse().map((h) => `<div style="background:var(--hud-card);padding:8px;border-radius:8px;font-size:11.5px;"><strong>${h.speaker === 'owner' ? 'You' : 'JARVIS'}</strong>: ${e(h.text)}</div>`).join('')}
        `}
      </div></div>`;
      return;
    }

    root.innerHTML = '';
  }

  function render() {
    const langOpt = MB.SUPPORTED_LANGUAGES.find((l) => l.code === State.lang) || MB.SUPPORTED_LANGUAGES[0];
    document.documentElement.dir = langOpt.isRtl ? 'rtl' : 'ltr';
    document.documentElement.lang = State.lang;

    const app = document.getElementById('app');
    if (!app) return;

    if (State.screen === 'OWNER') {
      app.innerHTML = renderOwnerPanel();
    } else {
      let body = '';
      if (State.screen === 'HOME') body = renderHome();
      else if (State.screen === 'CATEGORIES') body = renderCategories();
      else if (State.screen === 'DETAIL') body = renderDetail();
      else if (State.screen === 'CART') body = renderCart();
      else if (State.screen === 'CHECKOUT') body = renderCheckout();
      else if (State.screen === 'PAY') body = renderPayment();
      else if (State.screen === 'ORDERS') body = renderOrders();
      else if (State.screen === 'WISHLIST') body = renderWishlist();
      else if (State.screen === 'NOTIFICATIONS') body = renderNotifications();
      else if (State.screen === 'SUPPORT') body = renderSupport();

      const hasBottom = ['HOME', 'CATEGORIES', 'SUPPORT', 'ORDERS'].includes(State.screen);
      app.innerHTML = `${renderHeader()}<main class="page-body ${hasBottom ? '' : 'no-bottom'}">${body}</main>${renderBottomBar()}`;
    }

    renderModals();
    postRenderHooks();
  }

  function postRenderHooks() {
    // Draw offline UPI QR if canvas present
    const qrCanvas = document.getElementById('upi-qr-canvas');
    if (qrCanvas && qrCanvas.dataset.upi) {
      MB.QRCodeGen.drawToCanvas(qrCanvas, qrCanvas.dataset.upi);
    }
    // Draw Owner Reports Canvas Bar Chart
    const chartCanvas = document.getElementById('owner-report-chart');
    if (chartCanvas) {
      const r = getOwnerReport();
      const ctx = chartCanvas.getContext('2d');
      const W = chartCanvas.width, H = chartCanvas.height;
      ctx.clearRect(0, 0, W, H);
      const bars = [
        ['Revenue', r.totalRevenue, '#2874f0'],
        ['Cost', r.totalCogs, '#ff9f00'],
        ['Expense', r.totalExpenses, '#d92d20'],
        ['Profit', Math.max(0, r.netProfit), '#16834a']
      ];
      const max = Math.max(1, ...bars.map((b) => b[1]));
      const bw = W / (bars.length * 2);
      bars.forEach(([lbl, val, col], idx) => {
        const bh = Math.max(6, (val / max) * (H - 36));
        const x = bw * (idx * 2 + 0.5);
        ctx.fillStyle = col;
        ctx.fillRect(x, H - 24 - bh, bw, bh);
        ctx.fillStyle = '#172033';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(lbl, x + bw / 2, H - 6);
      });
    }
    // Auto-scroll WA chat
    const waList = document.getElementById('wa-msg-list');
    if (waList) waList.scrollTop = waList.scrollHeight;

    // Start Holographic Jarvis Core loop if open
    cancelAnimationFrame(jarvisAnimFrame);
    const jCanvas = document.getElementById('jarvis-canvas');
    if (jCanvas && State.screen === 'OWNER' && State.ownerTab === 'JARVIS') {
      const ctx = jCanvas.getContext('2d');
      const drawCore = (now) => {
        if (!document.getElementById('jarvis-canvas')) return;
        const W = jCanvas.width, H = jCanvas.height, cx = W / 2, cy = H / 2, r = W * 0.44;
        ctx.clearRect(0, 0, W, H);
        const st = State.jarvisCoreState;
        const col = (st === 'THINKING' || st === 'REPAIRING') ? '#f59e0b' : st === 'HEALTHY' ? '#10b981' : st === 'SPEAKING' ? '#38bdf8' : '#22d3ee';
        const amp = st === 'LISTENING' ? State.jarvisAmp : st === 'SPEAKING' ? (0.35 + 0.25 * Math.sin(now / 130)) : 0.05;

        // Ambient glow
        const grad = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r * (1.02 + amp * 0.12));
        grad.addColorStop(0, 'rgba(255,255,255,0.9)');
        grad.addColorStop(0.25, col + 'bb');
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(cx, cy, r * 1.1, 0, Math.PI * 2); ctx.fill();

        // Rotating compass ticks
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(now / 3800);
        for (let i = 0; i < 60; i++) {
          const a = (i / 60) * Math.PI * 2;
          const major = i % 5 === 0;
          ctx.strokeStyle = col;
          ctx.globalAlpha = major ? 0.8 : 0.3;
          ctx.lineWidth = major ? 2.4 : 1.2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * r * (major ? 0.86 : 0.91), Math.sin(a) * r * (major ? 0.86 : 0.91));
          ctx.lineTo(Math.cos(a) * r * 0.97, Math.sin(a) * r * 0.97);
          ctx.stroke();
        }
        ctx.restore();

        // Counter-rotating energy arcs
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(-now / 1500);
        ctx.strokeStyle = col; ctx.lineWidth = 5; ctx.lineCap = 'round';
        [[0, 1.1], [1.6, 0.7], [2.8, 1.3], [4.5, 1.0]].forEach(([s, sw]) => {
          ctx.beginPath(); ctx.arc(0, 0, r * 0.76, s, s + sw); ctx.stroke();
        });
        ctx.restore();

        // Voice-reactive radial filaments
        for (let i = 0; i < 48; i++) {
          const a = (i / 48) * Math.PI * 2;
          const harm = 0.5 + 0.5 * Math.sin(a * 4 + now / 220);
          const r1 = r * 0.36;
          const r2 = r * (0.43 + amp * 0.16 * harm);
          ctx.strokeStyle = col; ctx.globalAlpha = 0.5 + 0.4 * harm; ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); ctx.stroke();
        }
        ctx.globalAlpha = 1;
        jarvisAnimFrame = requestAnimationFrame(drawCore);
      };
      jarvisAnimFrame = requestAnimationFrame(drawCore);
    }
  }

  // ---- Actions & Event Delegation ----
  function runJarvisTurn(text) {
    const store = MB.JarvisMemoryStore;
    const profile = store.loadProfile();
    const health = MB.Storage.runIntegrityScan();
    const res = MB.JarvisEngine.decide(text, {
      profile,
      prediction: store.predictNext(store.loadBehaviors()),
      products: State.products,
      orders: State.orders,
      parties: MB.Storage.getParties(),
      offers: State.offers,
      coupons: State.coupons,
      settings: State.settings,
      report: getOwnerReport(),
      health,
      performRepair: () => {
        const s = MB.Storage.performAutoRepair();
        mergeStoreData();
        return s;
      }
    });
    store.appendTurn('owner', text, res.intent);
    store.appendTurn('jarvis', res.displayCaption, res.intent);
    State.jarvisPendingConfirm = res.pendingConfirmation;
    State.jarvisCoreState = res.coreState;
    if (res.openTabName) State.ownerTab = res.openTabName;
    if (res.closeJarvis) {
      MB.JarvisVoice.speak(res.spokenReply, profile, null, () => { State.ownerTab = res.openTabName || 'DASHBOARD'; render(); });
    } else {
      render();
      if (!State.jarvisMuted) {
        MB.JarvisVoice.speak(res.spokenReply, profile, (s) => { State.jarvisCoreState = s; render(); });
      }
    }
  }

  function addToCart(productId, size, qty = 1, silent = false) {
    const p = State.products.find((x) => x.id === productId);
    if (!p) return false;
    if (p.sizes && p.sizes.length && !size) { showToast(t('pickSize'), true); return false; }
    const key = `${productId}|${size || ''}`;
    const cur = State.cart[key]?.qty || 0;
    const max = MB.qtyForSize(p, size);
    const next = Math.min(max, cur + qty);
    if (next <= cur) { showToast(t('onlyLeft', { n: max }), true); return false; }
    State.cart[key] = { key, productId, size: size || '', qty: next };
    MB.Storage.saveCart(State.cart);
    if (!silent) showToast(t('addedCart'));
    render();
    return true;
  }

  async function placeOrder(paymentMode) {
    const f = State.profile;
    if ((f.name || '').trim().length < 2) return showToast(t('errName'), true);
    if (MB.cleanPhone(f.phone).length !== 10) return showToast(t('errMobile'), true);
    if ((f.address || '').trim().length < 6) return showToast(t('errAddress'), true);
    if ((f.pincode || '').length !== 6) return showToast(t('errPin'), true);
    const calc = getCartCalc();
    if (!calc.items.length) { State.screen = 'CART'; return render(); }

    const alpha = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    let suf = ''; for (let i = 0; i < 8; i++) suf += alpha[Math.floor(Math.random() * alpha.length)];
    const code = `MB-${1000 + Math.floor(Math.random() * 9000)}-${suf}`;
    const onlyRemote = calc.items.every((ri) => !ri.product.isLocalOwnerItem);
    let remote = null;
    if (onlyRemote && paymentMode === 'UPI' && State.settings.upiId && !State.isOffline) {
      remote = await MB.Supabase.placeOrder(code, f.name, f.phone, f.address, f.village, f.pincode, 'UPI', f.note, calc.items.map((r) => r.item)).catch(() => null);
    }

    let finalOrder;
    if (remote) {
      finalOrder = {
        ...remote, proof: 'placed', paymentMode,
        items: remote.items.map((oi) => ({ ...oi, photoUrl: State.products.find((p) => p.id === oi.productId)?.photos?.[0] || '' }))
      };
    } else {
      calc.items.filter((ri) => ri.product.isLocalOwnerItem).forEach((ri) => {
        const p = ri.product;
        const sizes = (p.sizes || []).map((ss) => ss.size.toLowerCase() === ri.item.size.toLowerCase() ? { ...ss, qty: Math.max(0, ss.qty - ri.item.qty) } : ss);
        const qty = sizes.length ? sizes.reduce((a, b) => a + b.qty, 0) : Math.max(0, p.qty - ri.item.qty);
        MB.Storage.upsertOwnerProduct({ ...p, qty, sizes, soldQty: (p.soldQty || 0) + ri.item.qty });
      });
      finalOrder = {
        orderCode: code, name: f.name.trim(), phone: MB.cleanPhone(f.phone), customerToken: '',
        address: f.address.trim(), village: (f.village || '').trim(), pincode: f.pincode, note: (f.note || '').trim(),
        status: 'new', paymentStatus: 'pending', paymentMode, paymentUtr: '', paymentPayerName: '',
        paymentTimeIso: '', paymentScreenshot: '', paymentRejectionReason: '', verificationStatus: 'pending',
        items: calc.items.map((ri) => ({ productId: ri.product.id, name: ri.product.name, size: ri.item.size, qty: ri.item.qty, price: ri.product.sellPrice, photoUrl: ri.product.photos?.[0] || '' })),
        subtotal: calc.subtotal, discount: calc.offerDiscount + calc.couponDiscount + calc.coinsDiscount,
        deliveryCharge: calc.deliveryCharge, grandTotal: calc.total, offerLabel: calc.labels.join(' + '),
        proof: 'local', createdAt: MB.nowIso()
      };
    }

    MB.Storage.upsertOrder(finalOrder);
    MB.Storage.logAudit('ORDER_PLACED', `${finalOrder.orderCode} • ${finalOrder.name} • ${MB.formatMoney(finalOrder.grandTotal)}`);
    State.profile = {
      ...f, phone: MB.cleanPhone(f.phone), customerPhone: MB.cleanPhone(f.phone),
      customerToken: finalOrder.customerToken || f.customerToken, tokenProof: !!finalOrder.customerToken || f.tokenProof,
      miniCoins: Math.max(0, (f.miniCoins || 0) - calc.coinsUsed + calc.coinsEarned)
    };
    MB.Storage.saveProfile(State.profile);
    State.cart = {}; MB.Storage.saveCart({});
    State.appliedCouponCode = null; State.useMiniCoins = false;
    mergeStoreData();
    State.activePayOrder = finalOrder;
    State.showPaymentIssueHelp = false;
    State.screen = 'PAY';
    render();
    if (calc.coinsEarned > 0) showToast(`🎉 Order placed! +${calc.coinsEarned} Mini Coins earned`);
  }

  function setupEvents() {
    document.addEventListener('click', async (ev) => {
      const el = ev.target.closest('button, a, div, label, span');
      if (!el) return;

      // Navigation & quick actions
      const navTarget = ev.target.closest('[data-nav]');
      if (navTarget) {
        State.screen = navTarget.dataset.nav;
        if (State.screen === 'ORDERS' || State.screen === 'NOTIFICATIONS') refreshOrdersLive();
        if (State.screen === 'HOME') mergeStoreData();
        render(); return;
      }
      const openProd = ev.target.closest('[data-open-prod]');
      if (openProd && !ev.target.closest('[data-wish]')) {
        const pid = Number(openProd.dataset.openProd);
        const p = State.products.find((x) => x.id === pid);
        if (p) {
          const avail = (p.sizes || []).filter((s) => s.qty > 0);
          State.detailProductId = pid; State.detailPhotoIdx = 0; State.detailQty = 1;
          State.detailSize = avail.length === 1 ? avail[0].size : '';
          State.recentViewedIds = [pid, ...State.recentViewedIds.filter((x) => x !== pid)].slice(0, 10);
          MB.Storage.saveRecent(State.recentViewedIds);
          State.screen = 'DETAIL'; render(); w.scrollTo(0, 0);
        }
        return;
      }
      const wishBtn = ev.target.closest('[data-wish]');
      if (wishBtn) {
        const pid = Number(wishBtn.dataset.wish);
        const p = State.products.find((x) => x.id === pid);
        if (State.wishlist[pid] != null) delete State.wishlist[pid];
        else if (p) State.wishlist[pid] = p.sellPrice;
        MB.Storage.saveWishlist(State.wishlist);
        render(); return;
      }
      const catBtn = ev.target.closest('[data-cat]');
      if (catBtn) { State.selectedCategory = catBtn.dataset.cat; State.onlyWishlist = false; State.activeOfferFilterId = null; render(); return; }
      const catJump = ev.target.closest('[data-cat-jump]');
      if (catJump) { State.selectedCategory = catJump.dataset.catJump; State.screen = 'HOME'; render(); return; }
      const offFilter = ev.target.closest('[data-offer-filter]');
      if (offFilter) { State.activeOfferFilterId = offFilter.dataset.offerFilter ? Number(offFilter.dataset.offerFilter) : null; State.screen = 'HOME'; render(); return; }
      const addCombo = ev.target.closest('[data-add-combo]');
      if (addCombo) {
        const off = State.offers.find((o) => o.id === Number(addCombo.dataset.addCombo));
        if (off) {
          let ok = true;
          (off.comboProductIds || []).forEach((pid) => {
            const p = State.products.find((x) => x.id === pid);
            const sz = p?.sizes?.find((s) => s.qty > 0)?.size || '';
            if (!p || !addToCart(p.id, sz, 1, true)) ok = false;
          });
          showToast(ok ? t('addedCart') : t('pickSize'), !ok);
          if (ok) { State.screen = 'CART'; render(); }
        }
        return;
      }

      if (ev.target.closest('#btn-owner-entry')) { State.screen = 'OWNER'; State.ownerPinLoginMode = MB.Security.isConfigured() && MB.Security.hasPin(); render(); return; }
      if (ev.target.closest('#btn-lang')) { State.modal = 'lang'; renderModals(); return; }
      if (ev.target.closest('#btn-notifs')) { State.screen = 'NOTIFICATIONS'; refreshOrdersLive(); render(); return; }
      if (ev.target.closest('#btn-header-cart')) { State.screen = 'CART'; render(); return; }
      if (ev.target.closest('#btn-pin-bar')) { State.modal = 'pin'; renderModals(); return; }
      if (ev.target.closest('#btn-clear-search')) { State.searchQuery = ''; State.photoFilterLabel = ''; render(); return; }
      if (ev.target.closest('#btn-clear-photo')) { State.searchQuery = ''; State.photoFilterLabel = ''; render(); return; }
      if (ev.target.closest('#btn-retry-shop')) { loadLiveShop(false); return; }
      if (ev.target.closest('#btn-only-avail')) { State.onlyAvailable = !State.onlyAvailable; render(); return; }
      if (ev.target.closest('#btn-only-wish')) { State.onlyWishlist = !State.onlyWishlist; render(); return; }
      if (ev.target.closest('#btn-voice-search')) {
        const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
        if (!SR) return showToast('Voice search not available on this browser', true);
        const rec = new SR();
        rec.lang = (MB.SUPPORTED_LANGUAGES.find((l) => l.code === State.lang) || MB.SUPPORTED_LANGUAGES[0]).locale;
        rec.onresult = (e2) => {
          const sp = (e2.results?.[0]?.[0]?.transcript || '').trim();
          if (sp) { State.searchQuery = sp; State.selectedCategory = ''; State.screen = 'HOME'; render(); showToast(t('heard', { q: sp })); }
        };
        rec.start(); return;
      }

      // Modals
      if (ev.target.dataset.closeModal || ev.target.id === 'hud-backdrop' || ev.target.closest('#btn-close-hud')) {
        State.modal = null; State.showJarvisHud = false; renderModals(); return;
      }
      const pickLang = ev.target.closest('[data-pick-lang]');
      if (pickLang) { State.lang = pickLang.dataset.pickLang; MB.Storage.putString('pref_lang', State.lang); State.modal = null; render(); return; }
      if (ev.target.closest('#btn-save-modal-pin')) {
        const pin = (document.getElementById('inp-modal-pin')?.value || '').replace(/\D/g, '').slice(0, 6);
        if (!/^[1-9]\d{5}$/.test(pin)) return showToast(t('pinWrite'), true);
        State.deliverPin = pin; State.profile.pincode = pin;
        MB.Storage.putString('pref_deliver_pin', pin); MB.Storage.saveProfile(State.profile);
        State.modal = null; render();
        MB.Supabase.lookupPincodeArea(pin).then((area) => {
          if (area) { State.deliverArea = area; MB.Storage.putString('pref_deliver_area', area); render(); }
        });
        return;
      }

      // Detail Screen
      const dPhoto = ev.target.closest('[data-detail-photo]');
      if (dPhoto) { State.detailPhotoIdx = Number(dPhoto.dataset.detailPhoto); render(); return; }
      const pSize = ev.target.closest('[data-pick-size]');
      if (pSize) { State.detailSize = pSize.dataset.pickSize; State.detailQty = 1; render(); return; }
      if (ev.target.closest('#btn-dqty-dec')) { if (State.detailQty > 1) { State.detailQty--; render(); } return; }
      if (ev.target.closest('#btn-dqty-inc')) {
        const p = State.products.find((x) => x.id === State.detailProductId);
        const max = State.detailSize ? MB.qtyForSize(p, State.detailSize) : (p?.qty || 0);
        if (State.detailQty >= max) showToast(t('onlyLeft', { n: max }), true);
        else { State.detailQty++; render(); }
        return;
      }
      if (ev.target.closest('#btn-size-guide')) { State.modal = 'sizeGuide'; renderModals(); return; }
      if (ev.target.closest('#btn-share-prod')) {
        const p = State.products.find((x) => x.id === State.detailProductId);
        if (p) {
          const txt = `${p.name} — ${MB.formatMoney(p.sellPrice)} | ${State.settings.shopName}, ${State.settings.shopAddress}`;
          if (navigator.share) navigator.share({ title: p.name, text: txt }).catch(() => {});
          else { navigator.clipboard?.writeText(txt); showToast('Product details copied ✓'); }
        }
        return;
      }
      if (ev.target.closest('#btn-detail-pin-check')) {
        const pin = (document.getElementById('inp-detail-pin')?.value || '').replace(/\D/g, '').slice(0, 6);
        State.detailPinInput = pin;
        if (pin.length === 6) {
          State.deliverPin = pin; State.profile.pincode = pin; MB.Storage.putString('pref_deliver_pin', pin); MB.Storage.saveProfile(State.profile);
          State.detailPinResult = `✓ ${t('pinOk', { pin, d: State.settings.deliveryTime })}`;
        } else State.detailPinResult = t('errPin');
        render(); return;
      }
      if (ev.target.closest('#btn-notify-me')) {
        const p = State.products.find((x) => x.id === State.detailProductId);
        const nm = document.getElementById('inp-notify-name')?.value || '';
        const ph = MB.cleanPhone(document.getElementById('inp-notify-phone')?.value || '');
        if (ph.length !== 10) return showToast(t('errMobile'), true);
        State.profile.name = nm || State.profile.name; State.profile.phone = ph; MB.Storage.saveProfile(State.profile);
        if (!p.isLocalOwnerItem) MB.Supabase.notifyStock(p.id, p.name, State.detailSize, p.color, nm, ph).catch(() => {});
        else MB.Storage.logAudit('STOCK_ALERT', `${p.name} (${State.detailSize}) — ${ph}`);
        showToast(t('notifyDone')); return;
      }
      if (ev.target.closest('#btn-add-cart')) { addToCart(State.detailProductId, State.detailSize, State.detailQty); return; }
      if (ev.target.closest('#btn-buy-now')) { if (addToCart(State.detailProductId, State.detailSize, State.detailQty, true)) { State.screen = 'CHECKOUT'; render(); } return; }

      // Cart & Checkout
      const cQty = ev.target.closest('[data-cart-qty]');
      if (cQty) {
        const [key, dStr] = cQty.dataset.cartQty.split(':');
        const ci = State.cart[key], p = ci && State.products.find((x) => x.id === ci.productId);
        if (ci && p) {
          const nxt = ci.qty + Number(dStr), max = MB.qtyForSize(p, ci.size);
          if (nxt <= 0) delete State.cart[key];
          else if (nxt > max) return showToast(t('onlyLeft', { n: max }), true);
          else State.cart[key].qty = nxt;
          MB.Storage.saveCart(State.cart); render();
        }
        return;
      }
      const cRem = ev.target.closest('[data-cart-rem]');
      if (cRem) { delete State.cart[cRem.dataset.cartRem]; MB.Storage.saveCart(State.cart); render(); return; }
      const cWish = ev.target.closest('[data-cart-wish]');
      if (cWish) {
        const ci = State.cart[cWish.dataset.cartWish], p = ci && State.products.find((x) => x.id === ci.productId);
        delete State.cart[cWish.dataset.cartWish];
        if (p) State.wishlist[p.id] = p.sellPrice;
        MB.Storage.saveCart(State.cart); MB.Storage.saveWishlist(State.wishlist); showToast(t('movedWish')); render(); return;
      }
      if (ev.target.closest('#btn-apply-coupon')) {
        const code = (document.getElementById('inp-coupon')?.value || '').trim().toUpperCase();
        if (!code) { State.appliedCouponCode = null; render(); return; }
        const cp = State.coupons.find((c) => c.active && c.code.toUpperCase() === code);
        if (!cp) return showToast('Invalid coupon code', true);
        const calc = getCartCalc();
        if (calc.subtotal - calc.offerDiscount < cp.minOrder) return showToast(`Min order ${MB.formatMoney(cp.minOrder)} needed`, true);
        State.appliedCouponCode = cp.code; showToast(`Coupon ${cp.code} applied! 🎉`); render(); return;
      }
      if (ev.target.closest('#btn-go-checkout')) { State.screen = 'CHECKOUT'; render(); return; }
      if (ev.target.closest('#btn-confirm-order')) { placeOrder(State.paymentMode); return; }

      // Payment & Orders
      if (ev.target.closest('#btn-send-order-wa') && State.activePayOrder) {
        MB.WhatsAppHelper.openWhatsApp(State.settings.whatsappNumber, MB.WhatsAppHelper.buildOrderMessage(State.activePayOrder, State.settings));
        return;
      }
      if (ev.target.closest('#btn-submit-pay-claim') && State.activePayOrder) {
        const payer = document.getElementById('inp-pay-name')?.value.trim() || State.activePayOrder.name;
        const utr = document.getElementById('inp-pay-utr')?.value.trim() || '';
        const upd = { ...State.activePayOrder, paymentPayerName: payer, paymentUtr: utr, paymentTimeIso: MB.nowIso(), paymentStatus: State.activePayOrder.paymentStatus === 'paid' ? 'paid' : 'claimed' };
        MB.Storage.upsertOrder(upd); State.activePayOrder = upd; mergeStoreData();
        showToast('पेमेंट डिटेल सेव हुईं — ओनर वेरिफ़ाई करेंगे ✓'); render(); return;
      }
      if (ev.target.closest('#btn-toggle-pay-issue')) { State.showPaymentIssueHelp = true; render(); return; }
      if (ev.target.closest('#btn-pay-issue-wa') && State.activePayOrder) {
        MB.WhatsAppHelper.openWhatsApp(State.settings.whatsappNumber, MB.WhatsAppHelper.buildPaymentIssueMessage(State.activePayOrder, State.settings));
        return;
      }
      if (ev.target.closest('#btn-track-order')) {
        const phone = MB.cleanPhone(document.getElementById('inp-track-phone')?.value || '');
        const code = (document.getElementById('inp-track-code')?.value || '').trim().toUpperCase();
        if (phone.length !== 10) return showToast(t('errMobile'), true);
        if (!code) {
          const matches = MB.Storage.getOrdersByPhone(phone);
          State.orderFilterPhone = phone; State.focusOrderCode = matches[0]?.orderCode || null;
          showToast(matches.length ? `Found ${matches.length} order(s) ✓` : `No orders found for ${phone}`, !matches.length);
        } else {
          let found = MB.Storage.getOrder(code);
          if (!found || MB.cleanPhone(found.phone) !== phone) found = await MB.Supabase.trackOrder(code, phone).catch(() => null);
          if (found) { MB.Storage.upsertOrder(found); mergeStoreData(); State.orderFilterPhone = ''; State.focusOrderCode = found.orderCode; showToast(`Order ${found.orderCode} found ✓`); }
          else showToast(t('notFound'), true);
        }
        render(); return;
      }
      if (ev.target.closest('#btn-clear-order-filter')) { State.orderFilterPhone = ''; State.focusOrderCode = null; render(); return; }
      const openPay = ev.target.closest('[data-open-pay]');
      if (openPay) { State.activePayOrder = State.orders.find((o) => o.orderCode === openPay.dataset.openPay); State.screen = 'PAY'; render(); return; }
      const waOrd = ev.target.closest('[data-wa-order]');
      if (waOrd) {
        const o = State.orders.find((x) => x.orderCode === waOrd.dataset.waOrder);
        if (o) MB.WhatsAppHelper.openWhatsApp(State.settings.whatsappNumber || o.phone, MB.WhatsAppHelper.buildOrderMessage(o, State.settings));
        return;
      }
      const canOrd = ev.target.closest('[data-cancel-order]');
      if (canOrd) {
        const o = State.orders.find((x) => x.orderCode === canOrd.dataset.cancelOrder);
        if (o && confirm(t('cancelAsk'))) {
          if (o.proof !== 'local') await MB.Supabase.cancelOrder(o.orderCode, o.phone).catch(() => {});
          MB.Storage.upsertOrder({ ...o, status: 'cancelled' }); mergeStoreData(); showToast(t('cancelledDone')); render();
        }
        return;
      }
      const ackDrop = ev.target.closest('[data-ack-drop]');
      if (ackDrop) {
        const pid = Number(ackDrop.dataset.ackDrop), p = State.products.find((x) => x.id === pid);
        if (p) { State.wishlist[pid] = p.sellPrice; MB.Storage.saveWishlist(State.wishlist); render(); }
        return;
      }

      // Golu Support
      if (ev.target.closest('#btn-sup-start')) {
        const nm = (document.getElementById('inp-sup-name')?.value || '').trim();
        const ph = MB.cleanPhone(document.getElementById('inp-sup-phone')?.value || '');
        if (nm.length < 2) return showToast(t('errName'), true);
        if (ph.length !== 10) return showToast(t('errMobile'), true);
        State.supportName = nm; State.supportPhone = ph; State.supportStarted = true;
        MB.Storage.putString('sup_name', nm); MB.Storage.putString('sup_phone', ph); MB.Storage.putString('sup_started', '1');
        State.profile.name = nm; State.profile.phone = ph; MB.Storage.saveProfile(State.profile);
        render();
        const proofCode = State.orders.find((o) => MB.cleanPhone(o.phone) === ph)?.orderCode || '';
        const started = await MB.Supabase.supportStart(nm, ph, proofCode, State.supportToken).catch(() => null);
        if (started) { State.supportLocalOnly = false; State.supportToken = started.token; State.supportMessages = started.messages; MB.Storage.putString('sup_token', started.token); MB.Storage.saveSupportMessages(started.messages); render(); }
        return;
      }
      const waChip = ev.target.closest('[data-wa-chip]');
      if (waChip) { sendSupportMessage(waChip.dataset.waChip, null); return; }
      if (ev.target.closest('#btn-wa-send')) {
        const inp = document.getElementById('inp-wa-chat');
        const txt = inp?.value || ''; if (txt.trim()) { inp.value = ''; sendSupportMessage(txt, null); }
        return;
      }
      if (ev.target.closest('#btn-sup-refresh') && !State.supportLocalOnly) {
        const res = await MB.Supabase.supportMy(State.supportPhone, State.supportToken).catch(() => null);
        if (res) { State.supportMessages = res.messages; MB.Storage.saveSupportMessages(res.messages); render(); }
        return;
      }

      // Owner Auth & Tabs
      if (ev.target.closest('#btn-exit-owner')) { mergeStoreData(); State.screen = 'HOME'; render(); return; }
      if (ev.target.closest('#btn-own-lock')) { State.ownerAuth = false; State.ownerAuthError = ''; render(); return; }
      if (ev.target.closest('#btn-mode-pin')) { State.ownerPinLoginMode = true; render(); return; }
      if (ev.target.closest('#btn-mode-pass')) { State.ownerPinLoginMode = false; render(); return; }
      if (ev.target.closest('#btn-own-login')) {
        const configured = MB.Security.isConfigured();
        if (!configured) {
          try {
            await MB.Security.setupCredentials(document.getElementById('inp-own-user').value, document.getElementById('inp-own-pass').value, document.getElementById('inp-own-setup-pin').value);
            State.ownerAuth = true; State.ownerAuthError = ''; showToast('Owner account secured ✓');
          } catch (err) { State.ownerAuthError = err.message; }
        } else if (State.ownerPinLoginMode) {
          const r = await MB.Security.verifyPin(document.getElementById('inp-own-pin').value);
          if (r.ok) { State.ownerAuth = true; State.ownerAuthError = ''; }
          else State.ownerAuthError = r.lockedSeconds ? `सुरक्षा लॉक! ${r.lockedSeconds}s रुकें` : `गलत PIN (${r.remainingTries} प्रयास बाकी)`;
        } else {
          const r = await MB.Security.verifyPassword(document.getElementById('inp-own-user').value, document.getElementById('inp-own-pass').value);
          if (r.ok) { State.ownerAuth = true; State.ownerAuthError = ''; }
          else State.ownerAuthError = r.lockedSeconds ? `सुरक्षा लॉक! ${r.lockedSeconds}s रुकें` : `गलत पासवर्ड (${r.remainingTries} प्रयास बाकी)`;
        }
        render(); return;
      }

      const oTab = ev.target.closest('[data-own-tab]');
      if (oTab) {
        const tb = oTab.dataset.ownTab;
        if (tb !== 'DASHBOARD' && tb !== 'JARVIS') MB.JarvisMemoryStore.observeBehavior(`tab_${tb.toLowerCase()}`, tb);
        State.ownerTab = tb;
        if (tb === 'JARVIS') {
          const store = MB.JarvisMemoryStore;
          const prof = store.loadProfile();
          const g = MB.JarvisEngine.buildGreeting(prof.ownerName, MB.Storage.runIntegrityScan(), State.orders.filter((o) => o.status === 'new').length, State.products.filter((p) => p.qty <= 3).length);
          render();
          if (!State.jarvisMuted) MB.JarvisVoice.speak(g.spoken, prof, (s) => { State.jarvisCoreState = s; render(); });
          return;
        }
        render(); return;
      }

      // Owner Dashboard AI & Quick Stock
      if (ev.target.closest('#btn-own-ai-ask')) {
        const r = getOwnerReport();
        State.ownerAiAnswer = MB.GoluAssistant.ownerAnswer(document.getElementById('inp-own-ai')?.value || '', State.products, r.totalRevenue, r.totalCogs, r.totalExpenses);
        render(); return;
      }
      const qStock = ev.target.closest('[data-quick-stock]');
      if (qStock) {
        const [pidS, dS] = qStock.dataset.quickStock.split(':');
        const p = State.products.find((x) => x.id === Number(pidS));
        if (p) { MB.Storage.upsertOwnerProduct({ ...p, qty: Math.max(0, p.qty + Number(dS)), isLocalOwnerItem: true }); mergeStoreData(); render(); }
        return;
      }

      // Owner Products CRUD
      if (ev.target.closest('#btn-save-product')) {
        const name = (document.getElementById('inp-p-name')?.value || '').trim();
        const sell = parseFloat(document.getElementById('inp-p-sell')?.value);
        const qty = parseInt(document.getElementById('inp-p-qty')?.value || '0', 10);
        if (!name || isNaN(sell) || sell < 0 || qty < 0) return showToast('नाम, सही बिक्री कीमत और स्टॉक भरें।', true);
        const cost = parseFloat(document.getElementById('inp-p-cost')?.value || '0') || 0;
        const mrp = parseFloat(document.getElementById('inp-p-mrp')?.value || '0') || sell;
        const rawSizes = (document.getElementById('inp-p-sizes')?.value || '').split(',').map((s) => s.trim()).filter(Boolean);
        const sizes = rawSizes.length ? rawSizes.map((sz, i) => ({ size: sz, qty: Math.floor(qty / rawSizes.length) + (i === 0 ? qty % rawSizes.length : 0) })) : [];
        const ep = State.ownerEditingProduct;
        const photos = State.ownerPickedPhoto ? [State.ownerPickedPhoto] : (ep?.photos || []);
        MB.Storage.upsertOwnerProduct({
          id: ep?.id || Date.now(), name, category: document.getElementById('inp-p-cat').value,
          color: document.getElementById('inp-p-color').value.trim(), qty, sizes, sizesShared: false,
          sellPrice: sell, mrp: Math.max(mrp, sell), costPrice: cost, description: '', videoUrl: '',
          featured: document.getElementById('chk-p-feat').checked, trending: document.getElementById('chk-p-trend').checked,
          soldQty: ep?.soldQty || 0, photos, createdAt: ep?.createdAt || MB.nowIso(), isLocalOwnerItem: true,
          sku: document.getElementById('inp-p-sku').value.trim(), gstPercent: parseFloat(document.getElementById('inp-p-gst').value || '5') || 5
        });
        State.ownerEditingProduct = null; State.ownerPickedPhoto = null; mergeStoreData(); showToast('प्रोडक्ट सेव हुआ — कस्टमर शॉप में लाइव ✓'); render(); return;
      }
      if (ev.target.closest('#btn-clear-product')) { State.ownerEditingProduct = null; State.ownerPickedPhoto = null; render(); return; }
      const editP = ev.target.closest('[data-edit-prod]');
      if (editP) { State.ownerEditingProduct = State.products.find((p) => p.id === Number(editP.dataset.editProd)); State.ownerPickedPhoto = null; render(); w.scrollTo(0, 0); return; }
      const delP = ev.target.closest('[data-del-prod]');
      if (delP) { MB.Storage.deleteOwnerProduct(Number(delP.dataset.delProd)); mergeStoreData(); showToast('प्रोडक्ट हटा दिया गया।'); render(); return; }

      // Sales / Purchases / Expenses
      const sMode = ev.target.closest('[data-sales-mode]');
      if (sMode) { State.ownerSalesMode = Number(sMode.dataset.salesMode); render(); return; }
      if (ev.target.closest('#btn-rec-sale')) {
        const p = State.products.find((x) => x.id === Number(document.getElementById('sel-sale-prod')?.value));
        const q = parseInt(document.getElementById('inp-s-qty')?.value || '1', 10);
        if (!p || q < 1 || q > p.qty) return showToast(`उपलब्ध स्टॉक सिर्फ़ ${p?.qty || 0} पीस है।`, true);
        const price = parseFloat(document.getElementById('inp-s-price')?.value) || p.sellPrice;
        const payMode = document.getElementById('sel-s-pay').value;
        const cname = document.getElementById('inp-s-cname').value.trim();
        const cphone = MB.cleanPhone(document.getElementById('inp-s-cphone').value);
        const tot = q * price;
        const gst = p.gstPercent > 0 ? tot - (tot / (1 + p.gstPercent / 100)) : 0;
        const sales = MB.Storage.getSales();
        const billNo = `INV-${1001 + sales.length}`;
        sales.unshift({ id: Date.now(), billNo, productId: p.id, productName: p.name, size: '', qty: q, unitPrice: price, unitCost: p.costPrice || 0, total: tot, gstAmount: gst, paymentMode: payMode, customerName: cname, customerPhone: cphone, dateIso: MB.nowIso() });
        MB.Storage.saveSales(sales);
        MB.Storage.upsertOwnerProduct({ ...p, qty: Math.max(0, p.qty - q), soldQty: (p.soldQty || 0) + q, isLocalOwnerItem: true });
        if (payMode === 'Udhaar' && cname) {
          const parties = MB.Storage.getParties();
          let pt = parties.find((x) => x.name.toLowerCase() === cname.toLowerCase());
          if (!pt) { pt = { id: Date.now() + 1, name: cname, phone: cphone, type: 'customer', address: '', balance: 0, updatedAt: MB.nowIso() }; parties.unshift(pt); }
          pt.balance += tot; pt.updatedAt = MB.nowIso(); MB.Storage.saveParties(parties);
          MB.Storage.insertKhataEntry({ id: Date.now() + 2, partyId: pt.id, type: 'give', amount: tot, note: `Bill ${billNo}`, dateIso: MB.nowIso() });
        }
        mergeStoreData(); showToast(`बिक्री दर्ज हुई (${billNo}) ✓`); render(); return;
      }
      const viewBill = ev.target.closest('[data-view-bill]');
      if (viewBill) { State.ownerPreviewBill = MB.Storage.getSales().find((s) => s.id === Number(viewBill.dataset.viewBill)); State.modal = 'billPreview'; renderModals(); return; }
      const waBill = ev.target.closest('[data-wa-bill]');
      if (waBill) { const b = MB.Storage.getSales().find((s) => s.id === Number(waBill.dataset.waBill)); if (b) MB.WhatsAppHelper.openWhatsApp(b.customerPhone, MB.WhatsAppHelper.buildBillMessage(b, State.settings)); return; }
      const delSale = ev.target.closest('[data-del-sale]');
      if (delSale) { MB.Storage.saveSales(MB.Storage.getSales().filter((s) => s.id !== Number(delSale.dataset.delSale))); render(); return; }
      if (ev.target.closest('#btn-rec-pur')) {
        const p = State.products.find((x) => x.id === Number(document.getElementById('sel-pur-prod')?.value));
        const q = parseInt(document.getElementById('inp-pu-qty')?.value || '0', 10);
        const c = parseFloat(document.getElementById('inp-pu-cost')?.value || (p?.costPrice || 0));
        if (!p || q < 1) return showToast('सही मात्रा भरें।', true);
        const pur = MB.Storage.getPurchases();
        pur.unshift({ id: Date.now(), productId: p.id, productName: p.name, supplierName: document.getElementById('inp-pu-sup').value.trim() || 'Supplier', qty: q, unitCost: c, total: q * c, paymentMode: document.getElementById('sel-pu-pay').value, dateIso: MB.nowIso() });
        MB.Storage.savePurchases(pur);
        MB.Storage.upsertOwnerProduct({ ...p, qty: p.qty + q, costPrice: c, isLocalOwnerItem: true });
        mergeStoreData(); showToast(`खरीद दर्ज हुई (+${q}) ✓`); render(); return;
      }
      if (ev.target.closest('#btn-rec-exp')) {
        const title = document.getElementById('inp-ex-title').value.trim(), amt = parseFloat(document.getElementById('inp-ex-amt').value || '0');
        if (!title || amt <= 0) return showToast('सही खर्च भरें।', true);
        const ex = MB.Storage.getExpenses(); ex.unshift({ id: Date.now(), title, category: 'Shop', amount: amt, note: '', dateIso: MB.nowIso() });
        MB.Storage.saveExpenses(ex); showToast('खर्च दर्ज हो गया ✓'); render(); return;
      }
      const delExp = ev.target.closest('[data-del-exp]');
      if (delExp) { MB.Storage.saveExpenses(MB.Storage.getExpenses().filter((x) => x.id !== Number(delExp.dataset.delExp))); render(); return; }

      // Khata
      if (ev.target.closest('#btn-add-party')) {
        const nm = document.getElementById('inp-kh-name').value.trim(); if (!nm) return showToast('पार्टी का नाम लिखें।', true);
        const list = MB.Storage.getParties();
        list.unshift({ id: Date.now(), name: nm, phone: MB.cleanPhone(document.getElementById('inp-kh-phone').value), type: document.getElementById('sel-kh-type').value, address: '', balance: 0, updatedAt: MB.nowIso() });
        MB.Storage.saveParties(list); showToast('पार्टी जुड़ गई ✓'); render(); return;
      }
      const waParty = ev.target.closest('[data-wa-party]');
      if (waParty) {
        ev.stopPropagation();
        const pt = MB.Storage.getParties().find((p) => p.id === Number(waParty.dataset.waParty));
        if (pt) MB.WhatsAppHelper.openWhatsApp(pt.phone, `नमस्ते ${pt.name} जी, ${State.settings.shopName} में आपका बाकी हिसाब ${MB.formatMoney(Math.abs(pt.balance))} है। धन्यवाद!`);
        return;
      }
      const openParty = ev.target.closest('[data-open-party]');
      if (openParty) { State.ownerActivePartyId = Number(openParty.dataset.openParty); State.modal = 'khataParty'; renderModals(); return; }
      if (ev.target.closest('#btn-tx-give') || ev.target.closest('#btn-tx-got')) {
        const type = ev.target.closest('#btn-tx-give') ? 'give' : 'got';
        const amt = parseFloat(document.getElementById('inp-tx-amt').value || '0');
        if (amt <= 0) return showToast('सही रकम भरें।', true);
        const parties = MB.Storage.getParties(), pt = parties.find((p) => p.id === State.ownerActivePartyId);
        if (pt) {
          pt.balance += (type === 'give' ? amt : -amt); pt.updatedAt = MB.nowIso();
          MB.Storage.saveParties(parties);
          MB.Storage.insertKhataEntry({ id: Date.now(), partyId: pt.id, type, amount: amt, note: document.getElementById('inp-tx-note').value.trim(), dateIso: MB.nowIso() });
          renderModals(); render();
        }
        return;
      }
      if (ev.target.closest('#btn-del-party')) { MB.Storage.deleteParty(State.ownerActivePartyId); State.modal = null; render(); return; }

      // Offers & Coupons & Orders Inbox
      if (ev.target.closest('#btn-start-sale-timer')) {
        const hrs = Math.max(1, parseInt(document.getElementById('inp-sale-hrs').value || '24', 10));
        const endIso = new Date(Date.now() + hrs * 3600000).toISOString().replace(/\.\d{3}Z$/, 'Z');
        const cur = MB.Storage.getSettings('owner_settings') || State.settings;
        MB.Storage.saveSettings('owner_settings', { ...cur, saleName: document.getElementById('inp-sale-name').value.trim() || 'Flash Sale', saleEndsAt: endIso });
        mergeStoreData(); showToast('सेल टाइमर शुरू हुआ 🔥'); render(); return;
      }
      if (ev.target.closest('#btn-stop-sale-timer')) {
        const cur = MB.Storage.getSettings('owner_settings') || State.settings;
        MB.Storage.saveSettings('owner_settings', { ...cur, saleName: '', saleEndsAt: '' });
        mergeStoreData(); render(); return;
      }
      if (ev.target.closest('#btn-add-offer')) {
        const title = document.getElementById('inp-of-title').value.trim(); if (!title) return showToast('ऑफ़र का नाम लिखें।', true);
        const list = MB.Storage.getOwnerOffers();
        list.unshift({ id: Date.now(), title, subtitle: document.getElementById('inp-of-sub').value.trim(), kind: document.getElementById('sel-of-kind').value, value: parseFloat(document.getElementById('inp-of-val').value || '0'), buyCategory: '', buyProductIds: [], comboProductIds: [], active: true, isLocal: true });
        MB.Storage.saveOwnerOffers(list); mergeStoreData(); showToast('ऑफ़र लाइव हो गया ✓'); render(); return;
      }
      const delOf = ev.target.closest('[data-del-offer]');
      if (delOf) { MB.Storage.saveOwnerOffers(MB.Storage.getOwnerOffers().filter((o) => o.id !== Number(delOf.dataset.delOffer))); mergeStoreData(); render(); return; }
      const waOf = ev.target.closest('[data-wa-offer]');
      if (waOf) { const o = State.offers.find((x) => x.id === Number(waOf.dataset.waOffer)); if (o) MB.WhatsAppHelper.openWhatsApp('', `🎁 *${State.settings.shopName} — Offer!*\n${o.title}\n${o.subtitle}`); return; }
      if (ev.target.closest('#btn-add-coupon')) {
        const code = document.getElementById('inp-cp-code').value.trim().toUpperCase(), val = parseFloat(document.getElementById('inp-cp-val').value || '0');
        if (!code || val <= 0) return showToast('सही कूपन कोड भरें।', true);
        const list = MB.Storage.getCoupons().filter((c) => c.code !== code);
        list.push({ code, title: 'Special Discount', kind: document.getElementById('sel-cp-kind').value, value: val, minOrder: parseFloat(document.getElementById('inp-cp-min').value || '0'), maxDiscount: 0, active: true });
        MB.Storage.saveCoupons(list); mergeStoreData(); showToast(`कूपन ${code} सेव हुआ ✓`); render(); return;
      }
      const delCp = ev.target.closest('[data-del-coupon]');
      if (delCp) { MB.Storage.saveCoupons(MB.Storage.getCoupons().filter((c) => c.code !== delCp.dataset.delCoupon)); mergeStoreData(); render(); return; }

      const ordAct = ev.target.closest('[data-ord-act]');
      if (ordAct) {
        const [code, status, payStatus, verStatus] = ordAct.dataset.ordAct.split(':');
        const o = MB.Storage.getOrder(code);
        if (o) { MB.Storage.upsertOrder({ ...o, status, paymentStatus: payStatus, verificationStatus: verStatus }); mergeStoreData(); showToast(`ऑर्डर ${code} अपडेट हुआ ✓`); render(); }
        return;
      }
      const prevShot = ev.target.closest('[data-preview-shot]');
      if (prevShot) { const o = MB.Storage.getOrder(prevShot.dataset.previewShot); if (o) { State.ownerPreviewShot = o.paymentScreenshot; State.modal = 'shotPreview'; renderModals(); } return; }

      // Growth Studio
      const gProd = ev.target.closest('[data-growth-prod]');
      if (gProd) { State.ownerGrowthProductId = Number(gProd.dataset.growthProd); render(); return; }
      if (ev.target.closest('#btn-copy-reel')) { navigator.clipboard?.writeText(document.getElementById('growth-caption-box')?.textContent || ''); showToast('Reel कैप्शन कॉपी हो गया ✓'); return; }
      if (ev.target.closest('#btn-wa-reel')) { MB.WhatsAppHelper.openWhatsApp('', document.getElementById('growth-caption-box')?.textContent || ''); return; }
      if (ev.target.closest('#btn-wa-broadcast')) { MB.WhatsAppHelper.openWhatsApp('', document.getElementById('growth-broadcast-box')?.textContent || ''); return; }
      const waDead = ev.target.closest('[data-wa-dead]');
      if (waDead) { const p = State.products.find((x) => x.id === Number(waDead.dataset.waDead)); if (p) MB.WhatsAppHelper.openWhatsApp('', `🔥 Clearance Offer: ${p.name} — ${MB.formatMoney(p.sellPrice)} (${p.qty} left)!`); return; }
      const waVip = ev.target.closest('[data-wa-vip]');
      if (waVip) { const [ph, nm] = waVip.dataset.waVip.split(':'); MB.WhatsAppHelper.openWhatsApp(ph, `नमस्ते ${nm} जी 🙏\n${State.settings.shopName} में नया स्टॉक आया है!`); return; }

      // Reports & Settings
      if (ev.target.closest('#btn-export-backup')) {
        const blob = new Blob([MB.Storage.exportBackupJson()], { type: 'application/json' });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'mini-bazaar-backup.json'; a.click();
        showToast('बैकअप डाउनलोड हुआ ✓'); return;
      }
      if (ev.target.closest('#btn-rem-qr')) {
        const cur = MB.Storage.getSettings('owner_settings') || State.settings;
        MB.Storage.saveSettings('owner_settings', { ...cur, shopQrImage: '' }); mergeStoreData(); render(); return;
      }
      if (ev.target.closest('#btn-save-settings')) {
        const cur = MB.Storage.getSettings('owner_settings') || State.settings;
        MB.Storage.saveSettings('owner_settings', {
          ...cur,
          shopName: document.getElementById('set-sname').value.trim() || 'Mini Bazaar',
          shopAddress: document.getElementById('set-saddr').value.trim() || 'Jui Khurd, Bhiwani, Haryana',
          whatsappNumber: MB.cleanPhone(document.getElementById('set-swa').value),
          upiId: document.getElementById('set-supi').value.trim(),
          gstNumber: document.getElementById('set-sgst').value.trim(),
          deliveryCharge: parseInt(document.getElementById('set-sdel').value || '0', 10),
          freeDeliveryAbove: parseInt(document.getElementById('set-sfree').value || '0', 10),
          deliveryTime: document.getElementById('set-sdays').value.trim() || '2-3',
          announcement: document.getElementById('set-sann').value.trim()
        });
        mergeStoreData(); showToast('सेटिंग्स सेव हुईं ✓'); render(); return;
      }
      if (ev.target.closest('#btn-update-creds')) {
        try {
          await MB.Security.setupCredentials(document.getElementById('set-sec-user').value, document.getElementById('set-sec-pass').value, document.getElementById('set-sec-pin').value);
          showToast('नया Username व Password अपडेट हुआ ✓'); render();
        } catch (err) { showToast(err.message, true); }
        return;
      }
      if (ev.target.closest('#btn-clear-owner-data')) { State.modal = 'confirmClearOwner'; renderModals(); return; }
      if (ev.target.closest('#btn-confirm-clear-all')) { MB.Storage.clearAllOwnerData(); mergeStoreData(); State.modal = null; showToast('सारा लोकल डेटा साफ हुआ'); render(); return; }

      // J.A.R.V.I.S. Core & DHASU HUD
      if (ev.target.closest('#btn-jarvis-exit')) { MB.JarvisVoice.stopSpeaking(); MB.JarvisVoice.stopListening(); State.ownerTab = 'DASHBOARD'; render(); return; }
      if (ev.target.closest('#btn-jarvis-mute')) { State.jarvisMuted = !State.jarvisMuted; if (State.jarvisMuted) MB.JarvisVoice.stopSpeaking(); render(); return; }
      if (ev.target.closest('#btn-jarvis-hud')) { State.showJarvisHud = true; renderModals(); return; }
      if (ev.target.closest('#jarvis-canvas')) {
        if (MB.JarvisVoice.isListening) { MB.JarvisVoice.stopListening(); State.jarvisCoreState = 'IDLE'; render(); return; }
        MB.JarvisVoice.stopSpeaking();
        State.jarvisCoreState = 'LISTENING'; render();
        MB.JarvisVoice.startListening(
          MB.JarvisMemoryStore.loadProfile(),
          (amp) => { State.jarvisAmp = amp; },
          (spoken) => { runJarvisTurn(spoken); },
          (err) => { State.jarvisCoreState = 'SPEAKING'; render(); MB.JarvisVoice.speak(err, MB.JarvisMemoryStore.loadProfile(), (s) => { State.jarvisCoreState = s; render(); }); }
        );
        return;
      }
      if (ev.target.closest('#btn-j-accept-confirm')) { MB.JarvisMemoryStore.clearAllMemories(true); State.jarvisPendingConfirm = null; render(); MB.JarvisVoice.speak('Ho gaya Sir, saari memories clear ho gayin.', MB.JarvisMemoryStore.loadProfile()); return; }
      if (ev.target.closest('#btn-j-cancel-confirm')) { State.jarvisPendingConfirm = null; render(); return; }

      const hTab = ev.target.closest('[data-hud-tab]');
      if (hTab) { State.jarvisHudTab = hTab.dataset.hudTab; renderModals(); return; }
      if (ev.target.closest('#btn-hud-save-mem')) {
        const txt = document.getElementById('inp-hud-mem')?.value.trim();
        if (txt) { MB.JarvisMemoryStore.upsertMemory(txt, 'Long-Term', 8, 0.95, 'hud', true); showToast('Jarvis memory saved ✓'); renderModals(); }
        return;
      }
      if (ev.target.closest('#btn-hud-backup')) { navigator.clipboard?.writeText(MB.JarvisMemoryStore.exportSnapshotJson()); showToast('Jarvis memory JSON copied ✓'); return; }
      const hPin = ev.target.closest('[data-hud-pin]');
      if (hPin) {
        const list = MB.JarvisMemoryStore.loadMemories().map((m) => m.id === Number(hPin.dataset.hudPin) ? { ...m, pinned: !m.pinned } : m);
        MB.JarvisMemoryStore.saveMemories(list); renderModals(); return;
      }
      const hDelMem = ev.target.closest('[data-hud-delmem]');
      if (hDelMem) {
        const res = MB.JarvisMemoryStore.deleteMemory(Number(hDelMem.dataset.hudDelmem), false);
        if (!res.deleted && confirm('Delete this pinned memory?')) MB.JarvisMemoryStore.deleteMemory(Number(hDelMem.dataset.hudDelmem), true);
        renderModals(); return;
      }
      if (ev.target.closest('#btn-hud-add-rem')) {
        const title = document.getElementById('inp-hud-rem')?.value.trim();
        if (title) { const list = [...MB.JarvisMemoryStore.loadReminders(), { id: Date.now(), title, dueText: 'Today', done: false, createdAt: MB.nowIso() }]; MB.JarvisMemoryStore.saveReminders(list); renderModals(); }
        return;
      }
      const hTogRem = ev.target.closest('[data-hud-togrem]');
      if (hTogRem) { MB.JarvisMemoryStore.saveReminders(MB.JarvisMemoryStore.loadReminders().map((r) => r.id === Number(hTogRem.dataset.hudTogrem) ? { ...r, done: !r.done } : r)); renderModals(); return; }
      const hDelRem = ev.target.closest('[data-hud-delrem]');
      if (hDelRem) { MB.JarvisMemoryStore.saveReminders(MB.JarvisMemoryStore.loadReminders().filter((r) => r.id !== Number(hDelRem.dataset.hudDelrem))); renderModals(); return; }
      if (ev.target.closest('#btn-hud-scan')) { MB.Storage.runIntegrityScan(); renderModals(); return; }
      if (ev.target.closest('#btn-hud-fix')) { const sum = MB.Storage.performAutoRepair(); mergeStoreData(); showToast(`Fixed ${sum.totalFixed} items ✓`); renderModals(); return; }
      if (ev.target.closest('#btn-hud-save-prof')) {
        const cur = MB.JarvisMemoryStore.loadProfile();
        MB.JarvisMemoryStore.saveProfile({ ...cur, ownerName: document.getElementById('inp-hud-owner')?.value.trim() || '' });
        showToast('Jarvis profile updated ✓'); renderModals(); return;
      }
      if (ev.target.closest('#btn-hud-test-voice')) {
        const vName = document.getElementById('sel-hud-voice')?.value || '';
        const cur = MB.JarvisMemoryStore.loadProfile();
        MB.JarvisMemoryStore.saveProfile({ ...cur, preferredVoiceName: vName });
        MB.JarvisVoice.speak('Good evening Sir. Main Jarvis hoon. All systems are online and ready.', { ...cur, preferredVoiceName: vName });
        return;
      }
    });

    // Inputs & File Pickers
    document.addEventListener('input', (ev) => {
      if (ev.target.id === 'inp-search') { State.searchQuery = ev.target.value; render(); const el = document.getElementById('inp-search'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }
      if (ev.target.classList.contains('co-field')) {
        State.profile = {
          ...State.profile,
          name: document.getElementById('co-name')?.value || '',
          phone: MB.cleanPhone(document.getElementById('co-phone')?.value || ''),
          address: document.getElementById('co-address')?.value || '',
          village: document.getElementById('co-village')?.value || '',
          pincode: (document.getElementById('co-pin')?.value || '').replace(/\D/g, '').slice(0, 6),
          note: document.getElementById('co-note')?.value || ''
        };
        MB.Storage.saveProfile(State.profile);
      }
    });

    document.addEventListener('change', async (ev) => {
      if (ev.target.id === 'sel-sort') { State.sortMode = ev.target.value; render(); }
      if (ev.target.id === 'sel-size-filter') { State.sizeFilter = ev.target.value; render(); }
      if (ev.target.id === 'sel-price-filter') { State.priceFilter = ev.target.value; render(); }
      if (ev.target.id === 'chk-coins') { State.useMiniCoins = ev.target.checked; render(); }
      if (ev.target.name === 'paymode') { State.paymentMode = ev.target.value; render(); }
      if (ev.target.id === 'sel-hud-voice') {
        const cur = MB.JarvisMemoryStore.loadProfile();
        MB.JarvisMemoryStore.saveProfile({ ...cur, preferredVoiceName: ev.target.value });
      }
      if (ev.target.id === 'inp-photo-search' && ev.target.files?.[0]) {
        const name = ev.target.files[0].name || '';
        const tokens = name.toLowerCase().replace(/\.[a-z0-9]+$/, '').split(/[^a-z\u0900-\u097f]+/).filter((w) => w.length > 2);
        const terms = []; State.products.forEach((p) => { terms.push(p.category); if (p.color) terms.push(p.color); p.name.split(/\s+/).forEach((w) => { if (w.length > 2) terms.push(w); }); });
        const hit = tokens.map((tk) => terms.find((tm) => tm.toLowerCase() === tk)).find(Boolean);
        if (hit) { State.photoFilterLabel = hit; State.searchQuery = hit; State.selectedCategory = ''; State.screen = 'HOME'; showToast(t('photoFound', { q: hit })); render(); }
        else showToast(t('photoNotFound'), true);
      }
      if (ev.target.id === 'inp-pay-shot' && ev.target.files?.[0] && State.activePayOrder) {
        const dataUrl = await MB.WhatsAppHelper.compressImageFile(ev.target.files[0]);
        if (!dataUrl) return showToast(t('genericErr'), true);
        const o = State.activePayOrder;
        const payer = document.getElementById('inp-pay-name')?.value.trim() || o.name;
        const utr = document.getElementById('inp-pay-utr')?.value.trim() || o.paymentUtr;
        const upd = { ...o, paymentStatus: 'claimed', paymentScreenshot: dataUrl, paymentPayerName: payer, paymentUtr: utr, paymentTimeIso: MB.nowIso() };
        if (o.proof !== 'local') await MB.Supabase.uploadPaymentScreenshot(o.orderCode, o.phone, dataUrl).catch(() => {});
        MB.Storage.upsertOrder(upd); State.activePayOrder = upd; mergeStoreData(); showToast(t('shotDone')); render();
      }
      if (ev.target.id === 'inp-wa-photo' && ev.target.files?.[0]) {
        const dataUrl = await MB.WhatsAppHelper.compressImageFile(ev.target.files[0]);
        if (dataUrl) sendSupportMessage('', dataUrl);
      }
      if (ev.target.id === 'inp-prod-photo' && ev.target.files?.[0]) {
        State.ownerPickedPhoto = await MB.WhatsAppHelper.compressImageFile(ev.target.files[0], 900, 0.78, 320000);
        render();
      }
      if (ev.target.id === 'inp-shop-qr' && ev.target.files?.[0]) {
        const dataUrl = await MB.WhatsAppHelper.compressImageFile(ev.target.files[0], 960, 0.82, 420000);
        if (dataUrl) {
          const cur = MB.Storage.getSettings('owner_settings') || State.settings;
          MB.Storage.saveSettings('owner_settings', { ...cur, shopQrImage: dataUrl });
          mergeStoreData(); showToast('दुकान का QR स्कैनर सेव हुआ ✓'); render();
        }
      }
      if (ev.target.id === 'inp-import-backup' && ev.target.files?.[0]) {
        const txt = await ev.target.files[0].text();
        try {
          const count = MB.Storage.importBackupJson(txt);
          mergeStoreData(); showToast(`बैकअप रिस्टोर हुआ (${count} प्रोडक्ट) ✓`); render();
        } catch { showToast('यह सही MINI BAZAAR बैकअप फ़ाइल नहीं है।', true); }
      }
    });

    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' && ev.target.id === 'inp-wa-chat') {
        const txt = ev.target.value; if (txt.trim()) { ev.target.value = ''; sendSupportMessage(txt, null); }
      }
    });
  }

  async function sendSupportMessage(text, photoDataUrl) {
    const clean = (text || '').trim();
    if (!clean && !photoDataUrl) return;
    const userMsg = { id: `c_${Date.now()}`, sender: 'customer', text: clean, photo: photoDataUrl || '', createdAt: MB.nowIso(), recommendedProductIds: [] };
    State.supportMessages = [...State.supportMessages, userMsg];
    State.goluTyping = true;
    MB.Storage.saveSupportMessages(State.supportMessages);
    render();

    if (!State.supportLocalOnly && State.supportToken) {
      MB.Supabase.supportSend(State.supportPhone, State.supportToken, clean, photoDataUrl).catch(() => {});
    }
    setTimeout(() => {
      const res = MB.GoluAssistant.reply(clean, !!photoDataUrl, State.lang, State.products, State.offers, State.settings, State.orders, State.supportName);
      const gMsg = { id: `g_${Date.now()}`, sender: 'golu', text: `🤖 Golu: ${res.text}`, photo: '', createdAt: MB.nowIso(), recommendedProductIds: res.recommendedProductIds };
      State.supportMessages = [...State.supportMessages, gMsg];
      State.goluTyping = false;
      MB.Storage.saveSupportMessages(State.supportMessages);
      if (!State.supportLocalOnly && State.supportToken) MB.Supabase.supportAiReply(State.supportPhone, State.supportToken, gMsg.text).catch(() => {});
      if (res.shouldEscalateToOwner) MB.Storage.logAudit('SUPPORT_ESCALATION', `${State.supportName}: ${clean.slice(0, 80)}`);
      render();
    }, 520);
  }

  async function bootstrap() {
    await MB.Storage.init();
    State.lang = MB.Storage.getString('pref_lang', 'en');
    State.deliverPin = MB.Storage.getString('pref_deliver_pin', '');
    State.deliverArea = MB.Storage.getString('pref_deliver_area', '');
    State.profile = MB.Storage.getProfile();
    State.cart = MB.Storage.getCart();
    State.wishlist = MB.Storage.getWishlist();
    State.recentViewedIds = MB.Storage.getRecent();
    State.liveProductsCache = MB.Storage.getCachedLiveProducts();
    State.liveOffersCache = MB.Storage.getCachedLiveOffers();
    State.liveSettingsCache = MB.Storage.getSettings('cached_live_settings');
    State.supportMessages = MB.Storage.getSupportMessages();
    State.supportToken = MB.Storage.getString('sup_token', '');
    State.supportName = MB.Storage.getString('sup_name', State.profile.name);
    State.supportPhone = MB.Storage.getString('sup_phone', State.profile.phone);
    State.supportStarted = MB.Storage.getString('sup_started') === '1' && State.supportPhone.length === 10;
    State.supportLocalOnly = !State.supportToken;

    mergeStoreData();
    State.isLoading = State.products.length === 0;
    setupEvents();
    render();

    loadLiveShop(false);
    refreshOrdersLive();
    setInterval(() => { loadLiveShop(true); refreshOrdersLive(); }, 60000);

    // Sale countdown + hero carousel tick
    clearInterval(saleTickTimer);
    saleTickTimer = setInterval(() => {
      const strip = document.getElementById('sale-countdown-strip');
      const lbl = document.getElementById('sale-timer-txt');
      if (strip && lbl) {
        const rem = Math.max(0, Number(strip.dataset.end) - Date.now());
        if (rem <= 0) { strip.remove(); return; }
        const d = Math.floor(rem / 86400000), h = Math.floor((rem % 86400000) / 3600000), m = Math.floor((rem % 3600000) / 60000), s = Math.floor((rem % 60000) / 1000);
        lbl.textContent = `${String(d).padStart(2,'0')}d : ${String(h).padStart(2,'0')}h : ${String(m).padStart(2,'0')}m : ${String(s).padStart(2,'0')}s`;
      }
    }, 1000);

    clearInterval(heroTimer);
    heroTimer = setInterval(() => {
      if (State.screen === 'HOME') { State.heroIdx++; render(); }
    }, 3800);
  }

  bootstrap();
})(window);
