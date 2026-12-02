/* app.js
   الواجهة: الشاشة الرئيسية، المحادثة، المعرض، معداتي، حسابي، والقايمة الجانبية. */
function $(i){ return document.getElementById(i); }
function h(tag, props, kids){
  var e = document.createElement(tag), k;
  props = props || {};
  for (k in props){
    if (k === "class") e.className = props[k];
    else if (k === "text") e.textContent = props[k];
    else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), props[k]);
    else e.setAttribute(k, props[k]);
  }
  (kids || []).forEach(function(c){ e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
  return e;
}
function clean(s, n){ return String(s == null ? "" : s).replace(/[<>{}"\\\n\r]/g, " ").trim().slice(0, n); }
var log = $("log"), scroller = $("scroll"), chips = $("chips"), form = $("form"), text = $("text"),
    mic = $("mic"), clip = $("clip"), file = $("file"), tray = $("tray");
function listOf(kind){ var a = []; VOC.forEach(function(e){ if (e.k === kind && a.indexOf(e.key) < 0) a.push(e.key); }); return a; }
var TYPES = listOf("type"), GOVS = listOf("gov"), UNITS3 = ["في اليوم", "للفدان", "في الساعة"];

/* التنقل */
var VIEWS = ["chat", "gallery", "mine", "account", "review"], cur = "chat";
function show(v){
  cur = v;
  VIEWS.forEach(function(n){ $("v-" + n).hidden = n !== v; });
  closeDrawer(); closeSheet();
  if (v === "gallery") renderGallery();
  if (v === "mine") renderMine();
  if (v === "account") renderAccount();
  if (v === "review") renderReview();
  drawNav();
}
function syncHome(){ document.body.classList.toggle("home", cur === "chat" && !log.children.length); }
function toBottom(){ scroller.scrollTop = scroller.scrollHeight; }
function newChat(){
  resetAll(); log.innerHTML = ""; setChips([]); drawTray(); show("chat"); syncHome();
}
function openDrawer(){ $("drawer").classList.add("open"); $("scrim").classList.add("open"); drawDrawerFoot(); }
function closeDrawer(){ $("drawer").classList.remove("open"); if (!$("sw").classList.contains("open")) $("scrim").classList.remove("open"); }
function openSheet(title, node){
  var s = $("sheet"); s.innerHTML = ""; s.appendChild(h("b", {text: title})); s.appendChild(node);
  $("sw").classList.add("open");
}
function closeSheet(){ $("sw").classList.remove("open"); }
$("menuBtn").addEventListener("click", openDrawer);
$("newBtn").addEventListener("click", newChat);
$("scrim").addEventListener("click", closeDrawer);
$("sw").addEventListener("click", function(e){ if (e.target === $("sw")) closeSheet(); });
document.addEventListener("keydown", function(e){ if (e.key === "Escape"){ closeDrawer(); closeSheet(); } });

var installEvt = null;
window.addEventListener("beforeinstallprompt", function(e){ e.preventDefault(); installEvt = e; drawNav(); });
window.addEventListener("appinstalled", function(){ installEvt = null; drawNav(); });
function installApp(){
  if (!installEvt) return;
  installEvt.prompt();
  installEvt.userChoice.then(function(){ installEvt = null; drawNav(); closeDrawer(); }).catch(function(){});
}
var adminTab = "stats";
function bars(list){
  var box = h("div", {}), mx = Math.max.apply(null, [1].concat(list.map(function(x){ return x.n; })));
  if (!list.length) box.appendChild(h("p", {class: "muted", text: "لسه مفيش بيانات."}));
  list.forEach(function(x){
    var i = h("i"); i.style.width = Math.max(4, Math.round(x.n / mx * 100)) + "%";
    box.appendChild(h("div", {class: "bar"}, [h("span", {class: "l", text: x.k}), h("div", {class: "bt"}, [i]), h("b", {text: String(x.n)})]));
  });
  return box;
}
function adminStats(body){
  body.appendChild(h("p", {class: "muted", text: "جاري تحميل الإحصائيات…"}));
  STORE.loadStats().then(function(r){
    body.innerHTML = "";
    if (!r.ok){
      body.appendChild(h("p", {class: "msgline err", text: "تعذّر تحميل الإحصائيات (" + r.err + "). تأكد إنك شغّلت ملف supabase-v10.sql في Supabase."}));
      return;
    }
    var s = r.j;
    function box(l, v, sub){ return h("div", {class: "stat"}, [h("span", {text: l}), h("b", {text: fmt(v)}), h("small", {text: sub || ""})]); }
    body.appendChild(h("div", {class: "stats"}, [
      box("المستخدمين", s.users, "+" + s.users7 + " آخر 7 أيام"), box("المعدات", s.equipment, "+" + s.equipment7 + " آخر 7 أيام"),
      box("أصحاب معدات", s.owners, "حسابات رفعت معدة"), box("كلمات منتظرة", s.pending, s.approved + " معتمدة")]));
    var mxd = Math.max.apply(null, [1].concat((s.daily || []).map(function(d){ return d.n; }))), sp = h("div", {class: "spark"});
    (s.daily || []).forEach(function(d){ var i = h("i", {title: d.k + ": " + d.n}); i.style.height = Math.max(3, Math.round(d.n / mxd * 100)) + "%"; sp.appendChild(i); });
    var dl = s.daily || [];
    body.appendChild(h("h3", {text: "معدات جديدة آخر 14 يوم"})); body.appendChild(sp);
    if (dl.length) body.appendChild(h("div", {class: "spl"}, [h("small", {text: dl[0].k}), h("small", {text: dl[dl.length - 1].k})]));
    body.appendChild(h("h3", {text: "المعدات حسب النوع"})); body.appendChild(bars(s.by_type || []));
    body.appendChild(h("h3", {text: "المعدات حسب المحافظة"})); body.appendChild(bars(s.by_gov || []));
    body.appendChild(h("h3", {text: "أكتر أنواع بيدوّروا عليها"})); body.appendChild(bars(s.demand_type || []));
    body.appendChild(h("h3", {text: "أكتر محافظات بيدوّروا فيها"})); body.appendChild(bars(s.demand_gov || []));
    body.appendChild(h("h3", {text: "طلبات مش متوفرة (فرص للإضافة)"})); body.appendChild(bars(s.unmet || []));
    body.appendChild(h("p", {class: "muted", text: "كمشرف تقدر تحذف أي معدة مخالفة من المعرض (زرار «حذف (مشرف)»)."}));
    body.appendChild(h("button", {type: "button", class: "sec", text: "تحديث الأرقام", onclick: function(){ renderReview(); }}));
  });
}
function adminWords(body){
  var KL = {type: "نوع معدة", gov: "محافظة", crop: "محصول"};
  body.appendChild(h("p", {class: "muted", text: "جاري التحميل…"}));
  STORE.loadReview().then(function(rows){
    body.innerHTML = "";
    var words = rows.filter(function(r){ return r.kind === "alias"; }), unmet = rows.filter(function(r){ return r.kind === "unmet"; });
    body.appendChild(h("p", {class: "muted", text: "كلمات اقترح الوكيل يتعلمها (" + words.length + "). اعتمد الصح بس، والباقي ارفضه."}));
    if (!words.length) body.appendChild(h("p", {class: "muted", text: "مفيش كلمات منتظرة مراجعة."}));
    words.forEach(function(r){
      var c = h("div", {class: "card"}, [h("b", {text: "«" + r.term + "»"}), h("span", {text: "معناها: " + (KL[r.meaning_kind] || r.meaning_kind) + " ← " + r.meaning_key})]);
      var done = function(ok){ return function(){ STORE.reviewSet(r.id, ok).then(function(x){ if (x.ok) c.remove(); }); }; };
      c.appendChild(h("div", {class: "mrow"}, [h("button", {type: "button", class: "pri", text: "اعتماد", onclick: done(true)}), h("button", {type: "button", class: "sec danger", text: "رفض", onclick: done(false)})]));
      body.appendChild(c);
    });
    body.appendChild(h("h3", {text: "طلبات مش متوفرة (" + unmet.length + ")"}));
    if (!unmet.length) body.appendChild(h("p", {class: "muted", text: "لسه مفيش."}));
    unmet.forEach(function(r){
      var c = h("div", {class: "card"}, [h("b", {text: r.term})]);
      c.appendChild(h("div", {class: "mrow"}, [h("button", {type: "button", class: "sec", text: "تم / إخفاء", onclick: function(){ STORE.reviewSet(r.id, false).then(function(x){ if (x.ok) c.remove(); }); }})]));
      body.appendChild(c);
    });
  });
}
function renderReview(){
  var el = $("v-review"); el.innerHTML = "";
  el.appendChild(h("h2", {text: "لوحة التحكم"}));
  if (!STORE.admin){ el.appendChild(h("p", {class: "muted", text: "الصفحة دي للمشرف فقط."})); return; }
  var tabs = h("div", {class: "crow"});
  [["stats", "📊 الإحصائيات"], ["words", "🛡️ مراجعة الكلمات"]].forEach(function(t){
    tabs.appendChild(h("button", {type: "button", class: "chip" + (adminTab === t[0] ? " on" : ""), text: t[1], onclick: function(){ adminTab = t[0]; renderReview(); }}));
  });
  el.appendChild(tabs);
  var body = h("div", {}); el.appendChild(body);
  if (adminTab === "stats") adminStats(body); else adminWords(body);
}
function drawNav(){
  var nav = $("nav"); nav.innerHTML = "";
  [["chat", "💬", "محادثة جديدة", newChat], ["gallery", "🚜", "المعرض", function(){ openGallery(); }],
   ["mine", "📦", "معداتي", function(){ show("mine"); }], ["account", "👤", "حسابي", function(){ show("account"); }]
  ].concat(STORE.admin ? [["review", "🛡️", "لوحة التحكم", function(){ show("review"); }]] : [])
   .concat(installEvt ? [["", "📲", "ثبّت التطبيق", function(){ installApp(); }]] : [])
   .forEach(function(n){
    nav.appendChild(h("button", {type: "button", class: n[0] && cur === n[0] ? "on" : "", onclick: n[3]}, [h("span", {text: n[1]}), h("span", {text: n[2]})]));
  });
  nav.appendChild(h("button", {type: "button", onclick: function(){ closeDrawer(); showHelp(); }}, [h("span", {text: "❓"}), h("span", {text: "مساعدة"})]));
  if (typeof ARTICLES_LIST !== "undefined" && ARTICLES_LIST.length){
    var art = h("details", {class: "navart"}, [h("summary", {}, [h("span", {text: "📰"}), h("span", {text: "المقالات"})])]);
    ARTICLES_LIST.forEach(function(x){ art.appendChild(h("a", {href: x.u, text: x.t})); });
    art.appendChild(h("a", {href: "/articles", class: "all", text: "كل المقالات ›"}));
    nav.appendChild(art);
  }
  nav.appendChild(h("small", {class: "ver", text: "الإصدار " + APP_VERSION}));
}
function drawDrawerFoot(){
  var f = $("dfoot"); f.innerHTML = "";
  var nm = AUTH.s && AUTH.s.name;
  f.appendChild(h("div", {class: "av", text: (nm || AUTH.email || "؟").charAt(0).toUpperCase()}));
  f.appendChild(h("div", {}, [h("b", {text: AUTH.email ? (nm || "حسابي") : "زائر"}), h("small", {text: AUTH.email || "سجّل دخول علشان تدير معداتك"})]));
}

/* الكروت */
function imgEl(src, cls, alt){ return h("img", {src: src, class: cls || "", alt: alt || "صورة المعدة", loading: "lazy", decoding: "async"}); }
function link(href, label, cls){ return h("a", {href: href, target: "_blank", rel: "noopener", class: "cta " + cls, text: label}); }
function delButton(x, label, after){
  var b = h("button", {type: "button", class: "sec danger", text: label}), armed = false;
  b.addEventListener("click", function(){
    if (!armed){ armed = true; b.textContent = "تأكيد الحذف؟"; setTimeout(function(){ armed = false; b.textContent = label; }, 3500); return; }
    b.disabled = true;
    STORE.delEq(x.id).then(function(r){
      if (r.ok){ STORE.refresh().then(after); } else { b.disabled = false; b.textContent = "معرفتش أحذف (" + r.err + ")"; }
    });
  });
  return b;
}
function cardEl(x, o){
  o = o || {};
  var c = h("div", {class: "card"});
  if (x.photos && x.photos[0]) c.appendChild(imgEl(x.photos[0], "ph", x.n));
  var b = h("b", {text: x.n});
  if (!x.id) b.appendChild(h("small", {class: "tag", text: "مثال للتجربة"}));
  c.appendChild(b);
  c.appendChild(h("span", {text: "المحافظة: " + x.g}));
  c.appendChild(h("div", {class: "price", text: x.p}));
  var ph = cleanPhone(x.phone);
  if (o.manage){
    c.appendChild(h("div", {class: "mrow"}, [h("button", {type: "button", class: "pri", text: "تعديل", onclick: function(){ editSheet(x); }}), delButton(x, "حذف", renderMine)]));
  } else {
    var row = h("div", {class: "contact"});
    if (ph){ row.appendChild(link("tel:" + ph, "اتصل", "tel")); row.appendChild(link("https://wa.me/20" + ph.slice(1), "واتساب", "wa")); }
    if (navigator.share){
      row.appendChild(h("button", {type: "button", class: "cta sh", text: "مشاركة", onclick: function(){
        navigator.share({title: x.n, text: x.n + " - " + x.g + " - " + x.p, url: location.origin}).catch(function(){});
      }}));
    }
    if (row.children.length) c.appendChild(row);
    if (STORE.admin && x.id && String(x.id).indexOf("new") !== 0)
      c.appendChild(h("div", {class: "mrow"}, [delButton(x, "حذف (مشرف)", function(){ if (cur === "gallery") renderGallery(); else c.remove(); })]));
  }
  return c;
}
function showCards(list){
  var box = h("div", {class: "cards"});
  list.forEach(function(x){ box.appendChild(cardEl(x)); });
  log.appendChild(box); toBottom();
}

/* المحادثة */
function add(msg, who){
  var d = h("div", {class: "msg " + who, text: msg});
  log.appendChild(d); syncHome(); toBottom(); return d;
}
function showConfirm(){
  var d = S.draft, price = fmt(d.price) + " جنيه " + d.unit;
  var name = d.type + (d.brand ? " " + d.brand : "") + (d.hp ? " " + d.hp + " حصان" : "");
  var box = h("div", {class: "msg bot"}, [h("div", {text: "راجع بياناتك:\n• المعدة: " + name + "\n• المحافظة: " + d.gov + "\n• السعر: " + price + "\n• التليفون: " + d.phone, style: "white-space:pre-wrap"})]);
  if (PHOTOS.length){
    var ph = h("div", {class: "photos"}); PHOTOS.forEach(function(s){ ph.appendChild(imgEl(s)); }); box.appendChild(ph);
  }
  var acts = h("div", {class: "acts"});
  acts.appendChild(h("button", {type: "button", class: "yes", text: "تمام، انشرها", onclick: function(){ acts.remove(); reply(saveDraft()); }}));
  acts.appendChild(h("button", {type: "button", class: "no", text: "عدّل", onclick: function(){ acts.remove(); S.confirming = false; reply({t: "قولّي إيه اللي تعدّله، مثلًا: السعر 1400"}); text.focus(); }}));
  box.appendChild(acts); log.appendChild(box); toBottom();
}
function setChips(list){
  chips.innerHTML = "";
  chips.style.display = list.length ? "flex" : "none";
  list.forEach(function(c){
    chips.appendChild(h("button", {type: "button", class: "chip", text: c.l || c, onclick: function(){
      if (typeof c === "string") send(c); else { add(c.l, "user"); reply(c.fn()); }
    }}));
  });
}
function reply(r){
  var t = add("", "bot"); t.className = "msg bot typing"; t.innerHTML = "<i></i><i></i><i></i>";
  var wait = new Promise(function(res){ setTimeout(res, 450); });
  Promise.all([Promise.resolve(r), wait]).then(function(a){
    r = a[0];
    t.className = "msg bot"; t.textContent = r.t || "";
    if (!r.t) t.remove();
    if (r.cards && r.cards.length) showCards(r.cards);
    if (r.confirm) showConfirm();
    setChips(r.chips || []);
    drawTray(); syncHome(); toBottom();
  });
}
function send(q){
  q = String(q).trim();
  if (!q) return;
  if (cur !== "chat") show("chat");
  add(q, "user");
  reply(handle(q));
}
form.addEventListener("submit", function(e){ e.preventDefault(); var v = text.value; text.value = ""; send(v); });

/* الشاشة الرئيسية */
START.forEach(function(s){ $("examples").appendChild(h("button", {type: "button", class: "ex", text: s, onclick: function(){ send(s); }})); });
function optionSheet(title, list, pick){
  var box = h("div", {class: "opts"});
  list.forEach(function(x){ box.appendChild(h("button", {type: "button", class: "chip", text: x, onclick: function(){ closeSheet(); pick(x); }})); });
  openSheet(title, box);
}
[["🚜 المعرض", function(){ openGallery(); }],
 ["🌾 نوع المعدة", function(){ optionSheet("اختار نوع المعدة", TYPES, function(t){ openGallery({type: t}); }); }],
 ["📍 المحافظة", function(){ optionSheet("اختار المحافظة", GOVS, function(g){ openGallery({gov: g}); }); }],
 ["➕ أضف معدتك", function(){ send("عندي معدة وعايز أأجّرها"); }],
 ["❓ مساعدة", function(){ showHelp(); }]
].forEach(function(a){ $("actions").appendChild(h("button", {type: "button", class: "act", text: a[0], onclick: a[1]})); });

/* مساعدة بسيطة */
function showHelp(){
  var box = h("div", {class: "help"}, [
    h("h3", {text: "عايز معدة؟"}),
    h("ol", {}, [h("li", {text: "اكتب اللي محتاجه، مثلًا: محتاج جرار في الشرقية"}), h("li", {text: "اختار المعدة اللي عجبتك"}), h("li", {text: "اضغط «اتصل» أو «واتساب» وكلّم صاحبها"})]),
    h("h3", {text: "عندك معدة؟"}),
    h("ol", {}, [h("li", {text: "اضغط «أضف معدتك»"}), h("li", {text: "جاوب على أسئلة بسيطة: النوع والمحافظة والسعر والتليفون"}), h("li", {text: "ابعت صورة واضغط «تمام، انشرها»"})]),
    h("div", {class: "acts"}, [
      h("button", {type: "button", class: "pri", text: "دوّر على معدة", onclick: function(){ closeSheet(); show("chat"); text.focus(); }}),
      h("button", {type: "button", class: "sec", text: "أضف معدتك", onclick: function(){ closeSheet(); show("chat"); send("عندي معدة وعايز أأجّرها"); }})])]);
  openSheet("إزاي أستخدم حراث؟", box);
}
/* المعرض */
var G = {type: "", gov: "", q: ""};
function openGallery(f){ G.type = (f && f.type) || ""; G.gov = (f && f.gov) || ""; G.q = ""; show("gallery"); }
function renderGallery(){
  var el = $("v-gallery"); el.innerHTML = "";
  el.appendChild(h("h2", {text: "المعرض"}));
  var count = h("p", {class: "muted"}), grid = h("div", {class: "grid"}), chipEls = [];
  function paint(){
    var q = norm(G.q);
    var qe = q ? matchEntity("type", q) : null, qg = q ? matchEntity("gov", q) : null;
    var list = getFleet().filter(function(x){
      var ok = !q;
      if (q){
        if (qe || qg) ok = (!qe || x.t === qe.key) && (!qg || x.g === qg.key);
        else ok = norm(x.n + " " + x.g + " " + x.t).indexOf(q) > -1;
      }
      return ok && (!G.type || x.t === G.type) && (!G.gov || x.g === G.gov);
    });
    chipEls.forEach(function(c){ c.el.classList.toggle("on", c.v === G.type); });
    count.textContent = (!STORE.loaded && !STORE.eq.length) ? "جاري تحميل المعدات…" : list.length + " معدة";
    grid.innerHTML = "";
    if (!list.length){
      grid.appendChild(h("div", {class: "empty"}, [h("p", {text: "مفيش معدات بالفلتر ده."}), h("button", {type: "button", class: "pri", text: "اسأل الوكيل", onclick: function(){ show("chat"); text.focus(); }})]));
    }
    list.forEach(function(x){ grid.appendChild(cardEl(x)); });
  }
  var q = h("input", {type: "text", class: "gq", placeholder: "دوّر على معدة…", "aria-label": "بحث", value: G.q, oninput: function(e){ G.q = e.target.value; paint(); }});
  var crow = h("div", {class: "crow"});
  [""].concat(TYPES).forEach(function(t){
    var b = h("button", {type: "button", class: "chip", text: t || "الكل", onclick: function(){ G.type = t; paint(); }});
    chipEls.push({v: t, el: b}); crow.appendChild(b);
  });
  var sel = h("select", {class: "field", "aria-label": "المحافظة", onchange: function(e){ G.gov = e.target.value; paint(); }}, [h("option", {value: "", text: "كل المحافظات"})]);
  GOVS.forEach(function(g){ var o = h("option", {value: g, text: g}); if (g === G.gov) o.selected = true; sel.appendChild(o); });
  el.appendChild(h("div", {class: "gbar"}, [q, crow, sel]));
  el.appendChild(count); el.appendChild(grid);
  paint();
}

/* معداتي */
function loginPrompt(el, msg){
  el.appendChild(h("p", {class: "muted", text: msg}));
  el.appendChild(h("button", {type: "button", class: "pri", text: "تسجيل الدخول", onclick: function(){ show("account"); }}));
}
function renderMine(){
  var el = $("v-mine"); el.innerHTML = "";
  el.appendChild(h("h2", {text: "معداتي"}));
  if (!AUTH.uid){ loginPrompt(el, "سجّل دخول علشان تشوف معداتك وتعدّل فيها."); return; }
  var mine = getFleet().filter(isMine);
  el.appendChild(h("button", {type: "button", class: "pri", text: "➕ أضف معدة جديدة", onclick: function(){ show("chat"); send("عندي معدة وعايز أأجّرها"); }}));
  el.appendChild(h("p", {class: "muted", text: mine.length ? mine.length + " معدة" : "لسه مضفتش معدات. ممكن تضيف أول معدة بالمحادثة مع الوكيل."}));
  var grid = h("div", {class: "grid"});
  mine.forEach(function(x){ grid.appendChild(cardEl(x, {manage: true})); });
  el.appendChild(grid);
}
function editSheet(x){
  var name = h("input", {type: "text", class: "field", maxlength: 80, value: x.n, id: "e1"});
  var gov = h("select", {class: "field", id: "e2"}); GOVS.forEach(function(g){ var o = h("option", {value: g, text: g}); if (g === x.g) o.selected = true; gov.appendChild(o); });
  var price = h("input", {type: "number", class: "field", inputmode: "numeric", value: x.price, id: "e3"});
  var unit = h("select", {class: "field", id: "e4"}); UNITS3.forEach(function(u){ var o = h("option", {value: u, text: u}); if (u === x.unit) o.selected = true; unit.appendChild(o); });
  var phone = h("input", {type: "tel", class: "field", value: x.phone, id: "e5"});
  var msg = h("p", {class: "msgline"});
  var save = h("button", {type: "button", class: "pri", text: "حفظ التعديل"});
  save.addEventListener("click", function(){
    var ph = cleanPhone(phone.value), pr = Number(price.value), nm = clean(name.value, 80);
    msg.className = "msgline err";
    if (!nm){ msg.textContent = "اكتب اسم المعدة."; return; }
    if (!(pr >= 20 && pr <= 100000)){ msg.textContent = "السعر لازم يكون بين 20 و100000."; return; }
    if (!ph){ msg.textContent = "رقم الموبايل لازم يكون 11 رقم ويبدأ بـ010 أو 011 أو 012 أو 015."; return; }
    msg.className = "msgline"; msg.textContent = "بنحفظ…"; save.disabled = true;
    STORE.updateEq(x.id, {name: nm, gov: gov.value, price: pr, unit: unit.value, phone: ph}).then(function(r){
      save.disabled = false;
      if (r.ok){ closeSheet(); STORE.refresh().then(renderMine); }
      else { msg.className = "msgline err"; msg.textContent = "معرفتش أحفظ التعديل (" + r.err + ")"; }
    });
  });
  var box = h("div", {style: "display:flex;flex-direction:column;gap:8px"}, [
    h("label", {for: "e1", text: "الاسم"}), name, h("label", {for: "e2", text: "المحافظة"}), gov,
    h("label", {for: "e3", text: "السعر بالجنيه"}), price, h("label", {for: "e4", text: "لكل"}), unit,
    h("label", {for: "e5", text: "رقم الموبايل"}), phone, msg,
    h("div", {class: "acts"}, [save, h("button", {type: "button", class: "no", text: "إلغاء", onclick: closeSheet})])]);
  openSheet("تعديل المعدة", box);
}

/* حسابي */
function afterLogin(){
  STORE.refresh(); drawDrawerFoot();
  if (S.confirming && S.mode === "owner"){ show("chat"); reply(saveDraft()); }
  else renderAccount();
}
function googleLogin(){
  if (S.confirming && S.mode === "owner"){
    try{ sessionStorage.setItem("harrath_pending", JSON.stringify({draft: S.draft, photos: PHOTOS})); }catch(e){}
  }
  AUTH.google();
}
function renderAccount(first){
  var el = $("v-account"); el.innerHTML = "";
  el.appendChild(h("h2", {text: "حسابي"}));
  if (AUTH.uid){
    if (first !== false) AUTH.loadProfile().then(function(ok){ if (ok && cur === "account"){ drawDrawerFoot(); renderAccount(false); } });
    var p = AUTH.s || {}, n = getFleet().filter(isMine).length, since = "";
    try{ if (p.created) since = "عضو منذ " + new Date(p.created).toLocaleDateString("ar-EG", {year: "numeric", month: "long"}); }catch(e){}
    el.appendChild(h("div", {class: "card pcard"}, [
      h("div", {class: "av big", text: (p.name || AUTH.email || "؟").charAt(0).toUpperCase()}),
      h("div", {}, [h("b", {text: p.name || "أضف اسمك"}), h("span", {text: AUTH.email}), h("span", {text: since + (STORE.admin ? (since ? " • " : "") + "مشرف" : "")})])]));
    el.appendChild(h("div", {class: "stats"}, [
      h("div", {class: "stat"}, [h("span", {text: "معداتك"}), h("b", {text: String(n)})]),
      h("div", {class: "stat"}, [h("span", {text: "رقم التواصل"}), h("b", {text: p.phone ? "محفوظ ✔" : "غير مسجّل"})])]));
    el.appendChild(h("h3", {text: "بياناتي"}));
    var nm = h("input", {type: "text", class: "field", maxlength: 60, placeholder: "الاسم", value: p.name || "", id: "a1", autocomplete: "name"});
    var ph = h("input", {type: "tel", class: "field", placeholder: "رقم التليفون (01012345678)", value: p.phone || "", id: "a2", autocomplete: "tel"});
    var gv = h("select", {class: "field", id: "a3"}, [h("option", {value: "", text: "اختار محافظتك"})]);
    GOVS.forEach(function(g){ var o = h("option", {value: g, text: g}); if (g === p.gov) o.selected = true; gv.appendChild(o); });
    var msg = h("p", {class: "msgline"}), save = h("button", {type: "button", class: "pri", text: "حفظ بياناتي"});
    save.addEventListener("click", function(){
      var phone = ph.value.trim() ? cleanPhone(ph.value) : "";
      msg.className = "msgline err";
      if (ph.value.trim() && !phone){ msg.textContent = "رقم الموبايل لازم يكون 11 رقم ويبدأ بـ010 أو 011 أو 012 أو 015."; return; }
      msg.className = "msgline"; msg.textContent = "بنحفظ…"; save.disabled = true;
      AUTH.saveProfile({name: clean(nm.value, 60), phone: phone, gov: gv.value}).then(function(r){
        save.disabled = false;
        if (r.ok){ msg.textContent = "اتحفظت بياناتك ✔ وهستخدمها تلقائيًا لما تضيف معدة."; drawDrawerFoot(); }
        else { msg.className = "msgline err"; msg.textContent = "معرفتش أحفظ (" + r.err + ")"; }
      });
    });
    el.appendChild(h("div", {style: "display:flex;flex-direction:column;gap:8px;max-width:460px"}, [
      h("label", {for: "a1", text: "الاسم"}), nm, h("label", {for: "a2", text: "رقم التليفون (بيظهر للمزارعين على معداتك)"}), ph,
      h("label", {for: "a3", text: "محافظتك"}), gv, msg, save]));
    var rows = [h("button", {type: "button", class: "pri", text: "➕ أضف معدة", onclick: function(){ show("chat"); send("عندي معدة وعايز أأجّرها"); }}),
      h("button", {type: "button", class: "sec", text: "📦 معداتي", onclick: function(){ show("mine"); }})];
    if (STORE.admin) rows.push(h("button", {type: "button", class: "sec", text: "🛡️ لوحة التحكم", onclick: function(){ show("review"); }}));
    rows.push(h("button", {type: "button", class: "sec danger", text: "تسجيل الخروج", onclick: function(){ AUTH.signOut().then(function(){ STORE.refresh(); drawDrawerFoot(); renderAccount(); }); }}));
    el.appendChild(h("div", {class: "mrow", style: "margin-top:14px"}, rows));
    return;
  }
  el.appendChild(h("p", {class: "muted", text: "ادخل علشان تنشر معداتك وتعدّلها."}));
  el.appendChild(h("button", {type: "button", class: "gbtn", onclick: googleLogin}, [h("b", {text: "G", class: "gl"}), h("span", {text: "الدخول بجوجل"})]));
  el.appendChild(h("p", {class: "muted", text: "أو بالإيميل:"}));
  var email = h("input", {type: "email", class: "field", placeholder: "الإيميل", autocomplete: "email", "aria-label": "الإيميل"});
  var pw = h("input", {type: "password", class: "field", placeholder: "كلمة السر (6 على الأقل)", autocomplete: "current-password", "aria-label": "كلمة السر"});
  var msg = h("p", {class: "msgline"});
  if (AUTH.hashErr){ msg.className = "msgline err"; msg.textContent = "تعذّر الدخول بجوجل: " + AUTH.hashErr; AUTH.hashErr = ""; }
  function go(kind){
    var e = email.value.trim(), p = pw.value;
    if (!e || !p){ msg.className = "msgline err"; msg.textContent = "اكتب الإيميل وكلمة السر."; return; }
    msg.className = "msgline"; msg.textContent = "لحظة…";
    AUTH[kind](e, p).then(function(r){
      if (!r.ok){ msg.className = "msgline err"; msg.textContent = r.err; return; }
      if (r.confirm){ msg.textContent = "اتعمل الحساب. افتح إيميلك وفعّله، وبعدين سجّل دخول."; return; }
      afterLogin();
    });
  }
  el.appendChild(h("div", {style: "display:flex;flex-direction:column;gap:8px;max-width:420px"}, [email, pw, msg,
    h("div", {class: "acts"}, [h("button", {type: "button", class: "pri", text: "دخول", onclick: function(){ go("signIn"); }}),
      h("button", {type: "button", class: "sec", text: "إنشاء حساب جديد", onclick: function(){ go("signUp"); }})])]));
}

/* الصور */
function drawTray(){
  tray.innerHTML = "";
  PHOTOS.forEach(function(s, i){
    tray.appendChild(h("div", {class: "th"}, [imgEl(s), h("button", {type: "button", text: "×", "aria-label": "إزالة الصورة", onclick: function(){ PHOTOS.splice(i, 1); drawTray(); }})]));
  });
  tray.className = "tray" + (PHOTOS.length ? " has" : "");
}
function shrink(f){
  return new Promise(function(res, rej){
    var fr = new FileReader();
    fr.onload = function(){
      var im = new Image();
      im.onload = function(){
        var s = Math.min(1, 960 / Math.max(im.width, im.height)), c = document.createElement("canvas");
        c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
        c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
        res(c.toDataURL("image/jpeg", 0.72));
      };
      im.onerror = rej; im.src = fr.result;
    };
    fr.onerror = rej; fr.readAsDataURL(f);
  });
}
clip.addEventListener("click", function(){ file.click(); });
file.addEventListener("change", function(){
  var fs = Array.prototype.slice.call(file.files || [], 0, 3 - PHOTOS.length), before = PHOTOS.length;
  file.value = "";
  fs.reduce(function(p, f){
    return p.then(function(){
      return shrink(f).then(function(u){
        var total = PHOTOS.reduce(function(n, s){ return n + s.length; }, 0) + u.length;
        if (total > 700000){ add("الصور كبيرة شوية، جرّب صور أقل.", "bot"); return; }
        PHOTOS.push(u);
      }).catch(function(){ add("معرفتش أقرا إحدى الصور.", "bot"); });
    });
  }, Promise.resolve()).then(function(){
    drawTray();
    if (PHOTOS.length > before){
      add("📎 أرفقت " + (PHOTOS.length - before) + " صورة", "user");
      S.mode = "owner"; S.confirming = false; reply(nextOwner());
    }
  });
});

/* الإدخال الصوتي */
var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
if (!SR){ mic.style.display = "none"; }
else {
  var rec = null, on = false;
  mic.addEventListener("click", function(){
    try{
      if (on){ rec.stop(); return; }
      rec = new SR(); rec.lang = "ar-EG"; rec.interimResults = false;
      rec.onstart = function(){ on = true; mic.classList.add("on"); };
      rec.onend = function(){ on = false; mic.classList.remove("on"); };
      rec.onerror = function(){ on = false; mic.classList.remove("on"); };
      rec.onresult = function(ev){ send(ev.results[0][0].transcript); };
      rec.start();
    } catch(err){ mic.style.display = "none"; }
  });
}
drawNav(); setChips([]); syncHome();
AUTH.ready.then(function(ok){
  if (!ok){ if (AUTH.hashErr) show("account"); return; }
  STORE.refresh(); drawDrawerFoot();
  var p = null;
  try{ p = JSON.parse(sessionStorage.getItem("harrath_pending") || "null"); sessionStorage.removeItem("harrath_pending"); }catch(e){}
  if (p && p.draft){
    S.mode = "owner"; S.draft = p.draft; PHOTOS = (p.photos || []).filter(okPhoto); S.confirming = true;
    drawTray(); show("chat"); add("رجعت من تسجيل الدخول 👍", "bot"); reply(saveDraft());
  } else show("account");
});
STORE.onAdmin = drawNav;
STORE.onData = function(){
  var a = document.activeElement;
  if (a && a.classList && a.classList.contains("gq")) return;
  if (cur === "gallery") renderGallery(); else if (cur === "mine") renderMine();
};
if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0){
  window.addEventListener("load", function(){ navigator.serviceWorker.register("sw.js").catch(function(){}); });
}
/* روابط مباشرة من المقالات: /?show=gallery&type=تسوية ليزر */
(function(){
  try{
    var q = new URLSearchParams(location.search);
    if (q.get("show") === "gallery"){
      var t = q.get("type") || "", g = q.get("gov") || "";
      openGallery({type: TYPES.indexOf(t) > -1 ? t : "", gov: GOVS.indexOf(g) > -1 ? g : ""});
    }
  }catch(e){}
})();
