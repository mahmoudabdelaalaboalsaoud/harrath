/* store.js
   التخزين على Supabase (REST). بيستخدم جلسة المستخدم لو مسجّل دخول. */
function sb(path, opts){
  opts = opts || {};
  return AUTH.ensure().then(function(){
    var h = {apikey: SUPABASE_KEY, "Content-Type": "application/json"};
    if (AUTH.token()) h.Authorization = "Bearer " + AUTH.token();
    opts.headers = Object.assign(h, opts.headers || {});
    return fetch(SUPABASE_URL + "/rest/v1/" + path, opts);
  });
}
function okPhoto(s){ return typeof s === "string" && s.indexOf("data:image/jpeg;base64,") === 0 && s.length < 260000; }
function toItem(r){
  return {id: r.id, o: r.owner_id || null, t: String(r.type || ""), n: String(r.name || ""), g: String(r.gov || ""),
    price: Number(r.price) || 0, unit: String(r.unit || ""),
    p: Number(r.price).toLocaleString("en-US") + " جنيه " + String(r.unit || ""),
    phone: r.phone || "", photos: (r.photos || []).filter(okPhoto).slice(0, 3)};
}
function isMine(x){ return !!AUTH.uid && x.o === AUTH.uid && x.id && String(x.id).indexOf("new") !== 0; }
var STORE = {
  k2: "harrath_lex_v1", eq: [], sent: {}, lastError: "",
  init: function(){
    try{
      var l = JSON.parse(localStorage.getItem(this.k2) || "null");
      if (l){ LEX.alias = l.alias || {}; LEX.cand = l.cand || {}; LEX.unmet = l.unmet || {}; LEX.stats = l.stats || {msgs:0, learned:0}; }
    }catch(e){}
    this.refresh();
  },
  refresh: function(){
    var self = this;
    sb("lexicon?select=term,meaning_kind,meaning_key&kind=eq.alias&approved=eq.true&limit=500")
      .then(function(r){ return r.ok ? r.json() : []; })
      .then(function(rows){
        rows.forEach(function(r){
          var t = norm(r.term);
          if (t && r.meaning_key && !LEX.alias[t]) LEX.alias[t] = {k: r.meaning_kind, key: r.meaning_key};
        });
      }).catch(function(){});
    return sb("equipment?select=*&order=created_at.desc&limit=200")
      .then(function(r){ return r.ok ? r.json() : []; })
      .then(function(rows){ self.eq = rows.map(toItem).filter(function(x){ return x.t && x.n && x.g; }); })
      .catch(function(){});
  },
  addEq: function(it){
    var self = this;
    var row = {type: it.t, name: it.n, gov: it.g, price: it.price, unit: it.unit, phone: it.phone, photos: it.photos || []};
    return sb("equipment", {method: "POST", headers: {Prefer: "return=minimal"}, body: JSON.stringify(row)})
      .then(function(r){
        if (!r.ok) return r.text().then(function(t){ self.lastError = r.status + " " + String(t).slice(0, 140); return false; });
        self.eq.unshift({id: "new" + Date.now(), o: AUTH.uid, t: it.t, n: it.n, g: it.g, price: it.price, unit: it.unit, p: it.p, phone: it.phone, photos: it.photos || []});
        self.refresh();
        return true;
      }).catch(function(e){ self.lastError = "network " + (e && e.message ? e.message : ""); return false; });
  },
  updateEq: function(id, f){
    return sb("equipment?id=eq." + encodeURIComponent(id), {method: "PATCH", headers: {Prefer: "return=minimal"}, body: JSON.stringify(f)})
      .then(function(r){ return r.ok ? {ok: true} : r.text().then(function(t){ return {ok: false, err: r.status + " " + String(t).slice(0, 120)}; }); })
      .catch(function(){ return {ok: false, err: "مفيش اتصال بالنت"}; });
  },
  delEq: function(id){
    return sb("equipment?id=eq." + encodeURIComponent(id), {method: "DELETE"})
      .then(function(r){ return r.ok ? {ok: true} : {ok: false, err: String(r.status)}; })
      .catch(function(){ return {ok: false, err: "network"}; });
  },
  suggest: function(kind, term, mk, key){
    term = String(term || "").slice(0, 40);
    if (term.length < 2) return;
    var id = kind + "|" + term + "|" + key;
    if (this.sent[id]) return;
    this.sent[id] = 1;
    sb("lexicon", {method: "POST", headers: {Prefer: "return=minimal"},
      body: JSON.stringify({kind: kind, term: term, meaning_kind: mk || null, meaning_key: key || null})}).catch(function(){});
  },
  saveLex: function(){ try{ localStorage.setItem(this.k2, JSON.stringify(LEX)); }catch(e){} }
};
STORE.init();
function getFleet(){ return STORE.eq.concat(baseFleet); }
