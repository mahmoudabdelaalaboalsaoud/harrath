/* store.js
   التخزين على Supabase: المعدات، الصور (Storage)، القاموس، ومراجعة المشرف. */
function sb(path, opts){
  opts = opts || {};
  return AUTH.ensure().then(function(){
    var h = {apikey: SUPABASE_KEY, "Content-Type": "application/json"};
    if (AUTH.token()) h.Authorization = "Bearer " + AUTH.token();
    opts.headers = Object.assign(h, opts.headers || {});
    return fetch(SUPABASE_URL + "/rest/v1/" + path, opts);
  });
}
var PHOTO_BASE = SUPABASE_URL + "/storage/v1/object/public/equipment-photos/";
function okPhoto(s){
  return typeof s === "string" && ((s.indexOf(PHOTO_BASE) === 0 && s.length < 300) || (s.indexOf("data:image/jpeg;base64,") === 0 && s.length < 260000));
}
function dataToBlob(d){
  var b = atob(d.split(",")[1]), n = b.length, a = new Uint8Array(n), i;
  for (i = 0; i < n; i++) a[i] = b.charCodeAt(i);
  return new Blob([a], {type: "image/jpeg"});
}
function toItem(r){
  return {id: r.id, o: r.owner_id || null, t: String(r.type || ""), n: String(r.name || ""), g: String(r.gov || ""),
    price: Number(r.price) || 0, unit: String(r.unit || ""),
    p: Number(r.price).toLocaleString("en-US") + " جنيه " + String(r.unit || ""),
    phone: r.phone || "", photos: (r.photos || []).filter(okPhoto).slice(0, 3)};
}
function isMine(x){ return !!AUTH.uid && x.o === AUTH.uid && x.id && String(x.id).indexOf("new") !== 0; }
var STORE = {
  k2: "harrath_lex_v1", eq: [], sent: {}, sentN: 0, lastError: "", admin: false, onAdmin: null, loaded: false, onData: null,
  init: function(){
    try{
      var l = JSON.parse(localStorage.getItem(this.k2) || "null");
      if (l){ LEX.alias = l.alias || {}; LEX.cand = l.cand || {}; LEX.unmet = l.unmet || {}; LEX.stats = l.stats || {msgs:0, learned:0}; }
    }catch(e){}
    this.refresh();
  },
  checkAdmin: function(){
    var self = this;
    if (!AUTH.uid){ self.admin = false; if (self.onAdmin) self.onAdmin(); return Promise.resolve(); }
    return sb("admins?select=user_id").then(function(r){ return r.ok ? r.json() : []; })
      .then(function(rows){ self.admin = rows.length > 0; if (self.onAdmin) self.onAdmin(); }).catch(function(){});
  },
  refresh: function(){
    var self = this;
    this.checkAdmin();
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
      .catch(function(){})
      .then(function(){ self.loaded = true; if (self.onData) self.onData(); });
  },
  uploadPhotos: function(list){
    return AUTH.ensure().then(function(){
      return Promise.all(list.map(function(d, i){
        if (d.indexOf("data:") !== 0) return Promise.resolve(d);
        var path = AUTH.uid + "/" + Date.now() + "-" + i + Math.floor(Math.random() * 1e6) + ".jpg";
        return fetch(SUPABASE_URL + "/storage/v1/object/equipment-photos/" + path, {
          method: "POST", headers: {apikey: SUPABASE_KEY, Authorization: "Bearer " + AUTH.token(), "Content-Type": "image/jpeg"}, body: dataToBlob(d)
        }).then(function(r){
          if (!r.ok) return r.text().then(function(t){ throw new Error("photo " + r.status + " " + String(t).slice(0, 100)); });
          return PHOTO_BASE + path;
        });
      }));
    });
  },
  addEq: function(it){
    var self = this;
    return this.uploadPhotos(it.photos || []).then(function(urls){
      var row = {type: it.t, name: it.n, gov: it.g, price: it.price, unit: it.unit, phone: it.phone, photos: urls};
      return sb("equipment", {method: "POST", headers: {Prefer: "return=minimal"}, body: JSON.stringify(row)}).then(function(r){
        if (!r.ok) return r.text().then(function(t){ self.lastError = r.status + " " + String(t).slice(0, 140); return false; });
        self.eq.unshift({id: "new" + Date.now(), o: AUTH.uid, t: it.t, n: it.n, g: it.g, price: it.price, unit: it.unit, p: it.p, phone: it.phone, photos: urls});
        self.refresh();
        return true;
      });
    }).catch(function(e){ self.lastError = (e && e.message) ? e.message : "network"; return false; });
  },
  updateEq: function(id, f){
    return sb("equipment?id=eq." + encodeURIComponent(id), {method: "PATCH", headers: {Prefer: "return=minimal"}, body: JSON.stringify(f)})
      .then(function(r){ return r.ok ? {ok: true} : r.text().then(function(t){ return {ok: false, err: r.status + " " + String(t).slice(0, 120)}; }); })
      .catch(function(){ return {ok: false, err: "مفيش اتصال بالنت"}; });
  },
  delEq: function(id){
    var item = this.eq.filter(function(x){ return x.id === id; })[0];
    return sb("equipment?id=eq." + encodeURIComponent(id), {method: "DELETE"}).then(function(r){
      if (!r.ok) return {ok: false, err: String(r.status)};
      ((item && item.photos) || []).forEach(function(u){
        if (u.indexOf(PHOTO_BASE) === 0){
          fetch(SUPABASE_URL + "/storage/v1/object/equipment-photos/" + u.slice(PHOTO_BASE.length),
            {method: "DELETE", headers: {apikey: SUPABASE_KEY, Authorization: "Bearer " + AUTH.token()}}).catch(function(){});
        }
      });
      return {ok: true};
    }).catch(function(){ return {ok: false, err: "network"}; });
  },
  suggest: function(kind, term, mk, key){
    term = String(term || "").slice(0, 40);
    if (term.length < 2 || this.sentN >= 15) return;
    var id = kind + "|" + term + "|" + key;
    if (this.sent[id]) return;
    this.sent[id] = 1; this.sentN++;
    sb("lexicon", {method: "POST", headers: {Prefer: "return=minimal"},
      body: JSON.stringify({kind: kind, term: term, meaning_kind: mk || null, meaning_key: key || null})}).catch(function(){});
  },
  bump: function(kind, term){
    term = String(term || "").slice(0, 40);
    this.bumpN = this.bumpN || 0;
    if (term.length < 2 || this.bumpN >= 40) return;
    var id = "b|" + kind + "|" + term;
    if (this.sent[id]) return;
    this.sent[id] = 1; this.bumpN++;
    sb("rpc/bump", {method: "POST", body: JSON.stringify({k: kind, t: term})}).catch(function(){});
  },
  loadStats: function(){
    return sb("rpc/admin_stats", {method: "POST", body: "{}"}).then(function(r){
      return r.ok ? r.json().then(function(j){ return {ok: true, j: j}; })
                  : r.text().then(function(t){ return {ok: false, err: r.status + " " + String(t).slice(0, 150)}; });
    }).catch(function(){ return {ok: false, err: "network"}; });
  },
  loadReview: function(){
    return sb("lexicon?select=*&approved=eq.false&order=created_at.desc&limit=300")
      .then(function(r){ return r.ok ? r.json() : []; }).catch(function(){ return []; });
  },
  reviewSet: function(id, ok){
    var p = ok ? sb("lexicon?id=eq." + encodeURIComponent(id), {method: "PATCH", body: JSON.stringify({approved: true})})
               : sb("lexicon?id=eq." + encodeURIComponent(id), {method: "DELETE"});
    return p.then(function(r){ return {ok: r.ok}; }).catch(function(){ return {ok: false}; });
  },
  saveLex: function(){ try{ localStorage.setItem(this.k2, JSON.stringify(LEX)); }catch(e){} }
};
STORE.init();
function getFleet(){
  return STORE.eq.length >= DEMO_UNTIL ? STORE.eq : STORE.eq.concat(baseFleet);
}
