(function (w) {
  const MB = (w.MB = w.MB || {});

  MB.SUPPORTED_LANGUAGES = [
    { code: 'en', label: 'English', english: 'English', locale: 'en-IN', isRtl: false },
    { code: 'hi', label: 'हिंदी', english: 'Hindi', locale: 'hi-IN', isRtl: false },
    { code: 'hry', label: 'हरियाणवी', english: 'Haryanvi', locale: 'hi-IN', isRtl: false },
    { code: 'bn', label: 'বাংলা', english: 'Bengali', locale: 'bn-IN', isRtl: false },
    { code: 'ta', label: 'தமிழ்', english: 'Tamil', locale: 'ta-IN', isRtl: false },
    { code: 'te', label: 'తెలుగు', english: 'Telugu', locale: 'te-IN', isRtl: false },
    { code: 'kn', label: 'ಕನ್ನಡ', english: 'Kannada', locale: 'kn-IN', isRtl: false },
    { code: 'ml', label: 'മലയാളം', english: 'Malayalam', locale: 'ml-IN', isRtl: false },
    { code: 'mr', label: 'मराठी', english: 'Marathi', locale: 'mr-IN', isRtl: false },
    { code: 'gu', label: 'ગુજરાતી', english: 'Gujarati', locale: 'gu-IN', isRtl: false },
    { code: 'pa', label: 'ਪੰਜਾਬੀ', english: 'Punjabi', locale: 'pa-IN', isRtl: false },
    { code: 'or', label: 'ଓଡ଼ିଆ', english: 'Odia', locale: 'or-IN', isRtl: false },
    { code: 'as', label: 'অসমীয়া', english: 'Assamese', locale: 'as-IN', isRtl: false },
    { code: 'ur', label: 'اردو', english: 'Urdu', locale: 'ur-IN', isRtl: true }
  ];

  MB.CHAT_LOCAL_NOTES = {
    en: "Golu is answering here right away. If you have an order, write its Tracking ID (MB-…) in this chat and the shop will join this same chat.",
    hi: "गोलू यहीं तुरंत जवाब दे रहा है। ऑर्डर हो तो उसका Tracking ID (MB-…) इसी चैट में लिख दो — दुकान भी इसी चैट में जुड़ जाएगी।",
    hry: "गोलू यहीं तुरंत जवाब दे रहा सै। ऑर्डर हो तो उसका Tracking ID (MB-…) इसी चैट में लिख दो — दुकान भी इसी चैट में जुड़ जाएगी।",
    bn: "গোলু এখানেই সঙ্গে সঙ্গে উত্তর দিচ্ছে। অর্ডার থাকলে তার Tracking ID (MB-…) এই চ্যাটে লিখুন — দোকানও এই চ্যাটেই যোগ দেবে।",
    ta: "கோலு இங்கேயே உடனே பதில் தருகிறான். ஆர்டர் இருந்தால் அதன் Tracking ID (MB-…) இந்த அரட்டையில் எழுதுங்கள் — கடையும் இதே அரட்டையில் இணையும்.",
    te: "గోలు ఇక్కడే వెంటనే జవాబు ఇస్తున్నాడు. ఆర్డర్ ఉంటే దాని Tracking ID (MB-…) ఈ చాట్ లో రాయండి — దుకాణం కూడా ఇదే చాట్ లో చేరుతుంది.",
    kn: "ಗೋಲು ಇಲ್ಲೇ ತಕ್ಷಣ ಉತ್ತರ ಕೊಡುತ್ತಿದ್ದಾನೆ. ಆರ್ಡರ್ ಇದ್ದರೆ ಅದರ Tracking ID (MB-…) ಈ ಚಾಟ್ ನಲ್ಲಿ ಬರೆಯಿರಿ — ಅಂಗಡಿಯೂ ಇದೇ ಚಾಟ್ ಗೆ ಸೇರುತ್ತದೆ.",
    ml: "ഗോലു ഇവിടെത്തന്നെ ഉടൻ മറുപടി തരുന്നു. ഓർഡർ ഉണ്ടെങ്കിൽ അതിന്റെ Tracking ID (MB-…) ഈ ചാറ്റിൽ എഴുതൂ — കടയും ഇതേ ചാറ്റിൽ ചേരും.",
    mr: "गोलू इथेच लगेच उत्तर देत आहे. ऑर्डर असेल तर त्याचा Tracking ID (MB-…) या चॅटमध्ये लिहा — दुकानही याच चॅटमध्ये येईल.",
    gu: "ગોલુ અહીં જ તરત જવાબ આપે છે. ઓર્ડર હોય તો તેનો Tracking ID (MB-…) આ ચેટમાં લખો — દુકાન પણ આ જ ચેટમાં જોડાશે.",
    pa: "ਗੋਲੂ ਇੱਥੇ ਹੀ ਤੁਰੰਤ ਜਵਾਬ ਦੇ ਰਿਹਾ ਹੈ। ਆਰਡਰ ਹੋਵੇ ਤਾਂ ਉਸਦਾ Tracking ID (MB-…) ਇਸੇ ਚੈਟ ਵਿੱਚ ਲਿਖੋ — ਦੁਕਾਨ ਵੀ ਇਸੇ ਚੈਟ ਵਿੱਚ ਜੁੜ ਜਾਵੇਗੀ।",
    or: "ଗୋଲୁ ଏଠାରେ ହିଁ ତୁରନ୍ତ ଉତ୍ତର ଦେଉଛି। ଅର୍ଡର ଥିଲେ ତାର Tracking ID (MB-…) ଏହି ଚାଟ୍ ରେ ଲେଖନ୍ତୁ — ଦୋକାନ ବି ଏହି ଚାଟ୍ ରେ ଯୋଡ଼ି ହେବ।",
    as: "গোলুৱে ইয়াতেই লগে লগে উত্তৰ দি আছে। অৰ্ডাৰ থাকিলে তাৰ Tracking ID (MB-…) এই চেটত লিখক — দোকানখনো এই চেটতেই যোগ দিব।",
    ur: "گولو یہیں فوراً جواب دے رہا ہے۔ آرڈر ہو تو اس کی Tracking ID (MB-…) اسی چیٹ میں لکھیں — دکان بھی اسی چیٹ میں شامل ہو جائے گی۔"
  };

  MB.GOLU_AVATAR_SVG = "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" fill="#ffffff"/><circle cx="64" cy="64" r="56" fill="#fef3c7"/><path d="M22 128c4-24 22-36 42-36s38 12 42 36z" fill="#1d4ed8"/><path d="M52 92l12 18 12-18z" fill="#1e40af"/><circle cx="64" cy="54" r="22" fill="#e59866"/><path d="M42 46c0-16 10-24 22-24s22 8 22 24c-6-6-12-8-22-8s-16 2-22 8z" fill="#1e293b"/><circle cx="56" cy="53" r="2.6" fill="#111827"/><circle cx="72" cy="53" r="2.6" fill="#111827"/><path d="M56 64c4 5 12 5 16 0" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/></svg>');

  MB.HERO_BANNER_SVG = "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 320"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#172337"/><stop offset="55%" stop-color="#2874f0"/><stop offset="100%" stop-color="#7b2ff7"/></linearGradient></defs><rect width="800" height="320" fill="url(#g)"/><circle cx="680" cy="80" r="110" fill="rgba(255,229,0,0.14)"/><circle cx="740" cy="240" r="90" fill="rgba(255,255,255,0.09)"/><text x="640" y="185" font-size="110" text-anchor="middle">👕</text><text x="720" y="255" font-size="68" text-anchor="middle">🛍️</text></svg>');

  MB.I18N = {
    en: {
      home:"Home",wishlist:"Wishlist",cart:"Cart",myOrders:"My Orders",orders:"Orders",support:"Support",search:"Search",
      searchPh:"Search shirts, jeans, T-shirts…",yourShop:"Jui Khurd • Your own shop",liveStock:"● Live stock",
      welcomeT:"Welcome to Mini Bazaar!",welcomeP:"Jui's own boy, Jui's own shop — Bhiwani designs at village prices.",
      all:"All",offers:"Special Offers",trending:"Trending Designs",allDesigns:"All Designs",bestFirst:"Best first",
      priceLow:"Price: low to high",priceHigh:"Price: high to low",newest:"Newest first",onlyAvail:"Only available",
      outOfStock:"OUT OF STOCK",onlyLeft:"Only {n} left!",inStock:"In stock",off:"OFF",loading:"Loading live stock…",
      loadFail:"Could not load the shop. Check your internet and try again.",retry:"Try again",
      emptyShop:"New stock is coming soon!",emptyShopP:"Designs will appear here as soon as the shop adds them.",
      noResult:"No design found",noResultP:"Try a different search or category.",selectSize:"Select size",
      sizeStock:"{n} left",qty:"Quantity",addCart:"Add to Cart",buyNow:"Buy Now",addedCart:"Added to cart ✓",
      pickSize:"Please select a size first",completeSet:"Complete the set",completeSetP:"Pair it with this and look full-ready:",
      addSet:"Add this too",deliveryIn:"Delivery in {d} days",freeDelivery:"FREE delivery",deliveryCharge:"Delivery charge",
      upiPay:"UPI Payment",track:"Order Tracking",offersP:"Buy 2 Get 1 & Combo",notifyMe:"Tell me when it comes back",
      notifyDone:"Done! The shop will inform you when it is back.",yourName:"Your name",mobile:"Mobile number",
      cartEmpty:"Your cart is empty",cartEmptyP:"Add a design you like and it will show here.",shopNow:"Shop now",
      discount:"Offer discount",totalPay:"Total to pay",addMoreFree:"Add {n} more for FREE delivery",
      freeDelUnlocked:"🎉 You got FREE delivery!",remove:"Remove",checkoutT:"Delivery details",fullName:"Full name",
      address:"Full address (house, street, landmark)",village:"Village / Town",pincode:"PIN code",
      note:"Note for the shop (optional)",placeOrder:"Confirm Order",placing:"Placing order…",
      errName:"Write your name",errMobile:"Write a correct 10-digit mobile number",errAddress:"Write your full address",
      errPin:"Write a correct 6-digit PIN code",payT:"Pay for your order",orderPlaced:"🎉 Order placed!",
      orderNo:"Order number",payAmount:"Amount to pay",payNow:"Pay Now (UPI app)",scanQr:"Or scan this QR with any UPI app",
      uploadShot:"Upload payment screenshot",uploading:"Uploading…",
      shotDone:"Screenshot sent ✓ Payment verification pending — the shop will confirm soon.",
      payPending:"Payment pending",payClaimed:"Verification pending",payPaid:"Payment confirmed ✓",payRejected:"Payment not confirmed",
      statusNew:"Order received",statusConfirmed:"Confirmed",statusPacked:"Packed",statusShipped:"On the way",
      statusDelivered:"Delivered",statusCancelled:"Cancelled",cancelOrder:"Cancel order",
      cancelAsk:"Cancel this order? Stock will go back to the shop.",yesCancel:"Yes, cancel",noKeep:"No, keep it",
      cancelledDone:"Order cancelled. Stock went back to the shop.",trackT:"Track your order",trackBtn:"See my order",
      notFound:"Order not found — check the order number and mobile number.",ordersEmpty:"No order yet",
      ordersEmptyP:"Orders you place will stay saved here on this device.",
      supportIntro:"🤖 I am Golu, your shop's AI friend. I reply at once about price, size, delivery, offers and order status.",
      startChat:"Start chat",chatPh:"Write your message…",send:"Send",
      chatHello:"Namaste! 🤖 I am Golu. Write your question — I will reply here at once.",
      wishlistEmpty:"Wishlist is empty",wishlistEmptyP:"Tap ❤️ on any design to save it here.",
      free:"FREE",size:"Size",colour:"Colour",orderSummary:"Order summary",keepShopping:"Keep shopping",
      viewOrders:"See My Orders",pinOk:"Delivery available to {pin} — in {d} days.",forYou:"Picked for you",
      videoWatch:"▶ Watch design video",categories:"Categories",deliverTo:"Deliver to",deals:"Deals of the Day",similar:"Similar Products",
      highlights:"Highlights",moveWish:"Move to Wishlist",availableOffers:"Available offers",
      priceItems:"Price ({n} items)",totalAmount:"Total Amount",saveLine:"You will save {n} on this order",
      stepAddress:"Address",stepSummary:"Order Summary",stepPayment:"Payment",placeOrderBar:"Place Order",
      checkPin:"Check",enterPin:"Enter PIN code",soldBy:"Sold by Mini Bazaar, Jui Khurd",
      allCategories:"All Categories",designsCount:"{n} designs",myWishlist:"My Wishlist",
      priceDetailsT:"Price Details",viewPriceDetails:"View price details",
      freeDelAbove:"FREE delivery on orders above {n}",payUpiLine:"Pay online by UPI — order confirms after verification",
      hlCategory:"Category",hlColour:"Colour",hlSizes:"Sizes available",hlDelivery:"Delivery in {d} days",
      hlPayment:"Online UPI payment only",hlStock:"Live stock — size-wise pieces shown above",
      movedWish:"Moved to wishlist ❤️",back:"Back",change:"Change",save:"Save",saleSoon:"Sale ends soon!",
      welcomeBanner:"👋 Welcome to Mini Bazaar!",welcomeSub:"Trending designs at village prices — order from home",
      freeDelBanner:"🚚 FREE delivery above {n}",
      cartWaiting:"Your cart is waiting — {n} item(s), {amt}. Stock can finish, complete your order.",
      showingOffer:"Showing offer products:",showAll:"Show all",photoSearch:"Photo search",
      discountFirst:"Discount first",trendingFirst:"Trending first",allSizes:"All sizes",allPrices:"All prices",
      under500:"Under ₹500",above1200:"₹1,200 and above",recentlyViewed:"Recently viewed",
      offersLive:"{n} offer(s) live",seeOfferProducts:"See offer products",addCombo:"Add Combo — {n}",
      upiPayShort:"Pay in your UPI app",trackShort:"By mobile number",trendingShort:"Trending",freeSize:"Free Size",
      notifications:"Notifications",see:"See",okNoted:"OK, noted",notifEmpty:"Nothing new right now",
      notifEmptyP:"Order updates and Wishlist price drops will show here.",orderNotif:"Order {code} — {status}",
      notifClaimed:"Payment screenshot received — shop is checking it.",notifPaid:"Payment confirmed by the shop.",
      dropNotif:"Price dropped: {name}",dropBody:"Now {now} (was {was}) — from your Wishlist",
      pinWrite:"Write your 6-digit PIN code",photoFound:"Photo search: {q} — similar designs below",
      photoNotFound:"No design matched this photo's name — type the name, or send the photo in Support chat",
      detailsSaved:"✓ Your details are saved on this device — next order will fill automatically.",
      askPrice:"What is the price?",askSize:"Which sizes are available?",askDelivery:"Delivery charge and time?",
      askOrder:"Where is my order?",askPay:"How to pay?",askOffer:"Any offer running?",
      goluEscalate:"I have sent this to the shop owner — the reply will come here in this chat.",
      goluPhoto:"Your photo has reached the shop.",goluComplaint:"Sorry for the trouble. The shop owner will check this personally.",
      goluAskCode:"Please write your Order Tracking ID (like MB-XXXX) here — I will tell the exact status at once.",
      goluPayCod:"Payment is online UPI or Cash at Shop. After UPI payment, enter your name, UTR or upload screenshot.",
      goluPayHow:"Tap Pay Now or scan the shop QR, then submit your Payer Name, UTR or screenshot.",
      goluDelFree:"Delivery is FREE right now.",goluDelCharge:"Delivery charge is {n}.",
      goluDelFreeAbove:"FREE on orders of {n} or more.",goluDelTime:"Delivery time: {d} days.",
      goluOfferRun:"Running offers: {list}. The offer applies automatically in the cart.",
      goluOfferNone:"No offer is running right now. Prices in the shop are the final prices.",
      goluHello:"Namaste! I am Golu, your shop's AI friend. Ask me about price, size, delivery, offers or your order status.",
      goluAddress:"Mini Bazaar is Jui Khurd's own shop. Order everything online here.",
      goluNoMatch:"I could not match that design exactly. Right now in stock: {cats}.",
      goluTap:"Tap the design card to see photos and order. Stock shown here is live.",
      goluSizeAvail:"Size {s} is available ✓",goluSizeFinished:"Size {s} is finished in this design.",
      goluSizeNotIn:"Size {s} is not in this design.",goluPieces:"{n} piece(s) in stock",
      goluSizes:"Sizes",goluNoSize:"No size needed",
      goluOrderNotFound:"I could not find order {code}. Please check the Tracking ID.",
      goluNotify:"Done ✓ When a new design comes, the shop will tell you here in Support Chat.",
      goluUnknown:"I could not answer this surely from shop data.",
      payLongPending:"payment not done yet",payLongClaimed:"payment verification pending",
      payLongPaid:"payment confirmed ✓",payLongRejected:"payment could not be verified",
      sendPhoto:"Send photo",buy2get1:"Buy 2 Get 1 FREE",langTitle:"Language",pinPh:"6-digit PIN code",
      heard:"Searching: {q}",
      catShirt:"Shirt",catJeans:"Jeans",catTshirt:"T-Shirt",catPolo:"Polo T-Shirt",catHoodie:"Hoodie",
      catSweatshirt:"Sweatshirt",catJacket:"Jacket",catLower:"Lower",catShorts:"Shorts",catCargo:"Cargo",
      catTrouser:"Trouser",catKurta:"Kurta-Pajama",catKids:"Kids Clothes",catShoes:"Shoes",catChappal:"Chappal",
      catBelt:"Belt",catWallet:"Wallet",catCap:"Cap",catSunglasses:"Sunglasses",catKeychain:"Keychain",
      catDeo:"Deo",catVest:"Vest/Underwear",catSocks:"Socks",catHanky:"Handkerchief"
    },
    hi: {
      home:"होम",wishlist:"पसंद",cart:"कार्ट",myOrders:"मेरे ऑर्डर",orders:"ऑर्डर",support:"सपोर्ट",search:"खोजें",
      searchPh:"शर्ट, जींस, टी-शर्ट खोजें…",all:"सभी",offers:"खास ऑफ़र",trending:"ट्रेंडिंग डिज़ाइन",
      bestFirst:"सबसे अच्छे पहले",priceLow:"दाम: कम से ज़्यादा",priceHigh:"दाम: ज़्यादा से कम",newest:"नए पहले",
      onlyAvail:"सिर्फ़ उपलब्ध",outOfStock:"स्टॉक खत्म",onlyLeft:"सिर्फ़ {n} बचे हैं!",inStock:"स्टॉक में है",
      off:"छूट",loading:"लाइव स्टॉक आ रहा है…",loadFail:"दुकान नहीं खुली। इंटरनेट देखकर फिर कोशिश करो।",
      retry:"फिर कोशिश करो",emptyShop:"नया स्टॉक जल्द आ रहा है!",emptyShopP:"दुकान के जोड़ते ही डिज़ाइन यहाँ दिखेंगे।",
      noResult:"कोई डिज़ाइन नहीं मिला",noResultP:"दूसरा नाम या श्रेणी खोजकर देखो।",selectSize:"साइज़ चुनो",sizeStock:"{n} बचे",qty:"कितने पीस",
      addCart:"कार्ट में डालो",buyNow:"अभी खरीदो",addedCart:"कार्ट में डाल दिया ✓",pickSize:"पहले साइज़ चुनो",
      completeSet:"पूरा सेट बनाओ",completeSetP:"इसके साथ ये भी लो, पूरा लुक तैयार:",addSet:"ये भी डालो",
      deliveryIn:"{d} दिन में डिलीवरी",freeDelivery:"मुफ़्त डिलीवरी",deliveryCharge:"डिलीवरी चार्ज",
      upiPay:"UPI पेमेंट",track:"ऑर्डर ट्रैकिंग",offersP:"2 खरीदो 1 मुफ़्त और कॉम्बो",
      notifyMe:"वापस आए तो मुझे बताओ",notifyDone:"हो गया! स्टॉक आते ही दुकान आपको बताएगी।",
      yourName:"आपका नाम",mobile:"मोबाइल नंबर",cartEmpty:"कार्ट खाली है",cartEmptyP:"पसंद का डिज़ाइन डालो, यहीं दिखेगा।",
      shopNow:"खरीदारी करो",discount:"ऑफ़र छूट",totalPay:"कुल देना है",addMoreFree:"{n} और लो, मुफ़्त डिलीवरी पाओ",
      freeDelUnlocked:"🎉 मुफ़्त डिलीवरी मिल गई!",remove:"हटाओ",checkoutT:"डिलीवरी की जानकारी",
      fullName:"पूरा नाम",address:"पूरा पता (घर, गली, पहचान)",village:"गाँव / कस्बा",pincode:"पिन कोड",
      note:"दुकान के लिए नोट (चाहो तो)",placeOrder:"ऑर्डर पक्का करो",placing:"ऑर्डर जा रहा है…",
      errName:"अपना नाम लिखो",errMobile:"सही 10 अंकों का मोबाइल नंबर लिखो",errAddress:"पूरा पता लिखो",
      errPin:"सही 6 अंकों का पिन कोड लिखो",payT:"ऑर्डर का भुगतान करो",orderPlaced:"🎉 ऑर्डर हो गया!",
      orderNo:"ऑर्डर नंबर",payAmount:"देना है",payNow:"अभी पेमेंट करो (UPI ऐप)",
      scanQr:"या किसी भी UPI ऐप से ये क्यूआर स्कैन करो",uploadShot:"पेमेंट स्क्रीनशॉट डालो",uploading:"जा रहा है…",
      shotDone:"स्क्रीनशॉट भेज दिया ✓ भुगतान की जाँच बाकी है — दुकान जल्द पक्का करेगी।",
      payPending:"भुगतान बाकी है",payClaimed:"जाँच बाकी है",payPaid:"भुगतान पक्का ✓",payRejected:"भुगतान पक्का नहीं हुआ",
      statusNew:"ऑर्डर मिल गया",statusConfirmed:"पक्का हो गया",statusPacked:"पैक हो गया",statusShipped:"रास्ते में है",
      statusDelivered:"मिल गया",statusCancelled:"रद्द हो गया",cancelOrder:"ऑर्डर रद्द करो",
      cancelAsk:"ऑर्डर रद्द कर दें? स्टॉक दुकान में वापस चला जाएगा।",yesCancel:"हाँ, रद्द करो",noKeep:"नहीं, रहने दो",
      cancelledDone:"ऑर्डर रद्द हो गया। स्टॉक दुकान में वापस चला गया।",trackT:"ऑर्डर देखो",trackBtn:"मेरा ऑर्डर दिखाओ",
      notFound:"ऑर्डर नहीं मिला — ऑर्डर नंबर और मोबाइल नंबर जाँचो।",ordersEmpty:"अभी कोई ऑर्डर नहीं",
      ordersEmptyP:"ऑर्डर करोगे तो इस डिवाइस पर सेव रहेगा।",
      supportIntro:"🤖 मैं गोलू, तुम्हारी दुकान का AI दोस्त। दाम, साइज़, डिलीवरी, ऑफ़र और ऑर्डर की स्थिति का तुरंत जवाब दूँगा।",
      startChat:"चैट शुरू करो",chatPh:"अपना संदेश लिखो…",send:"भेजो",
      chatHello:"नमस्ते! 🤖 मैं गोलू। अपना सवाल लिखो — यहीं तुरंत जवाब दूँगा।",
      wishlistEmpty:"पसंद खाली है",wishlistEmptyP:"किसी डिज़ाइन पर ❤️ दबाओ, यहाँ सेव होगा।",
      free:"मुफ़्त",size:"साइज़",colour:"रंग",orderSummary:"ऑर्डर का हिसाब",keepShopping:"और खरीदो",
      viewOrders:"मेरे ऑर्डर देखो",pinOk:"{pin} पर डिलीवरी होगी — {d} दिन में।",forYou:"आपके लिए चुने हुए",
      videoWatch:"▶ डिज़ाइन का वीडियो देखो",categories:"श्रेणियाँ",deliverTo:"डिलीवरी यहाँ",deals:"आज के सौदे",
      similar:"ऐसे ही डिज़ाइन",highlights:"खास बातें",moveWish:"पसंद में डालो",availableOffers:"मिलने वाले ऑफ़र",
      priceItems:"दाम ({n} सामान)",totalAmount:"कुल रकम",saveLine:"इस ऑर्डर पर आपकी बचत {n}",
      stepAddress:"पता",stepSummary:"ऑर्डर हिसाब",stepPayment:"भुगतान",placeOrderBar:"ऑर्डर करो",
      checkPin:"जाँचो",enterPin:"पिन कोड लिखो",soldBy:"बेचने वाला: Mini Bazaar, जुई खुर्द",
      allCategories:"सभी श्रेणियाँ",designsCount:"{n} डिज़ाइन",myWishlist:"मेरी पसंद",
      priceDetailsT:"दाम का हिसाब",viewPriceDetails:"दाम का हिसाब देखो",freeDelAbove:"{n} से ऊपर मुफ़्त डिलीवरी",
      payUpiLine:"UPI से ऑनलाइन भुगतान — दुकान जाँचकर ऑर्डर पक्का करेगी",
      hlCategory:"श्रेणी",hlColour:"रंग",hlSizes:"मिलने वाले साइज़",hlDelivery:"{d} दिन में डिलीवरी",
      hlPayment:"ऑनलाइन UPI भुगतान",hlStock:"लाइव स्टॉक — साइज़ के हिसाब से पीस ऊपर दिखे हैं",
      movedWish:"पसंद में डाल दिया ❤️",back:"वापस",change:"बदलो",save:"सेव करो",saleSoon:"सेल ख़त्म होने वाली है!",
      welcomeBanner:"👋 Mini Bazaar में स्वागत है!",welcomeSub:"ट्रेंडिंग डिज़ाइन, गाँव वाले दाम — घर बैठे ऑर्डर करो",
      freeDelBanner:"🚚 {n} से ऊपर मुफ़्त डिलीवरी",
      cartWaiting:"तुम्हारा कार्ट इंतज़ार कर रहा है — {n} माल, {amt}। स्टॉक ख़त्म हो सकता है।",
      showingOffer:"ऑफ़र का माल दिख रहा है:",showAll:"सारा माल",photoSearch:"फ़ोटो खोज",
      discountFirst:"छूट पहले",trendingFirst:"ट्रेंडिंग पहले",allSizes:"सारे साइज़",allPrices:"सारे दाम",
      under500:"500 से कम",above1200:"1,200 और ऊपर",recentlyViewed:"हाल में देखा",
      offersLive:"{n} ऑफ़र चल रहे हैं",seeOfferProducts:"ऑफ़र का माल देखो",addCombo:"कॉम्बो कार्ट में डालो — {n}",
      upiPayShort:"अपनी UPI ऐप से",trackShort:"मोबाइल नंबर से",trendingShort:"ट्रेंडिंग",freeSize:"फ्री साइज़",
      notifications:"सूचनाएँ",see:"देखो",okNoted:"ठीक है",notifEmpty:"अभी कुछ नया नहीं है",
      notifEmptyP:"ऑर्डर की जानकारी और पसंद के दाम घटने की ख़बर यहीं दिखेगी।",orderNotif:"ऑर्डर {code} — {status}",
      notifClaimed:"पेमेंट स्क्रीनशॉट मिल गया — दुकान जाँच रही है।",notifPaid:"दुकान ने पेमेंट पक्का कर दिया।",
      dropNotif:"दाम घटा: {name}",dropBody:"अब {now} (पहले {was}) — तुम्हारी पसंद से",
      pinWrite:"6 अंक का पिन कोड लिखो",photoFound:"फ़ोटो खोज: {q} — मिलते-जुलते डिज़ाइन नीचे हैं",
      photoNotFound:"फ़ोटो के नाम से डिज़ाइन नहीं मिला — नाम लिखकर खोजो",
      detailsSaved:"✓ तुम्हारी जानकारी सेव है — अगला ऑर्डर अपने-आप भर जाएगा।",
      askPrice:"दाम कितना है?",askSize:"कौन से साइज़ उपलब्ध हैं?",askDelivery:"डिलीवरी चार्ज और समय?",
      askOrder:"मेरा ऑर्डर कहाँ है?",askPay:"पेमेंट कैसे करूँ?",askOffer:"कोई ऑफ़र चल रहा है?",
      goluEscalate:"मैंने ये दुकान मालिक को भेज दिया है — जवाब यहीं इस चैट में आएगा।",
      goluPhoto:"तुम्हारी फ़ोटो दुकान तक पहुँच गई है।",goluComplaint:"परेशानी के लिए माफ़ी। दुकान मालिक खुद ये जाँचेंगे।",
      goluAskCode:"अपना ऑर्डर ट्रैकिंग आईडी (जैसे MB-XXXX) यहाँ लिख दो — मैं तुरंत स्थिति बता दूँगा।",
      goluPayCod:"पेमेंट UPI या दुकान पर हो सकता है। UPI के बाद नाम, UTR या स्क्रीनशॉट डालें।",
      goluPayHow:"अभी पेमेंट करो दबाएँ या QR स्कैन करें, फिर नाम, UTR या स्क्रीनशॉट डालें।",
      goluDelFree:"अभी डिलीवरी मुफ़्त है।",goluDelCharge:"डिलीवरी चार्ज {n} है।",
      goluDelFreeAbove:"{n} या ज़्यादा के ऑर्डर पर मुफ़्त।",goluDelTime:"डिलीवरी का समय: {d} दिन।",
      goluOfferRun:"चालू ऑफ़र: {list}। ऑफ़र कार्ट में अपने आप लगेगा।",
      goluOfferNone:"अभी कोई ऑफ़र नहीं चल रहा।",goluHello:"नमस्ते! मैं गोलू, तुम्हारी दुकान का AI दोस्त हूँ।",
      goluAddress:"Mini Bazaar जुई खुर्द की अपनी दुकान है।",goluNoMatch:"वो डिज़ाइन नहीं मिला। अभी स्टॉक में है: {cats}।",
      goluTap:"फ़ोटो देखने और ऑर्डर करने के लिए डिज़ाइन दबाओ।",goluSizeAvail:"साइज़ {s} उपलब्ध है ✓",
      goluSizeFinished:"इस डिज़ाइन में साइज़ {s} ख़त्म हो गया है।",goluSizeNotIn:"इस डिज़ाइन में साइज़ {s} नहीं है।",
      goluPieces:"स्टॉक में {n} पीस",goluSizes:"साइज़",goluNoSize:"साइज़ की ज़रूरत नहीं",
      goluOrderNotFound:"ऑर्डर {code} नहीं मिला। ट्रैकिंग आईडी जाँच लो।",
      goluNotify:"हो गया ✓ नया डिज़ाइन आएगा तो दुकान यहीं बताएगी।",goluUnknown:"दुकान के डेटा से इसका पक्का जवाब नहीं मिला।",
      payLongPending:"पेमेंट अभी बाकी है",payLongClaimed:"पेमेंट जाँच बाकी है",
      payLongPaid:"पेमेंट पक्का हो गया है ✓",payLongRejected:"पेमेंट जाँच में पक्का नहीं हुआ",
      langTitle:"भाषा चुनें",pinPh:"6 अंकों का पिन कोड",heard:"खोज रहे हैं: {q}",
      catShirt:"शर्ट",catJeans:"जींस",catTshirt:"टी-शर्ट",catPolo:"पोलो टी-शर्ट",catHoodie:"हुडी",
      catSweatshirt:"स्वेटशर्ट",catJacket:"जैकेट",catLower:"लोवर",catShorts:"शॉर्ट्स",catCargo:"कार्गो",
      catTrouser:"ट्राउज़र",catKurta:"कुर्ता-पजामा",catKids:"बच्चों के कपड़े",catShoes:"जूते",catChappal:"चप्पल",
      catBelt:"बेल्ट",catWallet:"वॉलेट",catCap:"कैप",catSunglasses:"सनग्लासेस",catKeychain:"कीचेन",
      catDeo:"डियो",catVest:"बनियान/अंडरवियर",catSocks:"मोज़े",catHanky:"रुमाल"
    },
    hry: {
      home:"होम",wishlist:"पसंद",cart:"कार्ट",myOrders:"मेरे ऑर्डर",orders:"ऑर्डर",support:"सपोर्ट",
      welcomeBanner:"👋 Mini Bazaar में स्वागत सै!",welcomeSub:"जुई का लड़का, जुई की दुकान — भिवानी वाला डिज़ाइन, गाँव वाला दाम",
      chatHello:"राम राम! 🤖 मैं गोलू। अपना सवाल लिखो — यहीं तुरंत जवाब दूँगा।",
      goluHello:"राम राम! मैं गोलू, थारी दुकान का AI दोस्त सूँ। कुछ भी पूछो!",
      yourName:"थारा नाम",cartWaiting:"थारा कार्ट इंतज़ार कर रहा सै — {n} माल, {amt}।",langTitle:"भाषा चुनो"
    },
    bn: { home:"হোম",wishlist:"পছন্দ",cart:"কার্ট",myOrders:"আমার অর্ডার",orders:"অর্ডার",support:"সাপোর্ট",categories:"বিভাগ",searchPh:"শার্ট, জিন্স খুঁজুন…",langTitle:"ভাষা" },
    ta: { home:"முகப்பு",wishlist:"விருப்பம்",cart:"கார்ட்",myOrders:"என் ஆர்டர்கள்",orders:"ஆர்டர்",support:"ஆதரவு",categories:"வகைகள்",searchPh:"சட்டை, ஜீன்ஸ் தேடுங்கள்…",langTitle:"மொழி" },
    te: { home:"హోమ్",wishlist:"ఇష్టం",cart:"కార్ట్",myOrders:"నా ఆర్డర్లు",orders:"ఆర్డర్లు",support:"మద్దతు",categories:"విభాగాలు",searchPh:"షర్టులు, జీన్స్ వెతకండి…",langTitle:"భాష" },
    kn: { home:"ಮುಖಪುಟ",wishlist:"ಇಷ್ಟ",cart:"ಕಾರ್ಟ್",myOrders:"ನನ್ನ ಆರ್ಡರ್‌ಗಳು",orders:"ಆರ್ಡರ್",support:"ಬೆಂಬಲ",categories:"ವಿಭಾಗಗಳು",searchPh:"ಶರ್ಟ್, ಜೀನ್ಸ್ ಹುಡುಕಿ…",langTitle:"ಭಾಷೆ" },
    ml: { home:"ഹോം",wishlist:"ഇഷ്ടം",cart:"കാർട്ട്",myOrders:"എന്റെ ഓർഡറുകൾ",orders:"ഓർഡർ",support:"പിന്തുണ",categories:"വിഭാഗങ്ങൾ",searchPh:"ഷർട്ട്, ജീൻസ് തിരയുക…",langTitle:"ഭാഷ" },
    mr: { home:"होम",wishlist:"आवड",cart:"कार्ट",myOrders:"माझे ऑर्डर",orders:"ऑर्डर",support:"मदत",categories:"विभाग",searchPh:"शर्ट, जीन्स शोधा…",langTitle:"भाषा" },
    gu: { home:"હોમ",wishlist:"પસંદ",cart:"કાર્ટ",myOrders:"મારા ઓર્ડર",orders:"ઓર્ડર",support:"મદદ",categories:"વિભાગ",searchPh:"શર્ટ, જીન્સ શોધો…",langTitle:"ભાષા" },
    pa: { home:"ਘਰ",wishlist:"ਪਸੰਦ",cart:"ਕਾਰਟ",myOrders:"ਮੇਰੇ ਆਰਡਰ",orders:"ਆਰਡਰ",support:"ਮਦਦ",categories:"ਵਰਗ",searchPh:"ਸ਼ਰਟ, ਜੀਨਸ ਖੋਜੋ…",langTitle:"ਭਾਸ਼ਾ" },
    or: { home:"ହୋମ୍",wishlist:"ପସନ୍ଦ",cart:"କାର୍ଟ",myOrders:"ମୋ ଅର୍ଡର",orders:"ଅର୍ଡର",support:"ସାହାଯ୍ୟ",categories:"ବିଭାଗ",searchPh:"ସାର୍ଟ, ଜିନ୍ସ ଖୋଜନ୍ତୁ…",langTitle:"ଭାଷା" },
    as: { home:"হোম",wishlist:"পছন্দ",cart:"কাৰ্ট",myOrders:"মোৰ অৰ্ডাৰ",orders:"অৰ্ডাৰ",support:"সহায়",categories:"শ্ৰেণী",searchPh:"চাৰ্ট, জিন্স বিচাৰক…",langTitle:"ভাষা" },
    ur: { home:"ہوم",wishlist:"پسند",cart:"کارٹ",myOrders:"میرے آرڈر",orders:"آرڈر",support:"مدد",categories:"زمرے",searchPh:"شرٹ، جینز تلاش کریں…",langTitle:"زبان" }
  };

  MB.t = function (lang, key, vars = {}) {
    let val = (MB.I18N[lang] && MB.I18N[lang][key]) || MB.I18N.en[key] || key;
    for (const [k, v] of Object.entries(vars)) {
      val = val.split('{' + k + '}').join(String(v));
    }
    return val;
  };

  MB.localChatNote = function (lang) {
    return MB.CHAT_LOCAL_NOTES[lang] || MB.CHAT_LOCAL_NOTES.en;
  };

  const CAT_KEYS = {
    "शर्ट":"catShirt","shirt":"catShirt","shirts":"catShirt","जींस":"catJeans","jeans":"catJeans","jean":"catJeans",
    "टी-शर्ट":"catTshirt","t-shirt":"catTshirt","tshirt":"catTshirt","पोलो टी-शर्ट":"catPolo","polo":"catPolo",
    "हुडी":"catHoodie","hoodie":"catHoodie","स्वेटशर्ट":"catSweatshirt","sweatshirt":"catSweatshirt",
    "जैकेट":"catJacket","jacket":"catJacket","लोवर":"catLower","lower":"catLower","शॉर्ट्स":"catShorts","shorts":"catShorts",
    "कार्गो":"catCargo","cargo":"catCargo","ट्राउज़र":"catTrouser","trouser":"catTrouser","कुर्ता-पजामा":"catKurta","kurta":"catKurta",
    "बच्चों के कपड़े":"catKids","kids":"catKids","जूते":"catShoes","shoes":"catShoes","चप्पल":"catChappal","chappal":"catChappal",
    "बेल्ट":"catBelt","belt":"catBelt","वॉलेट":"catWallet","wallet":"catWallet","कैप":"catCap","cap":"catCap",
    "सनग्लासेस":"catSunglasses","sunglasses":"catSunglasses","कीचेन":"catKeychain","keychain":"catKeychain",
    "डियो":"catDeo","deo":"catDeo","बनियान/अंडरवियर":"catVest","vest":"catVest","मोज़े":"catSocks","socks":"catSocks",
    "रुमाल":"catHanky","handkerchief":"catHanky"
  };

  MB.catName = function (lang, cat) {
    const tr = (cat || '').trim();
    const key = CAT_KEYS[tr] || CAT_KEYS[tr.toLowerCase()];
    return key ? MB.t(lang, key) : tr;
  };

  MB.catEmoji = function (cat) {
    const c = (cat || '').trim();
    if (["जींस","लोवर","शॉर्ट्स","कार्गो","ट्राउज़र"].includes(c)) return "👖";
    if (["हुडी","स्वेटशर्ट","जैकेट"].includes(c)) return "🧥";
    if (c === "जूते" || c === "चप्पल") return "👟";
    if (c === "कैप") return "🧢";
    if (c === "सनग्लासेस") return "🕶️";
    if (c === "कीचेन") return "🔑";
    if (c === "वॉलेट") return "👛";
    if (c === "डियो") return "🧴";
    if (c === "मोज़े") return "🧦";
    if (c === "बच्चों के कपड़े") return "🧒";
    const l = c.toLowerCase();
    if (/jean|lower|short|cargo|trouser/.test(l)) return "👖";
    if (/hoodie|sweat|jacket/.test(l)) return "🧥";
    if (/shoe|chappal|sandal/.test(l)) return "👟";
    if (l.includes('cap')) return "🧢";
    if (l.includes('sunglass')) return "🕶️";
    if (l.includes('keychain')) return "🔑";
    if (l.includes('wallet')) return "👛";
    if (l.includes('deo') || l.includes('perfume')) return "🧴";
    if (l.includes('sock')) return "🧦";
    if (l.includes('kurta')) return "🥻";
    if (l.includes('belt')) return "🪢";
    return "👕";
  };

  MB.cleanPhone = function (raw) {
    if (!raw) return '';
    const d = String(raw).replace(/\D/g, '');
    return d.length > 10 ? d.slice(-10) : d;
  };

  MB.formatMoney = function (amt) {
    const n = Number(amt) || 0;
    const isInt = Math.abs(n % 1) < 0.001;
    return '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: isInt ? 0 : 2, minimumFractionDigits: 0 });
  };

  MB.sanitizeImageUrl = function (u) {
    const s = (u || '').trim();
    if (/^https:\/\//i.test(s) && !s.includes('"') && !s.includes('<')) return s;
    if (/^data:image\/.+;base64,/i.test(s)) return s;
    return '';
  };

  MB.escapeHtml = function (s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };

  MB.formatDisplayDateTime = function (iso) {
    if (!iso) return '';
    try {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return iso;
      return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch { return iso; }
  };

  MB.nowIso = function () {
    return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  };

  MB.loadExternalI18n = async function () {
    try {
      const cachedDict = MB.Storage && MB.Storage.getJson('full_i18n_json', null);
      if (cachedDict) {
        Object.keys(cachedDict).forEach((lang) => {
          MB.I18N[lang] = Object.assign({}, MB.I18N[lang] || {}, cachedDict[lang]);
        });
      }
      const cachedNotes = MB.Storage && MB.Storage.getJson('full_chat_notes_json', null);
      if (cachedNotes) Object.assign(MB.CHAT_LOCAL_NOTES, cachedNotes);
    } catch {}
    try {
      const [r1, r2] = await Promise.all([
        fetch('./i18n.json').catch(() => null),
        fetch('./chat_local_note.json').catch(() => null)
      ]);
      if (r1 && r1.ok) {
        const d1 = await r1.json();
        Object.keys(d1).forEach((lang) => {
          MB.I18N[lang] = Object.assign({}, MB.I18N[lang] || {}, d1[lang]);
        });
        if (MB.Storage) MB.Storage.putJson('full_i18n_json', d1);
      }
      if (r2 && r2.ok) {
        const d2 = await r2.json();
        Object.assign(MB.CHAT_LOCAL_NOTES, d2);
        if (MB.Storage) MB.Storage.putJson('full_chat_notes_json', d2);
      }
    } catch {}
  };
})(window);
