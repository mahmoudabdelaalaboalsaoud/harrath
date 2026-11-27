/* engine.js
   محرك الفهم: تنظيف النص، تصحيح الأخطاء الإملائية (Levenshtein)، فهم الأرقام بالكلام، استخراج البيانات */
function norm(s){
  return String(s == null ? "" : s).toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[\u0660-\u0669]/g, function(c){ return c.charCodeAt(0) - 1632; })
    .replace(/[\u06F0-\u06F9]/g, function(c){ return c.charCodeAt(0) - 1776; })
    .replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/ؤ/g, "و").replace(/ئ/g, "ي")
    .replace(/[^\u0621-\u064A0-9a-z.+ ]/g, " ").replace(/([\u0621-\u064Aa-z])\1{2,}/g, "$1").replace(/\s+/g, " ").trim();
}
/* تبسيط الحروف المتشابهة في الكتابة العامية (ز/ذ، س/ص/ث، ت/ط، ض/ظ، ك/ق) للمقارنة التقريبية */
function sloppy(s){
  return s.replace(/[ثص]/g, "س").replace(/ذ/g, "ز").replace(/ظ/g, "ض").replace(/ط/g, "ت").replace(/ق/g, "ك").replace(/ء/g, "");
}
function lev(a, b){
  var m = a.length, n = b.length, i, j, p = [], c;
  for (j = 0; j <= n; j++) p[j] = j;
  for (i = 1; i <= m; i++){
    var prev = p[0]; p[0] = i;
    for (j = 1; j <= n; j++){
      c = p[j];
      p[j] = Math.min(p[j] + 1, p[j-1] + 1, prev + (a.charAt(i-1) === b.charAt(j-1) ? 0 : 1));
      prev = c;
    }
  }
  return p[n];
}
var LEX = LEX || {alias:{}, cand:{}, unmet:{}, stats:{msgs:0, learned:0}};
var VOC = [];
function addV(kind, key, words){ words.forEach(function(w){ var n = norm(w); VOC.push({k:kind, key:key, w:n, s:sloppy(n)}); }); }

function variants(t){
  var v = [t], m = t.match(/^(?:وال|بال|لل|ال|و|ب|ل|ف)(.{3,})$/);
  if (m) v.push(m[1]);
  return v;
}
function matchEntity(kind, text){
  var padded = " " + text + " ", toks = text.split(" "), best = null, i, j, k, e, vs, v, d, th, a;
  for (i = 0; i < VOC.length; i++){
    e = VOC[i]; if (e.k !== kind) continue;
    if (e.w.indexOf(" ") > -1){
      if (padded.indexOf(" " + e.w + " ") > -1 && (!best || best.d > 0)) best = {key:e.key, d:0, t:e.w};
      continue;
    }
    for (j = 0; j < toks.length; j++){
      vs = variants(toks[j]);
      for (k = 0; k < vs.length; k++){
        v = vs[k];
        if (v === e.w) d = 0;
        else if (v.length >= 4 && e.w.length >= 4){
          th = e.w.length >= 7 ? 2 : 1;
          if (sloppy(v) === e.s) d = 1;
          else { d = lev(sloppy(v), e.s); if (d > th) continue; if (d === 0) d = 1; }
        }
        else continue;
        if (!best || d < best.d) best = {key:e.key, d:d, t:toks[j]};
      }
    }
  }
  for (j = 0; j < toks.length; j++){
    vs = variants(toks[j]);
    for (k = 0; k < vs.length; k++){
      a = LEX.alias[vs[k]];
      if (a && a.k === kind) best = {key:a.key, d:0, t:toks[j]};
    }
  }
  return best;
}
function known(tok){
  var vs = variants(tok), i, j;
  for (i = 0; i < vs.length; i++){
    if (STOP.indexOf(vs[i]) > -1 || LEX.alias[vs[i]]) return true;
    for (j = 0; j < VOC.length; j++) if (VOC[j].w === vs[i]) return true;
  }
  return /^[0-9.+]+$/.test(tok) || !!NUMW[tok] || !!NUMW[tok.slice(1)];
}
function unknownToken(text){
  var toks = text.split(" "), i;
  for (i = 0; i < toks.length; i++){
    if (toks[i].length >= 4 && !known(toks[i]) && !NUMW[toks[i]]) return toks[i];
  }
  return null;
}

function numWord(t){
  if (NUMW[t] != null) return NUMW[t];
  if (/^[وبلف]/.test(t) && NUMW[t.slice(1)] != null) return NUMW[t.slice(1)];
  return null;
}
function isK(t){ return KW[t] || (/^[وبلف]/.test(t) && KW[t.slice(1)]); }
function parseNum(text){
  var toks = text.split(" "), total = 0, cur = 0, found = false, i, t, w;
  for (i = 0; i < toks.length; i++){
    t = toks[i];
    if (/^[0-9]+(\.[0-9]+)?$/.test(t)){ cur = parseFloat(t); found = true; }
    else if (isK(t)){ total += (cur || 1) * 1000; cur = 0; found = true; }
    else { w = numWord(t); if (w != null){ if ((w === 0.5 || w === 0.25) && total > 0 && cur === 0) total += w * 1000; else cur += w; found = true; } }
  }
  return found ? total + cur : 0;
}
function extractOwner(text){
  var o = {}, t = text, merged = t.replace(/(\d)\s+(?=\d)/g, "$1"), mm, i, ty, g;
  mm = merged.match(/(?:\+?20)?(01[0125][0-9]{8})/);
  if (mm){ o.phone = mm[1]; t = merged.replace(mm[0], " "); }
  mm = t.match(/([0-9]{2,3}) ?حصان/);
  if (mm){ o.hp = mm[1]; t = t.replace(mm[0], " "); }
  ty = matchEntity("type", t); if (ty) o.type = ty.key;
  g = matchEntity("gov", t); if (g) o.gov = g.key;
  if (/(^| )(يوم|اليوم|لليوم|باليوم|يوميا|يومي|بيوم|يوميه|اليوميه)( |$)/.test(t)) o.unit = "في اليوم";
  else if (/فدان/.test(t)) o.unit = "للفدان";
  else if (/ساعه/.test(t)) o.unit = "في الساعة";
  for (i = 0; i < BRANDS.length; i++){ if ((" " + t + " ").indexOf(" " + norm(BRANDS[i]) + " ") > -1){ o.brand = BRANDS[i]; break; } }
  o.num = parseNum(t.replace(/[0-9]+ ?(فدان)/g, " "));
  return o;
}
function cleanPhone(s){
  var t = norm(s).replace(/[ +]/g, "");
  if (t.indexOf("20") === 0 && t.length === 12) t = "0" + t.slice(2);
  return /^01[0125][0-9]{8}$/.test(t) ? t : "";
}
