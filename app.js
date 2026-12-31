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
    settings: { shopName: 'Mini Bazaar', shopAddress: 'Jui Khurd, Bhiwani, Haryana', upiId: '', whatsappNumber: '', deliveryCharge: 0, freeDeliveryAbove: 0, deliveryTime: '2-3', announcement: '', saleName: '', saleEndsAt: '', gstNumber: '', shopQrImage: '' },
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

    profile: { name: '', phone: '', address: '', village: '', pincode: '', note: '', customerToken: '', customerPhone: '', tokenProof: false, miniCoins: 50 },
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
    jarvisCoreState: 'IDLE',
    jarvisAmp: 0,
    jarvisMuted: false,
    jarvisPendingConfirm: null,
    jarvisHudTab: 'MEMORY',
    showJarvisHud: false,

    modal: null // 'lang', 'pin', 'sizeGuide', 'khataParty', 'shotPreview', 'confirmClearOwner'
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

  // ---- Renderers ----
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
        <div class="fk-logo" id="btn-owner-entry" title="Mini Bazaar Owner">Mini <span>Bazaar</span></div>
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
