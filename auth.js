/* auth.js
   حسابات المستخدمين عن طريق Supabase Auth (إيميل وكلمة سر). الجلسة بتتحفظ في المتصفح. */
var AUTH = {
  s: null, uid: null, email: null, K: "harrath_sess_v1",
  load: function(){
    try{
      var s = JSON.parse(localStorage.getItem(this.K) || "null");
      if (s && s.rt){ this.s = s; this.uid = s.uid; this.email = s.email; }
    }catch(e){}
  },
  apply: function(j){
    this.s = {at: j.access_token, rt: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000,
      uid: j.user && j.user.id, email: j.user && j.user.email};
    this.uid = this.s.uid; this.email = this.s.email;
    try{ localStorage.setItem(this.K, JSON.stringify(this.s)); }catch(e){}
  },
  clear: function(){
    this.s = null; this.uid = null; this.email = null;
    try{ localStorage.removeItem(this.K); }catch(e){}
  },
  token: function(){ return this.s ? this.s.at : null; },
  ensure: function(){
    var self = this;
    if (!this.s) return Promise.resolve(false);
    if (Date.now() < this.s.exp - 60000) return Promise.resolve(true);
    return this.call("token?grant_type=refresh_token", {refresh_token: this.s.rt}).then(function(r){
      if (r.ok){ self.apply(r.j); return true; }
      self.clear(); return false;
    });
  },
  call: function(path, body){
    return fetch(SUPABASE_URL + "/auth/v1/" + path, {
      method: "POST", headers: {apikey: SUPABASE_KEY, "Content-Type": "application/json"}, body: JSON.stringify(body)
    }).then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){ return {ok: r.ok, j: j}; }); })
      .catch(function(){ return {ok: false, j: {msg: "network"}}; });
  },
  nice: function(j){
    var m = String(j.msg || j.error_description || j.message || "");
    if (/invalid login/i.test(m)) return "الإيميل أو كلمة السر غلط.";
    if (/already registered|already been registered/i.test(m)) return "الإيميل ده مسجّل قبل كده، جرّب تسجيل الدخول.";
    if (/at least 6|weak/i.test(m)) return "كلمة السر لازم تكون 6 حروف أو أرقام على الأقل.";
    if (/valid email|invalid format|unable to validate email/i.test(m)) return "اكتب إيميل صحيح.";
    if (/not confirmed/i.test(m)) return "لازم تفعّل الإيميل الأول من الرسالة اللي وصلتلك.";
    if (/rate limit|too many/i.test(m)) return "محاولات كتير، استنى شوية وجرّب تاني.";
    if (m === "network") return "مفيش اتصال بالنت.";
    return "حصلت مشكلة (" + m.slice(0, 80) + ").";
  },
  signIn: function(email, pw){
    var self = this;
    return this.call("token?grant_type=password", {email: email, password: pw}).then(function(r){
      if (r.ok && r.j.access_token){ self.apply(r.j); return {ok: true}; }
      return {ok: false, err: self.nice(r.j)};
    });
  },
  signUp: function(email, pw){
    var self = this;
    return this.call("signup", {email: email, password: pw}).then(function(r){
      if (!r.ok) return {ok: false, err: self.nice(r.j)};
      if (r.j.access_token){ self.apply(r.j); return {ok: true}; }
      return {ok: true, confirm: true};
    });
  },
  signOut: function(){
    var t = this.token();
    this.clear();
    if (!t) return Promise.resolve();
    return fetch(SUPABASE_URL + "/auth/v1/logout", {method: "POST", headers: {apikey: SUPABASE_KEY, Authorization: "Bearer " + t}}).catch(function(){});
  }
};
AUTH.load();
