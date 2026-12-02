/* dialog.js
   مدير الحوار: خطوات المزارع وخطوات صاحب المعدة، والتعلم من المستخدمين */
var S = {mode:null, draft:{}, ask:null, confirming:false, skipPhotos:false, farmer:{}};
var PHOTOS = [];
var START = ["محتاج جرار في الشرقية","عندي جرار في كفر الشيخ وعايز أأجّره"];

var OWNER_RE = /(عندي|معايا|املك|ملكي|للايجار|اعرض|اضيف|اضف|ارفع|اسجل|معدتي|معداتي|بتاعتي|بتاعي|3andy|3andi|(اجر|اؤجر|اوجر|هاجر|هؤجر) (معدت|معداتي|جراري|حصادتي))/;
var FARMER_RE = /(محتاج|ادور|دور علي|ابحث|عندكم)/;
STOP.push("معده", "تانيه", "ياريت", "ارفع", "ثبت", "اكد", "موافق", "اوكي", "تمام");
function pick(a){ return a[Math.floor(Math.random() * a.length)]; }
function saveLex(){ if (typeof STORE !== "undefined" && STORE.saveLex) STORE.saveLex(); }
function resetAll(){ S.mode = null; S.draft = {}; S.ask = null; S.confirming = false; S.skipPhotos = false; S.farmer = {}; PHOTOS = []; }
function num(p){ return parseInt(String(p).replace(/[^0-9]/g, ""), 10) || 0; }
function fmt(n){ return Math.round(n).toLocaleString("en-US"); }
function ownerGovChips(){ return ["البحيرة","الشرقية","المنيا","كفر الشيخ","أسيوط","شمال سيناء"]; }
function sinaiAsk(){ return {t:"شمال سيناء ولا جنوب سيناء؟", chips:["شمال سيناء","جنوب سيناء"]}; }
function typeChips(){ return ["جرار","حصادة","رشاش","محراث"]; }
function govChips(type){
  var gs = [], f = getFleet().filter(function(x){ return !type || x.t === type; });
  f.forEach(function(x){ if (gs.indexOf(x.g) < 0) gs.push(x.g); });
  return (gs.length ? gs : ["المنيا","الشرقية","البحيرة","كفر الشيخ"]).slice(0, 4);
}
function learnAlias(tok, kind, key){ LEX.alias[tok] = {k:kind, key:key}; LEX.stats.learned++; saveLex(); if (kind !== "ignore") STORE.suggest("alias", tok, kind, key); }
function bumpCand(tok, kind, key){
  var id = kind + ":" + tok, c = LEX.cand[id] || {n:0};
  c.n++; LEX.cand[id] = c;
  if (c.n >= 2){ LEX.alias[tok] = {k:kind, key:key}; delete LEX.cand[id]; LEX.stats.learned++; STORE.suggest("alias", tok, kind, key); }
  saveLex();
}
function seasonNote(crop){
  var c = CROPS[crop], m = new Date().getMonth() + 1;
  if (!c) return "";
  if (c.p.indexOf(m) > -1) return "دلوقتي موسم زراعة " + crop + ". ";
  if (c.h.indexOf(m) > -1) return "دلوقتي موسم حصاد " + crop + ". ";
  return "";
}
function clarify(u, text){
  var chips = typeChips().map(function(k){
    return {l:k, fn:function(){
      learnAlias(u, "type", k);
      var r = handle(text);
      r.t = "تمام، اتعلمت إن «" + u + "» معناها " + k + " 👍\n" + (r.t || "");
      return r;
    }};
  });
  chips.push({l:"طلب تاني", fn:function(){
    LEX.unmet[u] = (LEX.unmet[u] || 0) + 1; saveLex(); STORE.suggest("unmet", u); STORE.bump("unmet", u);
    return {t:"تمام، سجّلت إن في ناس محتاجة «" + u + "».", chips:START};
  }});
  chips.push({l:"مش معدة", fn:function(){
    LEX.alias[u] = {k:"ignore", key:""}; saveLex();
    return {t:"تمام، هتجاهلها. محتاج إيه؟", chips:START};
  }});
  return {t:"مفهمتش كلمة «" + u + "». تقصد أنهي معدة؟", chips:chips};
}
function cropReply(F){
  return {t:seasonNote(F.crop) + "لـ" + F.crop + " بتحتاج عادةً: محراث، تسوية ليزر، آلة زراعة، رشاش، حصادة، دراسة. تبدأ بأنهي؟",
    chips:["محراث","تسوية ليزر","آلة زراعة","حصادة"]};
}
function results(F){
  var all = getFleet().filter(function(x){ return x.t === F.type; }), list = [], head = "";
  var inGov = all.filter(function(x){ return x.g === F.gov; });
  if (inGov.length){ list = inGov; head = "لقيتلك " + inGov.length + " " + F.type + " في " + F.gov + ":"; }
  else {
    var nb = NEI[F.gov] || [];
    list = all.filter(function(x){ return nb.indexOf(x.g) > -1; });
    if (list.length) head = "مفيش " + F.type + " في " + F.gov + " دلوقتي، بس في محافظات جنبها:";
    else if (all.length){ list = all; head = "مفيش " + F.type + " قريبة من " + F.gov + "، دي المتاح في محافظات تانية:"; }
  }
  if (!list.length){
    LEX.unmet[F.type] = (LEX.unmet[F.type] || 0) + 1; saveLex(); STORE.suggest("unmet", F.type); STORE.bump("unmet", F.type);
    return {t:"لسه مفيش " + F.type + " عندنا دلوقتي. جرّب معدة تانية.", chips:START};
  }
  list = list.slice(0, 4);
  STORE.bump("type", F.type); STORE.bump("gov", F.gov);
  var note = "";
  if (F.area){
    var cs = list.filter(function(x){ return /فدان/.test(x.p); }).map(function(x){ return num(x.p) * F.area; });
    if (cs.length) note = "\nالتكلفة التقريبية لـ" + F.area + " فدان: من " + fmt(Math.min.apply(null, cs)) + " لـ " + fmt(Math.max.apply(null, cs)) + " جنيه.";
  }
  var s = F.crop ? seasonNote(F.crop) : "";
  S.ask = null;
  return {t:s + head + note, cards:list, chips:[
    {l:"معدة تانية", fn:function(){ S.farmer.type = null; return {t:"محتاج أنهي معدة؟", chips:typeChips()}; }},
    {l:"افتح المعرض", fn:function(){ openGallery({type:F.type, gov:F.gov}); return {t:""}; }},
    {l:"غيّر المحافظة", fn:function(){ S.farmer.gov = null; S.ask = "gov"; return {t:"في أنهي محافظة؟", chips:govChips(F.type)}; }}
  ]};
}
function farmerFlow(text){
  S.mode = "farmer";
  var F = S.farmer, ty = matchEntity("type", text), g = matchEntity("gov", text), cr = matchEntity("crop", text);
  var ar = areaFrom(text);
  if (ty){ F.type = ty.key; if (ty.d > 0) bumpCand(ty.t, "type", ty.key); }
  if (g){ F.gov = g.key; if (g.d > 0) bumpCand(g.t, "gov", g.key); }
  if (cr) F.crop = cr.key;
  if (ar) F.area = ar;
  if (!F.gov && /سينا/.test(text)) return sinaiAsk();
  if (!F.type && !F.crop){
    var u = unknownToken(text);
    if (u) return clarify(u, text);
    if (F.gov) return {t:"تمام، في " + F.gov + ". محتاج أنهي معدة؟", chips:typeChips()};
    return {t:"مفهمتش قصدك. اكتب مثلًا: «محتاج جرار في الشرقية»، أو اضغط على واحدة من اللي تحت.", chips:START};
  }
  if (!F.type) return cropReply(F);
  if (!F.gov){
    S.ask = "gov";
    return {t:pick(["أرضك في أنهي محافظة؟","تمام، " + F.type + ". في أنهي محافظة؟"]), chips:govChips(F.type)};
  }
  return results(F);
}
function nextOwner(){
  var d = S.draft;
  if (!d.type){ S.ask = "type"; return {t:"نوع المعدة إيه؟", chips:typeChips()}; }
  if (!d.gov){
    S.ask = "gov";
    var pg = AUTH.s && AUTH.s.gov, gc = ownerGovChips();
    if (pg) gc = [{l:"من حسابي: " + pg, fn:function(){ S.draft.gov = pg; return nextOwner(); }}].concat(gc.filter(function(x){ return x !== pg; }).slice(0, 5));
    return {t:"المعدة في أنهي محافظة؟", chips:gc};
  }
  if (!d.price){ S.ask = "price"; return {t:"عايز تأجّرها بكام؟ اكتب الرقم، مثلًا: 1300"}; }
  if (!d.unit){ S.ask = "unit"; return {t:"السعر ده لكل إيه؟", chips:["لليوم","للفدان","للساعة"]}; }
  if (!d.phone){
    S.ask = "phone";
    var pp = AUTH.s && AUTH.s.phone;
    if (pp) return {t:"رقم تليفونك؟ المزارع هيكلمك عليه.\nأستخدم رقمك اللي في حسابك؟", chips:[{l:"استخدم رقمي: " + pp, fn:function(){ S.draft.phone = pp; return nextOwner(); }}]};
    return {t:"رقم تليفونك؟ المزارع هيكلمك عليه." + (AUTH.uid ? "\nتقدر تحفظه مرة واحدة في «حسابي»." : ""), chips:AUTH.uid ? [{l:"احفظ رقمي في حسابي", fn:function(){ show("account"); return {t:""}; }}] : []};
  }
  if (!PHOTOS.length && !S.skipPhotos){ S.ask = "photos"; return {t:"ابعت صورة للمعدة بزرار 📎 اللي تحت.", chips:["كمّل من غير صور"]}; }
  S.ask = null; S.confirming = true;
  return {t:"", confirm:true};
}
function ownerFlow(text){
  S.mode = "owner";
  var d = S.draft, x = extractOwner(text), had = S.ask;
  if (x.type) d.type = x.type;
  if (x.gov) d.gov = x.gov;
  if (x.phone) d.phone = x.phone;
  if (x.hp) d.hp = x.hp;
  if (x.brand) d.brand = x.brand;
  if (!d.gov && !x.gov && /سينا/.test(text)) return sinaiAsk();
  if (x.unit) d.unit = x.unit;
  if (x.num >= 20 && x.num <= 50000 && (x.unit || had === "price" || had === "unit" || /(سعر|جنيه)/.test(text) || /(^| )(ب|بسعر|بمبلغ)( |[0-9]|$)/.test(text))) d.price = x.num;
  if (had === "photos" && /(^| )(من غير|بدون|مفيش|لا|كفايه)( |$)/.test(text)) S.skipPhotos = true;
  if (had === "type" && !d.type){ var u = unknownToken(text); if (u) return clarify(u, text); }
  var useAcc = /(رقمي.*(حسابي|المسجل|المحفوظ)|حسابي.*رقم|نفس رقمي|خد رقمي|استخدم رقمي|رقمي اللي عندك)/.test(text);
  if (useAcc && !d.phone){
    if (AUTH.s && AUTH.s.phone) d.phone = AUTH.s.phone;
    else return {t:AUTH.uid ? "لسه ما سجّلتش رقمك في حسابك. اكتبه هنا دلوقتي، أو سجّله مرة واحدة من «حسابي» وأنا أستخدمه بعد كده."
                            : "علشان أستخدم رقمك المسجّل لازم تسجّل دخول وتحفظ رقمك في «حسابي». أو اكتبه هنا دلوقتي.",
                 chips:[{l:AUTH.uid ? "افتح حسابي" : "تسجيل الدخول", fn:function(){ show("account"); return {t:""}; }}]};
  }
  var missing = (had === "type" && !d.type) || (had === "gov" && !d.gov) || (had === "price" && !d.price) || (had === "unit" && !d.unit) || (had === "phone" && !d.phone) || (had === "photos" && !S.skipPhotos && !PHOTOS.length);
  if (missing){
    var again = nextOwner();
    if (/^(حاضر|ماشي|اوكي|اوك|تمام|طيب|ايوه|ايوة|اه|اكيد|ok|yes)( |$)/.test(text) && text.split(" ").length < 3)
      return {t:"تمام 👍 " + again.t, chips:again.chips};
    var st = smallTalk(text);
    if (st && st.t) return {t:st.t + "\n\nنكمل في معدتك: " + again.t, chips:again.chips};
    S.fails = S.fails || {};
    S.fails[had] = (S.fails[had] || 0) + 1;
    var msg = "", dg = text.replace(/[^0-9]/g, "").length;
    if (had === "phone") msg = dg ? (dg < 11 ? "الرقم ناقص. اكتب 11 رقم، مثلًا: 01012345678" : "الرقم زيادة. اكتب 11 رقم، مثلًا: 01012345678") : "اكتب رقم تليفونك (11 رقم)، مثلًا: 01012345678";
    else if (had === "price") msg = x.unit ? "تمام. السعر كام جنيه؟ مثلًا: 1300" : "اكتب السعر بالأرقام، مثلًا: 1300";
    else if (had === "photos") msg = "ابعت صورة بزرار 📎 أو اضغط «كمّل من غير صور».";
    else if (had === "gov") msg = "مفهمتش المحافظة. اكتب اسمها، مثلًا: المنيا";
    else if (had === "unit") msg = "السعر ده لليوم ولا للفدان ولا للساعة؟";
    else msg = "نوع المعدة إيه؟";
    var ch = again.chips ? again.chips.slice() : [];
    if (S.fails[had] >= 2) ch.push({l:"إلغاء الإضافة", fn:function(){ resetAll(); return {t:"تمام، لغيت. تحب تعمل إيه؟", chips:START}; }});
    return {t:msg, chips:ch};
  }
  S.fails = {};
  S.confirming = false;
  return nextOwner();
}
function saveDraft(){
  if (S.saving) return Promise.resolve({t:"ثواني وهنشر معدتك…"});
  if (!AUTH.uid) return Promise.resolve({t:"علشان تنشر معدتك سجّل دخولك الأول. بياناتك محفوظة وهكمّل بعد ما تدخل.",
    chips:[{l:"سجّل دخولك", fn:function(){ show("account"); return {t:""}; }}]});
  var d = S.draft, name = d.type + (d.brand ? " " + d.brand : "") + (d.hp ? " " + d.hp + " حصان" : "");
  var it = {t:d.type, n:name, g:d.gov, price:d.price, unit:d.unit, p:fmt(d.price) + " جنيه " + d.unit, phone:d.phone, photos:PHOTOS.slice()};
  S.saving = true;
  return STORE.addEq(it).then(function(ok){
    S.saving = false;
    if (!ok){
      var le = STORE.lastError || "";
      var why = /max equipment/.test(le) ? "وصلت للحد الأقصى: 30 معدة للحساب."
        : /too many uploads/.test(le) ? "نشرت معدات كتير في ساعة، جرّب بعد شوية."
        : /^photo/.test(le) ? "الصور مارفعتش (" + le + ")."
        : le ? "تفاصيل الخطأ: " + le : "اتأكد من النت وجرّب تاني.";
      return {t:"مقدرتش أنشر معدتك. " + why, confirm:true};
    }
    resetAll();
    return {t:"تمام، معدتك اتنشرت 👍 المزارعين يقدروا يشوفوها دلوقتي.\nتحب تعمل إيه بعد كده؟", chips:START, saved:true};
  });
}
function statsReply(){
  var al = Object.keys(LEX.alias).filter(function(k){ return LEX.alias[k].k !== "ignore"; });
  var um = Object.keys(LEX.unmet).sort(function(a, b){ return LEX.unmet[b] - LEX.unmet[a]; }).slice(0, 3);
  return {t:"📊 إحصائيات التعلم:\n• رسائل اتعاملت معاها: " + LEX.stats.msgs + "\n• كلمات اتعلمتها: " + al.length + (al.length ? " (" + al.slice(-5).join("، ") + ")" : "") +
    "\n• أكتر طلبات مش متوفرة: " + (um.length ? um.map(function(k){ return k + " (" + LEX.unmet[k] + ")"; }).join("، ") : "لسه مفيش")};
}
/* المساحة بالفدان: "10 فدان" و"عشرة فدادين" و"فدانين" و"نص فدان" و"فدان ونص" */
function areaFrom(text){
  if (/(^| )[لب]?فدانين( |$)/.test(text)) return 2;
  if (/(^| )فدان و ?نص( |$)/.test(text)) return 1.5;
  var m = text.match(/((?:[^ ]+ ){0,3})(فدان|فدادين|فدانات|فدن)( |$)/);
  if (!m) return 0;
  var a = parseNum(m[1].trim());
  return a > 0 && a <= 5000 ? a : 0;
}
function monthsOf(a){ return a.map(function(m){ return MONTHS[m - 1]; }).join(" و"); }
function rangeFor(type, gov){
  var list = getFleet().filter(function(x){ return x.t === type && (!gov || x.g === gov); });
  if (!list.length) return "";
  var by = {};
  list.forEach(function(x){
    var u = x.unit || (/فدان/.test(x.p) ? "للفدان" : /ساعة/.test(x.p) ? "في الساعة" : "في اليوم"), n = x.price || num(x.p);
    (by[u] = by[u] || []).push(n);
  });
  return Object.keys(by).map(function(u){
    var a = by[u]; return a.length + " معدة: من " + fmt(Math.min.apply(null, a)) + " لـ " + fmt(Math.max.apply(null, a)) + " جنيه " + u;
  }).join("\n");
}
function smallTalk(text){
  var n = text.split(" ").length, ty = matchEntity("type", text), g = matchEntity("gov", text), cr = matchEntity("crop", text);
  if (/(انا اسمي ايه|اسمي ايه|تعرف عني ايه|ايه اللي تعرفه عني|انا مين|مين انا|بياناتي)/.test(text)){
    if (!AUTH.uid) return {t:"مش عارف اسمك لأنك لسه ما دخلتش. سجّل دخولك وأنا أفتكر بياناتك.", chips:[{l:"سجّل دخولك", fn:function(){ show("account"); return {t:""}; }}]};
    var p = AUTH.s || {}, cnt = getFleet().filter(isMine).length, no = "مش مكتوب";
    return {t:"دي بياناتك:\n• الاسم: " + (p.name || no) + "\n• الإيميل: " + AUTH.email + "\n• التليفون: " + (p.phone || no) + "\n• المحافظة: " + (p.gov || no) + "\n• عدد معداتك: " + cnt,
      chips:[{l:"عدّل بياناتي", fn:function(){ show("account"); return {t:""}; }}]};
  }
  if (/(مع السلامه|سلامتك|تصبح على خير|الى اللقاء|باي|^سلام$|bye)/.test(text)) return {t:"مع السلامة! أي وقت محتاج معدة أو عايز تأجّر معدتك أنا موجود."};
  if (/(شكرا|تسلم|متشكر|مشكور|جزاك|يكرمك|يعطيك العافيه|thanks|thx)/.test(text)) return {t:pick(["العفو! أنا في الخدمة.","ولا يهمك، لو محتاج حاجة تانية قولّي.","تحت أمرك."])};
  if (n < 7 && /^(السلام عليكم|سلام عليكم|سلام|اهلا|اهلين|مرحبا|مرحبتين|هلا|هلو|هالو|هاي|ازيك|ازيكم|عامل ايه|عاملين ايه|صباح|مساء|يا هلا|hello|hi)/.test(text)){
    var hi = /صباح/.test(text) ? "صباح النور" : /مساء/.test(text) ? "مساء النور" : /السلام/.test(text) ? "وعليكم السلام ورحمة الله" : "أهلًا بيك";
    return {t:hi + " في حراث! تدور على معدة ولا عندك معدة وعايز تأجّرها؟", chips:START};
  }
  if (/(انت مين|مين انت|ايه ده|ايه حراث|حراث ايه|بتعمل ايه|بتشتغل ازاي|ازاي بتشتغل|الخدمه ايه|ايه الخدمه|ايه فايده|شرح|ازاي (استخدم|اشتغل|ابدا|اعمل|استعمل)|طريقه الاستخدام|كيف استخدم|مش عارف استخدم)/.test(text) ||
      /(مساعده|ساعدني|help|مش فاهم|اعمل ايه)/.test(text))
    return {t:"أنا حراث 👋 بساعدك تلاقي معدة زراعية للإيجار، أو تنشر معدتك.\n• عايز معدة؟ اكتب: محتاج جرار في الشرقية\n• عندك معدة؟ اكتب: عندي جرار في كفر الشيخ وعايز أأجّره\nاكتب بكلامك العادي.", chips:START};
  if (/(عموله|رسوم|مصاريف|ببلاش|مجانا|مجاني|الاشتراك|اشتراك)/.test(text))
    return {t:"حراث بيوصّلك بصاحب المعدة. السعر والدفع والنقل بتتفقوا عليهم مع بعض."};
  if (/(رقم صاحب|رقم المالك|رقم الراجل|ازاي اكلمه|ازاي اتواصل|اتواصل|اكلم صاحب|اكلمه)/.test(text))
    return {t:"اضغط «اتصل» أو «واتساب» على كارت المعدة. الأزرار بتظهر لما صاحب المعدة يكون حط رقمه."};
  if (/(نصب|ضمان|امان|موثوق|اضمن|ثقه|حرامي|مضمون)/.test(text))
    return {t:"حراث بيوصّلك بصاحب المعدة بس. شوف المعدة قبل ما تدفع، واتفق على السعر والمدة، ومتدفعش مقدم لحد متعرفوش."};
  if (/(اعدل|عدل|غير|احذف|امسح|شيل|الغي) (معدت|اعلان|معداتي)/.test(text))
    return {t:"من القايمة الجانبية افتح «معداتي»، وهتلاقي تعديل وحذف لكل معدة.", chips:[{l:"افتح معداتي", fn:function(){ show("mine"); return {t:""}; }}]};
  if (/(تسجيل دخول|سجل دخول|حسابي|انشاء حساب|اعمل حساب|حساب جديد)/.test(text))
    return {t:"تسجيل الدخول بيكون بجوجل أو بالإيميل من صفحة «حسابي».", chips:[{l:"افتح حسابي", fn:function(){ show("account"); return {t:""}; }}]};
  if (/(المعرض|وريني|اعرض الكل|كل المعدات|اعرضلي كل)/.test(text) && !OWNER_RE.test(text))
    return {t:"تمام، افتحلك المعرض.", chips:[{l:"افتح المعرض", fn:function(){ openGallery(); return {t:""}; }}]};
  if (ty && /(بكام|سعر|اسعار|تكلفه|كام الايجار|ايجار كام|متوسط|كام)/.test(text) && !OWNER_RE.test(text)){
    var r = rangeFor(ty.key, g && g.key);
    if (r) return {t:"أسعار " + ty.key + (g ? " في " + g.key : "") + " المتاحة دلوقتي (منها أمثلة للتجربة):\n" + r, chips:["محتاج " + ty.key]};
  }
  if (cr && /(امتى|ميعاد|مواعيد|معاد|موسم|مواسم|وقت|ازرع|تزرع|يزرع|احصد|تحصد|يحصد)/.test(text) && CROPS[cr.key]){
    var c = CROPS[cr.key];
    return {t:cr.key + " بيتزرع عادةً في " + monthsOf(c.p) + " وبيتحصد في " + monthsOf(c.h) + ". تحب أرشحلك معدات للمرحلة دي؟", chips:["محتاج محراث","محتاج آلة زراعة","محتاج حصادة"]};
  }
  return null;
}
function handle(raw){
  var text = norm(raw);
  LEX.stats.msgs++;
  if (!text) return {t:"ممكن توضّح أكتر؟"};
  if (/^(ال)?احصا/.test(text)) return statsReply();
  if (/(^| )(الغاء|الغي|ابدا من جديد|من الاول|بلاش)( |$)/.test(text)){ resetAll(); return {t:"تمام، نبدأ من الأول. عايز تدور على معدة ولا تأجّر معدتك؟", chips:START}; }
  if (S.confirming && /^(تمام|ايوه|اه|اكد|ثبت|ارفع|موافق|اوكي|ok|yes)( |$)/.test(text)) return saveDraft();
  if (!(S.mode === "owner" && S.ask)){ var st = smallTalk(text); if (st) return st; }
  var ownerSay = OWNER_RE.test(text);
  if (S.mode === "owner" && !ownerSay && FARMER_RE.test(text)) resetAll();
  if (ownerSay || S.mode === "owner") return ownerFlow(text);
  return farmerFlow(text);
}
