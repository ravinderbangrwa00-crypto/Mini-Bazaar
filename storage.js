(function (w) {
  const MB = (w.MB = w.MB || {});

  const DB_NAME = 'mini_bazaar_offline_web_v1';
  const STORE_NAME = 'blobs';
  const LS_PREFIX = 'mb_kv_';
  const BLOB_KEYS = new Set([
    'cached_live_products', 'cached_live_offers', 'cached_live_settings',
    'owner_settings', 'owner_products', 'orders', 'support_messages',
    'jarvis_memories_v2', 'jarvis_behaviors_v2', 'jarvis_reminders_v2',
    'jarvis_conversation_v2', 'jarvis_logs_v2', 'jarvis_profile_v2'
  ]);

  const memCache = Object.create(null);
  let idbInstance = null;

  function openIdb() {
    return new Promise((resolve) => {
      if (!w.indexedDB) return resolve(null);
      try {
        const req = w.indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch { resolve(null); }
    });
  }

  function idbPut(key, val) {
    if (!idbInstance) return;
    try {
      const tx = idbInstance.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(val, key);
    } catch {}
  }

  function idbDelete(key) {
    if (!idbInstance) return;
    try {
      const tx = idbInstance.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(key);
    } catch {}
  }

  function idbReadAll() {
    return new Promise((resolve) => {
      if (!idbInstance) return resolve();
      try {
        const tx = idbInstance.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.openCursor();
        req.onsuccess = (e) => {
          const cursor = e.target.result;
          if (cursor) {
            memCache[cursor.key] = cursor.value;
            cursor.continue();
          } else resolve();
        };
        req.onerror = () => resolve();
      } catch { resolve(); }
    });
  }

  const Storage = {
    async init() {
      // Load localStorage keys first
      try {
        for (let i = 0; i < w.localStorage.length; i++) {
          const k = w.localStorage.key(i);
          if (k && k.startsWith(LS_PREFIX)) {
            memCache[k.slice(LS_PREFIX.length)] = w.localStorage.getItem(k);
          }
        }
      } catch {}
      idbInstance = await openIdb();
      await idbReadAll();
    },

    getString(key, fallback = '') {
      if (Object.prototype.hasOwnProperty.call(memCache, key) && memCache[key] != null) {
        return String(memCache[key]);
      }
      try {
        const ls = w.localStorage.getItem(LS_PREFIX + key);
        if (ls != null) return ls;
      } catch {}
      return fallback;
    },

    putString(key, value) {
      const str = String(value);
      memCache[key] = str;
      if (BLOB_KEYS.has(key) || str.length > 80000) {
        if (idbInstance) {
          idbPut(key, str);
          try { w.localStorage.removeItem(LS_PREFIX + key); } catch {}
          return;
        }
      }
      try {
        w.localStorage.setItem(LS_PREFIX + key, str);
      } catch {
        // Fallback to IndexedDB on localStorage quota exceeded
        idbPut(key, str);
      }
    },

    getJson(key, fallback) {
      const raw = this.getString(key, '');
      if (!raw) return fallback;
      try { return JSON.parse(raw); } catch { return fallback; }
    },

    putJson(key, val) {
      this.putString(key, JSON.stringify(val));
    },

    // Domain collections
    getOwnerProducts() { return this.getJson('owner_products', []); },
    saveOwnerProducts(list) { this.putJson('owner_products', list); },
    upsertOwnerProduct(p) {
      const list = this.getOwnerProducts();
      const idx = list.findIndex((x) => x.id === p.id);
      if (idx >= 0) list[idx] = p; else list.unshift(p);
      this.saveOwnerProducts(list);
    },
    deleteOwnerProduct(id) {
      this.saveOwnerProducts(this.getOwnerProducts().filter((x) => x.id !== id));
    },

    getCachedLiveProducts() { return this.getJson('cached_live_products', []); },
    saveCachedLiveProducts(list) { this.putJson('cached_live_products', list); },

    getCachedLiveOffers() { return this.getJson('cached_live_offers', []); },
    saveCachedLiveOffers(list) { this.putJson('cached_live_offers', list); },

    getOwnerOffers() { return this.getJson('owner_offers', []); },
    saveOwnerOffers(list) { this.putJson('owner_offers', list); },

    getCoupons() { return this.getJson('coupons', []); },
    saveCoupons(list) { this.putJson('coupons', list); },

    getSettings(key) { return this.getJson(key, null); },
    saveSettings(key, s) { this.putJson(key, s); },

    getProfile() {
      return Object.assign(
        { name: '', phone: '', address: '', village: '', pincode: '', note: '', customerToken: '', customerPhone: '', tokenProof: false, miniCoins: 50 },
        this.getJson('customer_profile', {})
      );
    },
    saveProfile(p) { this.putJson('customer_profile', p); },

    getCart() { return this.getJson('cart', {}); },
    saveCart(c) { this.putJson('cart', c); },

    getWishlist() { return this.getJson('wishlist', {}); },
    saveWishlist(wl) { this.putJson('wishlist', wl); },

    getRecent() { return this.getJson('recent_views', []); },
    saveRecent(ids) { this.putJson('recent_views', (ids || []).slice(0, 12)); },

    getAllOrders() { return this.getJson('orders', []); },
    saveAllOrders(list) { this.putJson('orders', list.slice(0, 150)); },
    upsertOrder(order) {
      if (!order || !order.orderCode) return;
      const list = this.getAllOrders();
      const idx = list.findIndex((o) => o.orderCode === order.orderCode);
      if (idx >= 0) list[idx] = order; else list.unshift(order);
      this.saveAllOrders(list);
    },
    getOrder(code) {
      return this.getAllOrders().find((o) => o.orderCode === code) || null;
    },
    getOrdersByPhone(phoneRaw) {
      const target = MB.cleanPhone(phoneRaw);
      if (target.length !== 10) return [];
      return this.getAllOrders().filter((o) => MB.cleanPhone(o.phone) === target);
    },

    getSupportMessages() { return this.getJson('support_messages', []); },
    saveSupportMessages(msgs) { this.putJson('support_messages', (msgs || []).slice(-80)); },

    getSales() { return this.getJson('sales', []); },
    saveSales(list) { this.putJson('sales', list); },

    getExpenses() { return this.getJson('expenses', []); },
    saveExpenses(list) { this.putJson('expenses', list); },

    getPurchases() { return this.getJson('purchases', []); },
    savePurchases(list) { this.putJson('purchases', list); },

    getParties() { return this.getJson('khata_parties', []); },
    saveParties(list) { this.putJson('khata_parties', list); },
    getKhataEntries(partyId) {
      return this.getJson('khata_entries', []).filter((e) => e.partyId === partyId);
    },
    insertKhataEntry(entry) {
      const list = this.getJson('khata_entries', []);
      list.unshift(entry);
      this.putJson('khata_entries', list);
    },
    deleteParty(partyId) {
      this.saveParties(this.getParties().filter((p) => p.id !== partyId));
      this.putJson('khata_entries', this.getJson('khata_entries', []).filter((e) => e.partyId !== partyId));
    },

    logAudit(action, detail) {
      const logs = this.getJson('audit_logs', []);
      logs.unshift({ id: Date.now(), action, detail, timestampIso: MB.nowIso() });
      this.putJson('audit_logs', logs.slice(0, 100));
    },
    getAuditLogs() { return this.getJson('audit_logs', []); },

    // Doctor Diagnostics & Auto-Repair
    runIntegrityScan() {
      const ownerProducts = this.getOwnerProducts();
      const cached = this.getCachedLiveProducts();
      const validIds = new Set([...ownerProducts, ...cached].map((p) => p.id));
      const negStock = ownerProducts.filter((p) => p.qty < 0 || (p.sizes || []).some((s) => s.qty < 0)).length;
      const mismatch = ownerProducts.filter((p) => p.sizes && p.sizes.length && !p.sizesShared && p.qty !== p.sizes.reduce((a, b) => a + b.qty, 0)).length;
      const cart = this.getCart();
      const orphanCart = Object.values(cart).filter((ci) => !validIds.has(ci.productId) || ci.qty <= 0).length;
      const settings = this.getSettings('owner_settings') || this.getSettings('cached_live_settings') || {};
      const missingPay = !settings.upiId && !settings.shopQrImage;

      let totalBytes = 0;
      let keyCount = 0;
      for (const [k, v] of Object.entries(memCache)) {
        keyCount++;
        totalBytes += (v || '').length;
      }

      const issues = [];
      if (negStock > 0) issues.push({ code: 'neg_stock', title: `${negStock} product mein negative stock hai`, severity: 'critical', fixable: true });
      if (mismatch > 0) issues.push({ code: 'size_mismatch', title: `${mismatch} product mein size total aur stock mismatch hai`, severity: 'warn', fixable: true });
      if (orphanCart > 0) issues.push({ code: 'orphan_cart', title: `${orphanCart} purane cart item hataye ja sakte hain`, severity: 'warn', fixable: true });
      if (missingPay) issues.push({ code: 'no_payment', title: 'Shop QR photo ya UPI ID abhi set nahi hai', severity: 'warn', fixable: false });
      if (issues.length === 0) issues.push({ code: 'all_ok', title: 'Database, stock aur cache bilkul healthy hain', severity: 'ok', fixable: false });

      return {
        dbIntegrity: 'ok',
        blobFileCount: keyCount,
        blobSizeKb: Math.round(totalBytes / 1024),
        tempFileCount: 0,
        negativeStockCount: negStock,
        mismatchedSizeStockCount: mismatch,
        invalidCartItemCount: orphanCart,
        oversizedLegacyRows: 0,
        missingPaymentSetup: missingPay,
        securityConfigured: MB.Security.isConfigured(),
        issues,
        isHealthy: issues.every((i) => i.severity === 'ok')
      };
    },

    performAutoRepair() {
      let productsRepaired = 0;
      const prods = this.getOwnerProducts().map((p) => {
        const cleanSizes = (p.sizes || []).map((s) => (s.qty < 0 ? { ...s, qty: 0 } : s));
        const expectedQty = (cleanSizes.length && !p.sizesShared) ? cleanSizes.reduce((a, b) => a + b.qty, 0) : Math.max(0, p.qty);
        const cleanSell = Math.max(0, p.sellPrice);
        const cleanMrp = Math.max(cleanSell, p.mrp || cleanSell);
        const cleanCost = Math.max(0, p.costPrice || 0);
        if (expectedQty !== p.qty || cleanSell !== p.sellPrice || cleanMrp !== p.mrp || cleanCost !== p.costPrice || JSON.stringify(cleanSizes) !== JSON.stringify(p.sizes)) {
          productsRepaired++;
          return { ...p, qty: expectedQty, sizes: cleanSizes, sellPrice: cleanSell, mrp: cleanMrp, costPrice: cleanCost };
        }
        return p;
      });
      if (productsRepaired > 0) this.saveOwnerProducts(prods);

      const validIds = new Set([...prods, ...this.getCachedLiveProducts()].map((p) => p.id));
      const cart = this.getCart();
      let orphanRemoved = 0;
      const cleanCart = {};
      for (const [k, v] of Object.entries(cart)) {
        if (validIds.has(v.productId) && v.qty > 0) cleanCart[k] = v;
        else orphanRemoved++;
      }
      if (orphanRemoved > 0) this.saveCart(cleanCart);

      const summary = { tempFilesRemoved: 0, oversizedRowsRemoved: 0, productsRepaired, orphanedCartItemsRemoved: orphanRemoved, totalFixed: productsRepaired + orphanRemoved };
      this.logAudit('JARVIS_REPAIR', `Fixed ${summary.totalFixed} items (prod=${productsRepaired}, cart=${orphanRemoved})`);
      return summary;
    },

    exportBackupJson() {
      return JSON.stringify({
        version: 2,
        exportedAt: MB.nowIso(),
        products: this.getOwnerProducts(),
        sales: this.getSales().map((s) => ({
          id: s.id, billNo: s.billNo, productId: s.productId, name: s.productName, size: s.size,
          qty: s.qty, price: s.unitPrice, cost: s.unitCost * s.qty, total: s.total,
          gstAmount: s.gstAmount, paymentMode: s.paymentMode, customerName: s.customerName,
          customerPhone: s.customerPhone, date: s.dateIso
        })),
        expenses: this.getExpenses().map((e) => ({
          id: e.id, name: e.title, category: e.category, amount: e.amount, note: e.note, date: e.dateIso
        })),
        parties: this.getParties()
      }, null, 2);
    },

    importBackupJson(raw) {
      const root = JSON.parse(raw);
      if (!Array.isArray(root.products)) throw new Error('Invalid backup file: missing products');
      const prods = root.products.map((p, idx) => ({
        id: p.id || Date.now() + idx,
        name: String(p.name || 'Item'),
        category: String(p.category || p.cat || 'Shirt'),
        color: String(p.color || ''),
        qty: Number(p.qty || 0),
        sizes: Array.isArray(p.sizes) ? p.sizes : [],
        sizesShared: !!p.sizesShared,
        sellPrice: Number(p.sellPrice ?? p.price ?? 0),
        mrp: Number(p.mrp ?? p.sellPrice ?? p.price ?? 0),
        costPrice: Number(p.costPrice ?? p.cost ?? 0),
        description: String(p.description || ''),
        videoUrl: String(p.videoUrl || ''),
        featured: !!p.featured,
        trending: !!p.trending,
        soldQty: Number(p.soldQty || 0),
        photos: Array.isArray(p.photos) ? p.photos : [],
        createdAt: p.createdAt || MB.nowIso(),
        isLocalOwnerItem: true,
        sku: String(p.sku || ''),
        gstPercent: Number(p.gstPercent ?? 5)
      }));
      this.saveOwnerProducts(prods);

      if (Array.isArray(root.sales)) {
        this.saveSales(root.sales.map((s, i) => {
          const q = Math.max(1, Number(s.qty || 1));
          const tot = Number(s.total || 0);
          return {
            id: s.id || Date.now() + i, billNo: s.billNo || `B-${i + 1}`, productId: s.productId || 0,
            productName: s.name || s.productName || 'Item', size: s.size || '', qty: q,
            unitPrice: Number(s.price || tot / q), unitCost: Number(s.cost || 0) / q, total: tot,
            gstAmount: Number(s.gstAmount || 0), paymentMode: s.paymentMode || 'Cash',
            customerName: s.customerName || '', customerPhone: s.customerPhone || '', dateIso: s.date || s.dateIso || MB.nowIso()
          };
        }));
      }
      if (Array.isArray(root.expenses)) {
        this.saveExpenses(root.expenses.map((e, i) => ({
          id: e.id || Date.now() + i, title: e.name || e.title || 'Expense',
          category: e.category || 'Other', amount: Number(e.amount || 0), note: e.note || '', dateIso: e.date || e.dateIso || MB.nowIso()
        })));
      }
      if (Array.isArray(root.parties)) this.saveParties(root.parties);
      this.logAudit('RESTORE_BACKUP', `Restored ${prods.length} products from JSON backup`);
      return prods.length;
    },

    clearAllOwnerData() {
      this.saveOwnerProducts([]);
      this.saveSales([]);
      this.saveExpenses([]);
      this.savePurchases([]);
      this.saveParties([]);
      this.putJson('khata_entries', []);
      this.saveCoupons([]);
      this.saveOwnerOffers([]);
      this.logAudit('CLEAR_DATA', 'Owner cleared all local business records');
    }
  };
  MB.Storage = Storage;

  // PBKDF2-SHA256 Security Manager (mirrors SecurityManager.kt)
  function bufToB64(buf) {
    const bytes = new Uint8Array(buf);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }
  function b64ToBuf(b64) {
    const bin = atob(b64);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr;
  }
  async function pbkdf2Hash(secret, saltBytes) {
    if (w.crypto && w.crypto.subtle) {
      const enc = new TextEncoder();
      const keyMat = await w.crypto.subtle.importKey('raw', enc.encode(secret), { name: 'PBKDF2' }, false, ['deriveBits']);
      const bits = await w.crypto.subtle.deriveBits(
        { name: 'PBKDF2', salt: saltBytes, iterations: 10000, hash: 'SHA-256' },
        keyMat,
        256
      );
      return bufToB64(bits);
    }
    // Fallback if crypto.subtle unavailable (e.g., insecure HTTP non-localhost)
    let h = 2166136261;
    const combined = secret + ':' + bufToB64(saltBytes);
    for (let i = 0; i < combined.length; i++) {
      h ^= combined.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return 'fb_' + (h >>> 0).toString(16);
  }
  function constTimeEqual(a, b) {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  }

  MB.Security = {
    isConfigured() { return !!Storage.getString('sec_pass_hash', ''); },
    getUsername() { return Storage.getString('sec_username', ''); },
    hasPin() { return !!Storage.getString('sec_pin_hash', ''); },
    getLockoutRemainingSeconds() {
      const until = Number(Storage.getString('sec_lockout_until', '0'));
      const diff = until - Date.now();
      return diff > 0 ? Math.ceil(diff / 1000) : 0;
    },
    async setupCredentials(username, password, pin = '') {
      const user = (username || '').trim();
      if (user.length < 3) throw new Error('Username must be at least 3 characters');
      if (!password || password.length < 6) throw new Error('Password must be at least 6 characters');
      if (pin && !/^\d{4,8}$/.test(pin)) throw new Error('PIN must be 4 to 8 digits');

      const salt = new Uint8Array(16);
      if (w.crypto && w.crypto.getRandomValues) w.crypto.getRandomValues(salt);
      const hash = await pbkdf2Hash(password, salt);
      Storage.putString('sec_username', user);
      Storage.putString('sec_salt', bufToB64(salt));
      Storage.putString('sec_pass_hash', hash);
      Storage.putString('sec_failed', '0');
      Storage.putString('sec_lockout_until', '0');

      if (pin) {
        const pSalt = new Uint8Array(16);
        if (w.crypto && w.crypto.getRandomValues) w.crypto.getRandomValues(pSalt);
        Storage.putString('sec_pin_salt', bufToB64(pSalt));
        Storage.putString('sec_pin_hash', await pbkdf2Hash(pin, pSalt));
      }
    },
    async verifyPassword(username, password) {
      const rem = this.getLockoutRemainingSeconds();
      if (rem > 0) return { ok: false, lockedSeconds: rem };
      const storedUser = this.getUsername();
      const saltB64 = Storage.getString('sec_salt', '');
      const expected = Storage.getString('sec_pass_hash', '');
      if (!saltB64 || !expected) return { ok: false, remainingTries: 0 };
      const actual = await pbkdf2Hash(password, b64ToBuf(saltB64));
      if (storedUser.toLowerCase() === (username || '').trim().toLowerCase() && constTimeEqual(expected, actual)) {
        Storage.putString('sec_failed', '0');
        Storage.putString('sec_lockout_until', '0');
        return { ok: true };
      }
      return this._recordFailure();
    },
    async verifyPin(pin) {
      const rem = this.getLockoutRemainingSeconds();
      if (rem > 0) return { ok: false, lockedSeconds: rem };
      const saltB64 = Storage.getString('sec_pin_salt', '');
      const expected = Storage.getString('sec_pin_hash', '');
      if (!saltB64 || !expected) return { ok: false, remainingTries: 0 };
      const actual = await pbkdf2Hash(pin, b64ToBuf(saltB64));
      if (constTimeEqual(expected, actual)) {
        Storage.putString('sec_failed', '0');
        Storage.putString('sec_lockout_until', '0');
        return { ok: true };
      }
      return this._recordFailure();
    },
    _recordFailure() {
      const attempts = Number(Storage.getString('sec_failed', '0')) + 1;
      if (attempts >= 5) {
        Storage.putString('sec_failed', '0');
        Storage.putString('sec_lockout_until', String(Date.now() + 30000));
        return { ok: false, lockedSeconds: 30 };
      }
      Storage.putString('sec_failed', String(attempts));
      return { ok: false, remainingTries: 5 - attempts };
    }
  };

  // Supabase Live Storefront + RPC Client (mirrors SupabaseClient.kt)
  const SB_URL = 'https://nqxosywsadcdwaznsntr.supabase.co';
  const SB_KEY = 'sb_publishable_Pco6YJbMhN92zN1kVVLwhw_d72Fxp6Y';

  async function sbGet(path) {
    const res = await fetch(`${SB_URL}/rest/v1/${path}`, {
      headers: { apikey: SB_KEY, authorization: `Bearer ${SB_KEY}`, accept: 'application/json' }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  async function sbRpc(fn, payload) {
    const res = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: {
        apikey: SB_KEY, authorization: `Bearer ${SB_KEY}`,
        'content-type': 'application/json', accept: 'application/json'
      },
      body: JSON.stringify(payload)
    });
    const text = await res.text();
    if (!res.ok) throw new Error(text || `HTTP ${res.status}`);
    if (!text || text.trim() === 'null') return null;
    return JSON.parse(text);
  }

  function parseRemoteProduct(r) {
    let sizes = [];
    let shared = false;
    if (Array.isArray(r.size_stock) && r.size_stock.length > 0) {
      sizes = r.size_stock.map((s) => ({ size: String(s.size || ''), qty: Number(s.qty || 0) }));
    } else if (r.size) {
      let tokens = String(r.size).split(/[\/,]/).map((s) => s.trim()).filter(Boolean);
      if (tokens.length === 1) {
        const parts = tokens[0].split(/\s+/).filter(Boolean);
        if (parts.length > 1 && parts.every((x) => /^(XS|S|M|L|XL|XXL|XXXL|\d{1,2})$/i.test(x))) tokens = parts;
      }
      const q = Number(r.qty || 0);
      if (tokens.length > 1) { sizes = tokens.map((s) => ({ size: s, qty: q })); shared = true; }
      else if (tokens.length === 1) sizes = [{ size: tokens[0], qty: q }];
    }
    const photos = (Array.isArray(r.photo_urls) ? r.photo_urls : []).map(MB.sanitizeImageUrl).filter(Boolean);
    const videoUrl = (r.video_url || '').trim().startsWith('https://') ? r.video_url.trim() : '';
    return {
      id: Number(r.id), name: String(r.name || ''), category: String(r.category || ''), color: String(r.color || ''),
      qty: Number(r.qty || 0), sizes, sizesShared: shared, sellPrice: Number(r.sell_price || 0),
      mrp: Number(r.mrp || 0), costPrice: 0, description: String(r.description || ''), videoUrl,
      featured: !!r.featured, trending: !!r.trending, soldQty: Number(r.sold_qty || 0),
      photos, createdAt: String(r.created_at || ''), isLocalOwnerItem: false, sku: '', gstPercent: 5
    };
  }

  function parseRemoteOrder(o, defaultProof) {
    return {
      orderCode: String(o.order_code || ''),
      name: String(o.name || ''),
      phone: MB.cleanPhone(o.phone),
      customerToken: String(o.customer_token || ''),
      address: String(o.address || ''),
      village: String(o.village || ''),
      pincode: String(o.pincode || ''),
      note: String(o.note || ''),
      status: String(o.status || 'new'),
      paymentStatus: String(o.payment_status || 'pending'),
      paymentMode: String(o.payment_mode || 'UPI'),
      paymentUtr: '', paymentPayerName: '', paymentTimeIso: '', paymentScreenshot: '',
      paymentRejectionReason: String(o.payment_rejection_reason || ''),
      verificationStatus: 'pending',
      items: (Array.isArray(o.items) ? o.items : []).map((it) => ({
        productId: Number(it.product_id || 0), name: String(it.name || ''),
        size: String(it.size || ''), qty: Number(it.qty || 1), price: Number(it.price || 0), photoUrl: ''
      })),
      subtotal: Number(o.subtotal || 0),
      discount: Number(o.discount || 0),
      deliveryCharge: Number(o.delivery_charge || 0),
      grandTotal: Number(o.grand_total || 0),
      offerLabel: String(o.offer_label || ''),
      proof: defaultProof,
      createdAt: String(o.created_at || '')
    };
  }

  MB.Supabase = {
    async fetchLiveShop() {
      const [prodsRaw, offersRaw, settingsRaw] = await Promise.all([
        sbGet('mb_products?select=*&visible_online=eq.true&order=id.asc'),
        sbGet('mb_offers?select=*&active=eq.true&order=id.desc'),
        sbGet('mb_settings?select=key,value')
      ]);
      const map = {};
      (settingsRaw || []).forEach((r) => { if (r.key !== 'shopPhone') map[r.key] = r.value; });
      return {
        products: (prodsRaw || []).map(parseRemoteProduct),
        offers: (offersRaw || []).map((r) => ({
          id: Number(r.id), title: String(r.title || ''), subtitle: String(r.subtitle || ''),
          kind: String(r.kind || 'b2g1'), value: Number(r.value || 0), buyCategory: String(r.buy_category || ''),
          buyProductIds: r.buy_product_ids || [], freeProductId: r.free_product_id || null,
          comboProductIds: r.combo_product_ids || [], active: !!r.active, isLocal: false
        })),
        settings: {
          shopName: 'Mini Bazaar',
          shopAddress: map.shopAddress || 'Jui Khurd, Bhiwani, Haryana',
          upiId: map.upiId || '',
          whatsappNumber: '',
          deliveryCharge: parseInt(map.deliveryCharge || '0', 10) || 0,
          freeDeliveryAbove: parseInt(map.freeDeliveryAbove || '0', 10) || 0,
          deliveryTime: map.deliveryTime || '2-3',
          announcement: map.announcement || '',
          saleName: map.saleName || '',
          saleEndsAt: map.saleEndsAt || '',
          gstNumber: '',
          shopQrImage: ''
        }
      };
    },
    async placeOrder(orderCode, name, phone, address, village, pincode, paymentMode, note, items) {
      const res = await sbRpc('mb_place_order', {
        p_order: { order_code: orderCode, name: name.trim(), phone: MB.cleanPhone(phone), address: address.trim(), village: village.trim(), pincode: pincode.trim(), payment_mode: paymentMode, note: note.trim() },
        p_items: items.map((i) => ({ product_id: i.productId, size: i.size, qty: i.qty }))
      });
      return parseRemoteOrder(res, 'placed');
    },
    async trackOrder(code, phone) {
      const res = await sbRpc('mb_track_order', { p_code: code.trim().toUpperCase(), p_phone: MB.cleanPhone(phone) });
      return res ? parseRemoteOrder(res, 'tracked') : null;
    },
    async fetchMyOrders(phone, token) {
      const arr = await sbRpc('mb_my_orders', { p_phone: MB.cleanPhone(phone), p_token: token });
      if (!Array.isArray(arr)) return [];
      return arr.filter((o) => MB.cleanPhone(o.phone) === MB.cleanPhone(phone) && o.customer_token === token)
        .map((o) => parseRemoteOrder(o, 'token'));
    },
    async uploadPaymentScreenshot(code, phone, dataUrl) {
      const res = await sbRpc('mb_upload_payment', { p_code: code.trim().toUpperCase(), p_phone: MB.cleanPhone(phone), p_screenshot: dataUrl });
      return res ? parseRemoteOrder(res, 'tracked') : null;
    },
    async cancelOrder(code, phone) {
      const res = await sbRpc('mb_cancel_order', { p_code: code.trim().toUpperCase(), p_phone: MB.cleanPhone(phone) });
      return res ? parseRemoteOrder(res, 'tracked') : null;
    },
    async notifyStock(productId, productName, size, color, name, phone) {
      await sbRpc('mb_notify_stock', { p_product_id: productId, p_product_name: productName, p_size: size, p_color: color, p_name: name.trim(), p_phone: MB.cleanPhone(phone) });
    },
    async supportStart(name, phone, orderCode = '', token = '') {
      const res = await sbRpc('mb_support_start', { p_name: name.trim(), p_phone: MB.cleanPhone(phone), p_order_code: orderCode.trim().toUpperCase(), p_token: token });
      if (!res || !res.thread || !res.thread.token) return null;
      return { token: res.thread.token, messages: parseSupMsgs(res.messages) };
    },
    async supportMy(phone, token) {
      const res = await sbRpc('mb_support_my', { p_phone: MB.cleanPhone(phone), p_token: token });
      if (!res || !res.thread || !res.thread.token) return null;
      return { token: res.thread.token, messages: parseSupMsgs(res.messages) };
    },
    async supportSend(phone, token, text, photoDataUrl) {
      await sbRpc('mb_support_send', { p_phone: MB.cleanPhone(phone), p_token: token, p_text: text, p_photo: photoDataUrl || null });
    },
    async supportAiReply(phone, token, text) {
      return await sbRpc('mb_support_ai_reply', { p_phone: MB.cleanPhone(phone), p_token: token, p_text: text });
    },
    async lookupPincodeArea(pin) {
      if (!/^[1-9]\d{5}$/.test(pin)) return null;
      try {
        const res = await fetch(`https://api.postalpincode.in/pincode/${pin}`);
        if (!res.ok) return null;
        const arr = await res.json();
        const po = arr?.[0]?.PostOffice?.[0];
        if (!po) return null;
        const block = (po.Block && po.Block !== 'NA') ? po.Block : po.Name;
        return [block, po.District].filter(Boolean).join(', ') || null;
      } catch { return null; }
    }
  };

  function parseSupMsgs(arr) {
    if (!Array.isArray(arr)) return [];
    return arr.map((m, i) => {
      const text = String(m.text || '');
      const sender = m.sender === 'customer' ? 'customer' : (text.startsWith('🤖') ? 'golu' : 'owner');
      return {
        id: m.id || `srv_${i}`, sender, text,
        photo: MB.sanitizeImageUrl(m.photo), createdAt: String(m.created_at || ''), recommendedProductIds: []
      };
    });
  }
})(window);
