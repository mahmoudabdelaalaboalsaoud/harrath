/* app.js
   الواجهة: عرض الرسائل والكروت والصور والمايك، وبتستدعي المحرك من باقي الملفات */
function $(i){ return document.getElementById(i); }
var log = $("log"), chips = $("chips"), form = $("form"), text = $("text"), mic = $("mic"), clip = $("clip"), file = $("file"), tray = $("tray");

function add(msg, who){
  var d = document.createElement("div"); d.className = "msg " + who; d.textContent = msg;
  log.appendChild(d); log.scrollTop = log.scrollHeight; return d;
}
function imgEl(src, cls, alt){ var i = document.createElement("img"); i.src = src; if (cls) i.className = cls; i.alt = alt || "صورة المعدة"; return i; }
function link(href, label, cls){
  var a = document.createElement("a"); a.href = href; a.target = "_blank"; a.rel = "noopener";
  a.className = "cta " + cls; a.textContent = label; return a;
}
function showCards(list){
  var box = document.createElement("div"); box.className = "cards";
  list.forEach(function(x){
    var c = document.createElement("div"); c.className = "card";
    if (x.photos && x.photos[0]) c.appendChild(imgEl(x.photos[0], "ph", x.n));
    var b = document.createElement("b"); b.textContent = x.n;
    var s = document.createElement("span"); s.textContent = "المحافظة: " + x.g;
    var p = document.createElement("div"); p.className = "price"; p.textContent = x.p;
    c.appendChild(b); c.appendChild(s); c.appendChild(p);
    var ph = cleanPhone(x.phone);
    if (ph){
      var k = document.createElement("div"); k.className = "contact";
      k.appendChild(link("tel:" + ph, "اتصل", "tel"));
      k.appendChild(link("https://wa.me/20" + ph.slice(1), "واتساب", "wa"));
      c.appendChild(k);
    }
    if (x.mine){
      var d = document.createElement("button"); d.type = "button"; d.className = "del"; d.textContent = "حذف معدتي";
      d.addEventListener("click", function(){ STORE.delEq(x.id); c.remove(); });
      c.appendChild(d);
    }
    box.appendChild(c);
  });
  log.appendChild(box); log.scrollTop = log.scrollHeight;
}
function showConfirm(){
  var d = S.draft, price = fmt(d.price) + " جنيه " + d.unit;
  var name = d.type + (d.brand ? " " + d.brand : "") + (d.hp ? " " + d.hp + " حصان" : "");
  var box = document.createElement("div"); box.className = "msg bot";
  var t = document.createElement("div");
  t.textContent = "راجع بيانات معدتك قبل الرفع:\n• المعدة: " + name + "\n• المحافظة: " + d.gov + "\n• السعر: " + price + "\n• رقم التواصل: " + d.phone;
  box.appendChild(t);
  if (PHOTOS.length){
    var ph = document.createElement("div"); ph.className = "photos";
    PHOTOS.forEach(function(s){ ph.appendChild(imgEl(s)); });
    box.appendChild(ph);
  }
  var acts = document.createElement("div"); acts.className = "acts";
  var yes = document.createElement("button"); yes.type = "button"; yes.className = "yes"; yes.textContent = "تأكيد ورفع المعدة";
  var no = document.createElement("button"); no.type = "button"; no.className = "no"; no.textContent = "تعديل";
  yes.addEventListener("click", function(){ acts.remove(); reply(saveDraft()); });
  no.addEventListener("click", function(){ acts.remove(); S.confirming = false; reply({t:"تمام، قولّي إيه اللي تغيّره (مثلًا: السعر 1400)."}); text.focus(); });
  acts.appendChild(yes); acts.appendChild(no); box.appendChild(acts);
  log.appendChild(box); log.scrollTop = log.scrollHeight;
}
function setChips(list){
  chips.innerHTML = "";
  chips.style.display = list.length ? "flex" : "none";
  list.forEach(function(c){
    var b = document.createElement("button"); b.type = "button"; b.className = "chip";
    b.textContent = c.l || c;
    b.addEventListener("click", function(){
      if (typeof c === "string"){ send(c); }
      else { add(c.l, "user"); reply(c.fn()); }
    });
    chips.appendChild(b);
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
    drawTray();
    log.scrollTop = log.scrollHeight;
  });
}
function send(q){
  q = String(q).trim();
  if (!q) return;
  add(q, "user");
  reply(handle(q));
}
form.addEventListener("submit", function(e){ e.preventDefault(); var v = text.value; text.value = ""; send(v); });

add("أهلًا بيك في حراث 👋\nاكتب بأي طريقة تريحك، حتى لو بالعامية أو فيها أخطاء. تدور على معدة ولا عندك معدة وعايز تأجّرها؟", "bot");
setChips(START);

/* الصور */
function drawTray(){
  tray.innerHTML = "";
  PHOTOS.forEach(function(s, i){
    var w = document.createElement("div"); w.className = "th"; w.appendChild(imgEl(s));
    var x = document.createElement("button"); x.type = "button"; x.textContent = "×"; x.setAttribute("aria-label", "إزالة الصورة");
    x.addEventListener("click", function(){ PHOTOS.splice(i, 1); drawTray(); });
    w.appendChild(x); tray.appendChild(w);
  });
  tray.className = "tray" + (PHOTOS.length ? " has" : "");
}
function shrink(f){
  return new Promise(function(res, rej){
    var fr = new FileReader();
    fr.onload = function(){
      var im = new Image();
      im.onload = function(){
        var s = Math.min(1, 640 / Math.max(im.width, im.height)), c = document.createElement("canvas");
        c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
        c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
        res(c.toDataURL("image/jpeg", 0.6));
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
        if (total > 200000){ add("الصور كبيرة شوية، جرّب صور أقل.", "bot"); return; }
        PHOTOS.push(u);
      }).catch(function(){ add("معرفتش أقرا إحدى الصور.", "bot"); });
    });
  }, Promise.resolve()).then(function(){
    drawTray();
    if (PHOTOS.length > before){
      add("📎 أرفقت " + (PHOTOS.length - before) + " صورة", "user");
      if (S.mode !== "owner"){ S.mode = "owner"; }
      S.confirming = false; reply(nextOwner());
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
