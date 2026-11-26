/* store.js
   التخزين (دلوقتي في المتصفح). هنبدّل محتواه بـ Supabase بدون ما نلمس باقي الملفات */
/* التخزين: دلوقتي في المتصفح، وبعدين هنبدّله بـ Supabase */
var STORE = {
  k1: "harrath_eq_v1", k2: "harrath_lex_v1", eq: [],
  init: function(){
    try{
      this.eq = JSON.parse(localStorage.getItem(this.k1) || "[]");
      var l = JSON.parse(localStorage.getItem(this.k2) || "null");
      if (l){ LEX.alias = l.alias || {}; LEX.cand = l.cand || {}; LEX.unmet = l.unmet || {}; LEX.stats = l.stats || {msgs:0, learned:0}; }
    }catch(e){}
  },
  addEq: function(it){
    this.eq.push(it);
    try{ localStorage.setItem(this.k1, JSON.stringify(this.eq)); return true; }
    catch(e){ if (e && e.name === "QuotaExceededError"){ this.eq.pop(); return false; } return true; }
  },
  delEq: function(id){
    this.eq = this.eq.filter(function(x){ return x.id !== id; });
    try{ localStorage.setItem(this.k1, JSON.stringify(this.eq)); }catch(e){}
  },
  saveLex: function(){ try{ localStorage.setItem(this.k2, JSON.stringify(LEX)); }catch(e){} }
};
STORE.init();
function getFleet(){ return baseFleet.concat(STORE.eq); }
