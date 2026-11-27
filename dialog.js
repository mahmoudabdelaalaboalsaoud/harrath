/* dialog.js
   مدير الحوار: خطوات المزارع وخطوات صاحب المعدة، والتعلم من المستخدمين */
var S = {mode:null, draft:{}, ask:null, confirming:false, skipPhotos:false, farmer:{}};
var PHOTOS = [];
var START = ["محتاج جرار في المنيا","عايز كومبين للقمح","عندي جرار وعايز أأجّره"];

var OWNER_RE = /(عندي|معايا|املك|ملكي|للايجار|اعرض|اضيف|اضف|ارفع|اسجل|معدتي)/;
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
    LEX.unmet[u] = (LEX.unmet[u] || 0) + 1; saveLex(); STORE.suggest("unmet", u);
    return {t:"سجّلت إن في ناس بتدور على «" + u + "»، وده بيساعدنا نضيفها للمنصة.", chips:START};
  }});
  chips.push({l:"مش معدة", fn:function(){
    LEX.alias[u] = {k:"ignore", key:""}; saveLex();
    return {t:"تمام، هتجاهلها. محتاج إيه؟", chips:START};
  }});
  return {t:"مفهمتش كلمة «" + u + "». تقصد أنهي معدة؟", chips:chips};
}
function cropReply(F){
  return {t:seasonNote(F.crop) + "لمحصول " + F.crop + " عادةً بتحتاج: محراث وتسوية ليزر لتجهيز الأرض، وآلة زراعة، ورشاش للمكافحة، وحصادة ودراسة وقت الحصاد. تبدأ بأنهي؟",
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
    LEX.unmet[F.type] = (LEX.unmet[F.type] || 0) + 1; saveLex(); STORE.suggest("unmet", F.type);
    return {t:"لسه مفيش " + F.type + " على المنصة. سجّلت إن في ناس بتدور عليها علشان نشجّع أصحاب المعدات يضيفوها.", chips:START};
  }
  list = list.slice(0, 4);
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
  var a = text.match(/([0-9]+(?:\.[0-9]+)?) ?فدان/);
  if (ty){ F.type = ty.key; if (ty.d > 0) bumpCand(ty.t, "type", ty.key); }
  if (g){ F.gov = g.key; if (g.d > 0) bumpCand(g.t, "gov", g.key); }
  if (cr) F.crop = cr.key;
  if (a) F.area = parseFloat(a[1]);
  if (!F.gov && /سينا/.test(text)) return sinaiAsk();
  if (!F.type && !F.crop){
    var u = unknownToken(text);
    if (u) return clarify(u, text);
    if (F.gov) return {t:"في " + F.gov + " تمام. محتاج أنهي معدة؟", chips:typeChips()};
    return {t:"أنا بساعدك تلاقي معدة زراعية أو تضيف معدتك للإيجار. جرّب تكتب مثلًا: «محتاج جرار في المنيا».", chips:START};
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
  if (!d.type){ S.ask = "type"; return {t:"تمام! المعدة دي نوعها إيه؟ (جرار، حصادة، رشاش...)", chips:typeChips()}; }
  if (!d.gov){ S.ask = "gov"; return {t:"المعدة موجودة في أنهي محافظة؟", chips:ownerGovChips()}; }
  if (!d.price){ S.ask = "price"; return {t:"سعر الإيجار كام؟ (مثلًا: 1300 أو «ألف وتلتميت»)"}; }
  if (!d.unit){ S.ask = "unit"; return {t:"والسعر ده لليوم ولا للفدان ولا للساعة؟", chips:["في اليوم","للفدان","في الساعة"]}; }
  if (!d.phone){ S.ask = "phone"; return {t:"رقم موبايلك للتواصل؟ (هيظهر للمزارعين)"}; }
  if (!PHOTOS.length && !S.skipPhotos){ S.ask = "photos"; return {t:"ابعت صور للمعدة بزرار الدبوس 📎، أو قول «من غير صور».", chips:["من غير صور"]}; }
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
  if (x.num >= 20 && x.num <= 50000 && (x.unit || had === "price" || had === "unit" || /(سعر|جنيه)/.test(text))) d.price = x.num;
  if (had === "photos" && /(^| )(من غير|بدون|مفيش|لا|كفايه)( |$)/.test(text)) S.skipPhotos = true;
  if (had === "type" && !d.type){ var u = unknownToken(text); if (u) return clarify(u, text); }
  if (had === "phone" && !d.phone) return {t:"الرقم مش واضح. اكتبه 11 رقم وبيبدأ بـ010 أو 011 أو 012 أو 015."};
  if (had === "price" && !d.price) return {t:"مفهمتش السعر. اكتبه بالأرقام زي 1300 أو بالكلام زي «ألف وتلتميت»."};
  if (had === "gov" && !d.gov) return {t:"مش عارف المحافظة دي. اكتب اسمها زي المنيا أو البحيرة أو شمال سيناء.", chips:ownerGovChips()};
  S.confirming = false;
  return nextOwner();
}
function saveDraft(){
  if (S.saving) return Promise.resolve({t:"استنى ثواني، بنرفع المعدة…"});
  if (!AUTH.uid) return Promise.resolve({t:"علشان ترفع معدتك لازم تسجّل دخول الأول (دقيقة واحدة). بياناتك محفوظة وهكمّل بعد التسجيل.",
    chips:[{l:"تسجيل الدخول", fn:function(){ show("account"); return {t:""}; }}]});
  var d = S.draft, name = d.type + (d.brand ? " " + d.brand : "") + (d.hp ? " " + d.hp + " حصان" : "");
  var it = {t:d.type, n:name, g:d.gov, price:d.price, unit:d.unit, p:fmt(d.price) + " جنيه " + d.unit, phone:d.phone, photos:PHOTOS.slice()};
  S.saving = true;
  return STORE.addEq(it).then(function(ok){
    S.saving = false;
    if (!ok){
      var le = STORE.lastError || "";
      var why = /max equipment/.test(le) ? "وصلت للحد الأقصى: 30 معدة للحساب الواحد."
        : /too many uploads/.test(le) ? "رفعت معدات كتير في ساعة واحدة، جرّب بعد شوية."
        : /^photo/.test(le) ? "معرفتش أرفع الصور (" + le + ")."
        : le ? "تفاصيل الخطأ: " + le : "اتأكد من النت وجرّب تاني.";
      return {t:"معرفتش أرفع المعدة دلوقتي. " + why, confirm:true};
    }
    resetAll();
    return {t:"تمام، معدتك اترفعت وبقت ظاهرة للمزارعين 👍\nتحب تضيف معدة تانية ولا تدور على معدة؟", chips:START, saved:true};
  });
}
function statsReply(){
  var al = Object.keys(LEX.alias).filter(function(k){ return LEX.alias[k].k !== "ignore"; });
  var um = Object.keys(LEX.unmet).sort(function(a, b){ return LEX.unmet[b] - LEX.unmet[a]; }).slice(0, 3);
  return {t:"📊 إحصائيات التعلم:\n• رسائل اتعاملت معاها: " + LEX.stats.msgs + "\n• كلمات اتعلمتها: " + al.length + (al.length ? " (" + al.slice(-5).join("، ") + ")" : "") +
    "\n• أكتر طلبات مش متوفرة: " + (um.length ? um.map(function(k){ return k + " (" + LEX.unmet[k] + ")"; }).join("، ") : "لسه مفيش")};
}
function handle(raw){
  var text = norm(raw);
  LEX.stats.msgs++;
  if (!text) return {t:"ممكن توضّح أكتر؟"};
  if (/^(ال)?احصا/.test(text)) return statsReply();
  if (/(الغاء|الغي|ابدا من جديد|من الاول|بلاش)/.test(text)){ resetAll(); return {t:"تمام، نبدأ من الأول. عايز تدور على معدة ولا تأجّر معدتك؟", chips:START}; }
  if (S.confirming && /^(تمام|ايوه|اه|اكد|ثبت|ارفع|موافق|اوكي|ok|yes)( |$)/.test(text)) return saveDraft();
  if (/(شكرا|تسلم|متشكر)/.test(text)) return {t:pick(["العفو! أنا في الخدمة.","ولا يهمك، لو محتاج حاجة تانية قولّي."])};
  if (/^(سلام|السلام|اهلا|مرحبا|ازيك|هاي|صباح|مساء)/.test(text) && text.split(" ").length < 4) return {t:"أهلًا بيك في حراث! تدور على معدة ولا عندك معدة وعايز تأجّرها؟", chips:START};
  var ownerSay = OWNER_RE.test(text);
  if (S.mode === "owner" && !ownerSay && FARMER_RE.test(text)) resetAll();
  if (ownerSay || S.mode === "owner") return ownerFlow(text);
  return farmerFlow(text);
}
