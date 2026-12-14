/* CalcGineer ⇄ LaTeX for the typeset (MathLive) editor.
   CGTex.toLatex(text) turns a formula as shown (Greek letters as letters: "ρ_w*g*h", "p := 6 bar") into LaTeX for MathLive;
   CGTex.fromLatex(latex) turns what MathLive holds back into that text. Both return null when they can't, so the caller can keep
   the text editor for that line. Names are letters run together (MathLive keeps b, a, r apart; here they are one name "bar"),
   a number followed by a name gets a space (6 bar: the unit), and a space typed in the formula (\:) stays a space. */
(function () {
  'use strict';
  const GREEK = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'θ',
    iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', varrho: 'ρ', sigma: 'σ', varsigma: 'ς', tau: 'τ',
    upsilon: 'υ', phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
    Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Upsilon: 'Υ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω' };
  const CMD_OF = {};
  Object.entries(GREEK).forEach(([n, c]) => { if (!CMD_OF[c] && !/^var/.test(n)) CMD_OF[c] = n; });
  CMD_OF['ϕ'] = 'phi'; CMD_OF['ϵ'] = 'epsilon'; CMD_OF['ϑ'] = 'theta';
  const FN_CMD = { sin: 1, cos: 1, tan: 1, cot: 1, sec: 1, csc: 1, sinh: 1, cosh: 1, tanh: 1, coth: 1, ln: 1, log: 1, exp: 1, det: 1, min: 1, max: 1, lg: 1, arg: 1 };
  const FN_BACK = { arcsin: 'asin', arccos: 'acos', arctan: 'atan' };
  const ID0 = /[A-Za-zÀ-ÖØ-öø-ɏͰ-ϿµΩ°ℓ]/, IDC = /[\w$À-ÖØ-öø-ɏͰ-ϿµΩ°ℓ]/;

  /* ---------------- text → LaTeX ---------------- */
  // lenient (a line with an error, shown typeset anyway): a character it doesn't know is kept as it is ('raw'), a string
  // without its closing " runs to the end. Each token has .at, its place in the text (for marking where an error is).
  function tokenize(s, lenient) {
    const out = [];
    let i = 0;
    const push = (k, at) => { k.at = at; out.push(k); };
    while (i < s.length) {
      const c = s[i], two = s.slice(i, i + 2);
      if (/\s/.test(c)) { let j = i; while (j < s.length && /\s/.test(s[j])) j++; push({ t: 'sp' }, i); i = j; continue; }
      if (c === '□') { push({ t: 'num', s: '□' }, i); i++; continue; }   // an empty box
      const num = s.slice(i).match(/^(?:\d+(?:\.(?!\.)\d*)?|\.\d+)(?:[eE][-+]?\d+)?/);
      if (num) { push({ t: 'num', s: num[0] }, i); i += num[0].length; continue; }
      if (ID0.test(c) || c === '_' || c === '$') {
        let j = i + 1; while (j < s.length && IDC.test(s[j])) j++;
        push({ t: 'name', s: s.slice(i, j) }, i); i = j; continue;
      }
      if (c === '"') {
        let j = s.indexOf('"', i + 1);
        if (j < 0) { if (!lenient) return null; push({ t: 'str', s: s.slice(i), open: true }, i); i = s.length; continue; }
        push({ t: 'str', s: s.slice(i, j + 1) }, i); i = j + 1; continue;
      }
      if ([':=', '==', '?=', '<=', '>=', '!=', '..'].includes(two)) { push({ t: 'op', s: two }, i); i += 2; continue; }
      if ('+-−*·×/÷^()[],;:=<>!|\'′″%‰?ᵀ⨯'.includes(c)) { push({ t: 'op', s: c === '−' ? '-' : c === '·' || c === '×' ? '*' : c === '÷' ? '/' : c === '″' ? "''" : c === '′' ? "'" : c }, i); i++; continue; }
      if (lenient) { push({ t: 'raw', s: c }, i); i++; continue; }
      return null;   // something the typeset editor doesn't know: the line stays in the text editor
    }
    // spaces only count between two things that are multiplied (6 bar, 0 to 10); elsewhere they go
    const t = [];
    out.forEach((k, n) => {
      if (k.t !== 'sp') { t.push(k); return; }
      const a = out[n - 1], b = out[n + 1];
      if (a && b && operandEnd(a) && operandStart(b)) t.push(k);
    });
    t.end = s.length;
    return t;
  }
  const operandEnd = k => k.t === 'num' || k.t === 'name' || k.t === 'str' || (k.t === 'op' && /^[)\]|'%‰!ᵀ]$|^''$/.test(k.s));
  const operandStart = k => k.t === 'num' || k.t === 'name' || k.t === 'str' || (k.t === 'op' && /^[(\[|]$/.test(k.s));

  function nameTex(n) {
    let base = n, sub = '';
    const u = n.indexOf('_');
    if (u > 0) { base = n.slice(0, u); sub = n.slice(u + 1); }
    // $bar: always the unit (Ctrl+Shift+U), shown upright
    let forced = false;
    if (/^\$[^$]+$/.test(base)) { forced = true; base = base.slice(1); }
    // F_ (the subscript not typed yet): an empty box where it goes, which fromLatex reads back as F_
    if (u > 0 && !sub && !forced && !/\$/.test(base)) { const lt = base.match(/^([A-Za-zͰ-Ͽ][A-Za-z0-9Ͱ-Ͽ]*)$/); if (lt) return [...lt[1]].map(ch => CMD_OF[ch] ? '\\' + CMD_OF[ch] + ' ' : ch).join('').replace(/ $/, '') + '_{\\placeholder{}}'; }
    if ((u > 0 && !sub) || /\$/.test(sub) || /\$/.test(base) || (u === 0) || /_$|___|^_/.test(sub)) return null;
    const letters = w => {
      let o = '';
      for (const ch of w) {
        if (CMD_OF[ch]) o += '\\' + CMD_OF[ch] + ' ';
        else if (ch === 'µ') o += '\\mu ';
        else if (ch === '°') o += '\\degree ';
        else if (ch === 'ℓ') o += '\\ell ';
        else o += ch;
      }
      return o.replace(/ $/, '');
    };
    // mdot, m_dot: a dot over the letter
    let b;
    const dm = base.match(/^([A-Za-zͰ-Ͽ])dot$/);
    if (dm) b = '\\dot{' + letters(dm[1]) + '}';
    else b = letters(base);
    // always the unit: in the unit colour and upright, so it can be told from a unit that is one only where it stands
    if (forced) return /_/.test(sub) ? null : '\\textcolor{' + CGTex.forcedColor + '}{\\mathrm{' + letters(base) + (sub ? '_{' + letters(sub) + '}' : '') + '}}';
    if (sub === 'dot' && !dm && /^[A-Za-zͰ-Ͽ]$/.test(base)) return '\\dot{' + letters(base) + '}';
    // Q_b_a: b is Q's subscript and a is b's (nested subscripts; typed as Q _ b _ a in the typeset editor)
    // F_a_b: F with the subscript a,b (as in physics); typed F _ a , b in the typeset editor
    // F_a__b: b is a's subscript (nested)
    const subTex = w => { const n = w.indexOf('__'); return n > 0 ? subTex(w.slice(0, n)) + '_{' + subTex(w.slice(n + 2)) + '}' : w.split('_').map(letters).join(','); };
    return sub ? b + '_{' + subTex(sub) + '}' : b;
  }

  // opts.isUnit(name) / opts.isVar(name) (names as shown): a unit name that isn't a variable here, or one right
  // after a number (2 A, 6 bar, 9.81 m/s^2), is drawn in the unit colour
  function unitKinds(toks, opts) {
    const kinds = toks.map(() => null);
    if (!opts || !opts.isUnit) return kinds;
    const prevIdx = i => { let j = i - 1; while (j >= 0 && toks[j].t === 'sp') j--; return j; };
    toks.forEach((k, i) => {
      if (k.t !== 'name') return;
      if (k.s[0] === '$') { kinds[i] = 'forced'; return; }
      const nx = toks[i + 1];
      if (nx && nx.t === 'op' && nx.s === '(') return;                       // a function
      let j = i + 1; while (toks[j] && toks[j].t === 'sp') j++;
      if (toks[j] && toks[j].t === 'op' && toks[j].s === ':=') return;       // the name being defined
      // a built-in constant (g, π, e, not defined on the sheet), not right after a number: in the constants' green
      const isC = !!(opts.isConst && opts.isConst(k.s));
      if (!opts.isUnit(k.s) && !isC) return;
      const pj = prevIdx(i), pt = toks[pj];
      // right after a number, or a unit chain started by one: 6 bar, 9.81 m/s^2, 2 kg m
      let after = !!pt && pt.t === 'num';
      if (!after && pt && ((pt.t === 'op' && /^[*/]$/.test(pt.s)) || toks[i - 1].t === 'sp')) {
        const qj = pt.t === 'op' ? prevIdx(pj) : pj;
        // (a name you defined, after * or /, is your variable, as the engine reads it: p*$A*A)
        after = qj >= 0 && (kinds[qj] === 'unit' || kinds[qj] === 'forced') && !(pt.t === 'op' && opts.isVar && opts.isVar(k.s));
      }
      if (isC && !after) { kinds[i] = 'const'; return; }
      if (!opts.isUnit(k.s)) return;
      if (!after && toks[i - 1] && toks[i - 1].t === 'op' && toks[i - 1].s === '^') return;
      kinds[i] = after || !(opts.isVar && opts.isVar(k.s)) ? 'unit' : null;
    });
    return kinds;
  }
  // calculus functions written as they look; each gets its arguments as LaTeX (an empty one as a placeholder box)
  const DX = v => '\\,\\mathrm{d}' + v;
  const CALC = {
    integral: a => a.length === 4 ? '\\int_{' + a[2] + '}^{' + a[3] + '}' + a[0] + DX(a[1]) : null,
    integrate: a => a.length === 2 ? '\\int ' + a[0] + DX(a[1]) : null,
    diff: a => (a.length === 2 || a.length === 3) ? '\\frac{\\mathrm{d}' + (a[2] ? '^{' + a[2] + '}' : '') + '}{\\mathrm{d}' + a[1] + (a[2] ? '^{' + a[2] + '}' : '') + '}\\left(' + a[0] + '\\right)' : null,
    Sum: a => a.length === 4 ? '\\sum_{' + a[1] + '=' + a[2] + '}^{' + a[3] + '}\\left(' + a[0] + '\\right)' : null,
    Prod: a => a.length === 4 ? '\\prod_{' + a[1] + '=' + a[2] + '}^{' + a[3] + '}\\left(' + a[0] + '\\right)' : null
  };
  // text in \text{…}: LaTeX's special characters escaped
  const textEsc = w => String(w).replace(/\\/g, '').replace(/[#$%&_{}]/g, c => '\\' + c).replace(/~/g, '\\textasciitilde ').replace(/\^/g, '\\textasciicircum ');
  /* opts.lenient: a line with an error is turned into LaTeX all the same (an unclosed bracket stays open, \right.; what is
     missing gets an empty box, \placeholder{}, which fromLatex reads as nothing; characters it doesn't know are \text),
     so the typeset editor can show every line. opts.errAt (a place in the text) marks the error there in opts.errColor. */
  // the usual matrix operators: cross(u, v) is u × v, dot(u, v) is u · v, det(M) and norm(v) are |M| |v|, inv(M) is M⁻¹
  // (read back as u ⨯ v, u*v, |M|, M^-1, which CalcGineer works out the same way)
  const wrapTex = t => {
    let d = 0;
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (c === '{') d++; else if (c === '}') d--;
      else if (t.startsWith('\\left', i)) { d++; i += 4; }
      else if (t.startsWith('\\right', i)) { d--; i += 5; }
      else if (d === 0 && i > 0 && (/[-+=,;/<>]/.test(c) || t.startsWith('\\cdot', i) || t.startsWith('\\times', i) || t.startsWith('\\:', i) || t.startsWith('\\coloneq', i))) return '\\left(' + t + '\\right)';
    }
    return t;
  };
  const MATS = {
    cross: a => a.length === 2 ? wrapTex(a[0]) + '\\times ' + wrapTex(a[1]) : null,
    dot: a => a.length === 2 ? wrapTex(a[0]) + '\\cdot ' + wrapTex(a[1]) : null,
    det: a => a.length === 1 ? '\\left|' + a[0] + '\\right|' : null,
    norm: a => a.length === 1 ? '\\left|' + a[0] + '\\right|' : null,
    inv: a => a.length === 1 ? '{' + (/^[A-Za-z0-9]$|^\\[a-zA-Z]+$|^\\left\(.*\\right\)$|^[A-Za-z]_\{[^{}]*\}$/.test(a[0]) ? a[0] : '\\left(' + a[0] + '\\right)') + '}^{-1}' : null
  };
  function toLatex(text, opts) {
    const lenient = !!(opts && opts.lenient);
    const toks = tokenize(String(text), lenient);
    if (!toks) return null;
    const kinds = unitKinds(toks, opts);
    let p = 0;
    const peek = () => toks[p], next = () => toks[p++];
    const isOp = (k, s) => k && k.t === 'op' && (s == null || k.s === s);
    let ok = true;
    const fail = () => { ok = false; return ''; };
    // the token at the error (or the next one after it); none: the error is at the end
    let errK = null, errEnd = false;
    if (opts && typeof opts.errAt === 'number' && opts.errAt >= 0) {
      const len = k => (k.s ? k.s.length : 1);
      errK = toks.find(k => opts.errAt >= k.at && opts.errAt < k.at + len(k)) || toks.find(k => k.at > opts.errAt) || null;
      if (!errK) errEnd = true;
    }
    const errC = (opts && opts.errColor) || '#c62828';
    const PH = '\\placeholder{}';
    const mk = (k, tex) => k && k === errK ? '\\textcolor{' + errC + '}{' + (tex || PH) + '}' : tex;
    // an operator that needs something after it (a lenient line ending in 3 +, F := …): an empty box there
    const WANTS = /^(?::=|==|<=|>=|!=|<|>|,|;|\+|-|\*|\/|\^)$/;

    // a list of expressions with separators (:=, ==, =, <, ',', ';' …) until a closing bracket or the end
    function seq(stop, wantFirst) {
      let o = '', want = lenient && !!wantFirst;
      const atStop = () => p >= toks.length || (peek().t === 'op' && stop.includes(peek().s));
      while (!atStop()) {
        const k = peek();
        if (k.t === 'op' && SEP[k.s] != null) {
          if (want && (k.s === ',' || k.s === ';')) o += PH;
          next(); o += mk(k, SEP[k.s]); want = lenient && WANTS.test(k.s); continue;
        }
        if (k.t === 'sp') { next(); o += '\\:'; continue; }
        const e = add();
        if (!ok) return '';
        if (e.tex === '' && !atStop()) {
          // a stray operator: let it through as it is
          const k2 = next(), s = k2.s;
          o += mk(k2, k2.t === 'raw' ? '\\text{' + textEsc(s) + '}' : s === '*' ? '\\cdot ' : s === '⨯' ? '\\times ' : s === '%' ? '\\%' : s);
          want = lenient && k2.t === 'op' && WANTS.test(s);
          continue;
        }
        o += e.tex; want = false;
      }
      if (want) o += PH;
      return o;
    }
    const SEP = { ':': ':', ':=': '\\coloneq ', '==': '\\boldsymbol{=}', '=': '=', '<=': '\\le ', '>=': '\\ge ', '!=': '\\ne ', '<': '<', '>': '>', ',': ',', ';': ';', '..': '..', '?=': '?=' };

    function add() {
      let o = '', after = false;
      while (true) {
        while (isOp(peek(), '+') || isOp(peek(), '-')) { const k = next(); o += mk(k, k.s); after = true; }
        const m = mul();
        if (!ok) return { tex: '' };
        if (m.tex === '') { if (lenient && after && o) o += PH; break; }
        o += m.tex; after = false;
        if (!(isOp(peek(), '+') || isOp(peek(), '-'))) break;
      }
      return { tex: o };
    }
    // factors joined by *, / or nothing (2(a+b)) or a space (6 bar); / makes a fraction unless spaces are part of the chain
    // is the whole of a LaTeX string one \frac{…}{…}?
    function wholeFrac(t) {
      if (!/^\\frac\{/.test(t)) return false;
      let i = 5;
      for (let g = 0; g < 2; g++) {
        if (t[i] !== '{') return false;
        let d = 0;
        for (; i < t.length; i++) { if (t[i] === '\\') { i++; continue; } if (t[i] === '{') d++; else if (t[i] === '}') { d--; if (!d) { i++; break; } } }
        if (d) return false;
      }
      return i === t.length;
    }
    function mul() {
      const fs = [], ops = [];
      const f0 = unary();
      if (!ok || f0 == null) return { tex: '' };
      fs.push(f0);
      while (p < toks.length) {
        const k = peek();
        if (isOp(k, '*') || isOp(k, '/') || isOp(k, '⨯')) {
          const save = p; next();
          let f = unary();
          if (f == null) {
            // lenient: nothing (a value) after * or /: an empty box, unless what follows is something stray of its own
            const n = peek();
            if (lenient && (!n || (n.t === 'op' && (SEP[n.s] != null || /^[)\]|]$/.test(n.s))))) f = { tex: PH, inner: PH };
            else { p = save; break; }
          }
          ops.push(k.s); fs.push(f); continue;
        }
        if (k.t === 'sp') {
          const save = p; next();
          const n = peek();
          if (n && operandStart(n)) { const f = unary(); if (f != null) { ops.push(' '); fs.push(f); continue; } }
          p = save; break;
        }
        if (operandStart(k) && !(k.t === 'op' && k.s === '|')) {
          const f = unary(); if (f == null) break;
          ops.push(''); fs.push(f); continue;
        }
        break;
      }
      const spaced = ops.includes(' ');
      let acc = fs[0].tex, accAtom = fs[0];
      for (let i = 0; i < ops.length; i++) {
        const op = ops[i], f = fs[i + 1];
        if (op === '/' && !spaced) { acc = '\\frac{' + (i === 0 ? accAtom.inner : acc) + '}{' + f.inner + '}'; continue; }
        acc += op === '*' ? '\\cdot ' : op === '⨯' ? '\\times ' : op === '/' ? '/' : op === ' ' ? '\\:' : '';
        acc += f.tex;
      }
      return { tex: acc };
    }
    function unary() {
      const k = peek();
      if (isOp(k, '-') || isOp(k, '+')) {
        next(); const u = unary(); if (u == null) return null;
        return { tex: k.s + u.tex, inner: k.s + u.tex };
      }
      return power();
    }
    function power() {
      const b = postfix();
      if (b == null) return null;
      if (isOp(peek(), '^')) {
        next();
        let e = unary();
        if (e == null) { if (!lenient) return fail(); e = { tex: PH, inner: PH }; }
        const base = b.group ? b.tex : b.tex;
        return { tex: '{' + base + '}^{' + e.inner + '}', inner: '{' + base + '}^{' + e.inner + '}' };
      }
      return b;
    }
    function postfix() {
      let a = primary();
      if (a == null) return null;
      while (p < toks.length) {
        const k = peek();
        if (isOp(k, "'") || isOp(k, "''")) { next(); a = { tex: a.tex + (k.s === "''" ? "''" : "'"), inner: null }; a.inner = a.tex; continue; }
        if (isOp(k, '!') && !isOp(toks[p + 1], '=')) { next(); a = { tex: a.tex + '!', inner: a.tex + '!' }; continue; }
        if (isOp(k, 'ᵀ')) { next(); a = { tex: '{' + a.tex + '}^{\\intercal}', inner: null }; a.inner = a.tex; continue; }
        if (isOp(k, '%') || isOp(k, '‰')) { next(); a = { tex: a.tex + (k.s === '%' ? '\\%' : '‰'), inner: null }; a.inner = a.tex; continue; }
        if (isOp(k, '[') && a.indexable) {
          next(); const inside = seq([']'], true);
          if (!isOp(peek(), ']')) { if (!lenient) return fail(); a = { tex: a.tex + '\\lbrack ' + inside, inner: null }; a.inner = a.tex; continue; }
          next();
          a = { tex: a.tex + '\\lbrack ' + inside + '\\rbrack ', inner: null }; a.inner = a.tex; continue;
        }
        break;
      }
      return a;
    }
    function primary() {
      const k = peek();
      if (!k) return null;
      if (k.t === 'num') { next(); const t = mk(k, k.s === '□' ? PH : k.s); return { tex: t, inner: t, atom: true }; }
      if (k.t === 'str') { next(); const t = mk(k, '\\text{' + (lenient ? textEsc(k.s) : k.s.replace(/[\\{}]/g, '')) + '}'); return { tex: t, inner: t }; }
      if (k.t === 'name') {
        next();
        // a function call: the name and its brackets
        if (isOp(peek(), '(') && CALC[k.s]) {
          // integral, integrate, diff, Sum, Prod: as they are written by hand (∫ₐᵇ f dx, d/dx, Σ, Π)
          const save = p;
          next();
          const parts = [];
          while (ok) { parts.push(seq([',', ')'])); if (isOp(peek(), ',')) { next(); continue; } break; }
          if (ok && isOp(peek(), ')') && !(lenient && !(parts[1] || '').trim())) {
            next();
            const tex = CALC[k.s](parts.map(a => a.trim() ? a : '\\placeholder{}'));
            if (tex) return { tex, inner: tex, group: true };
          }
          ok = true; p = save;
        }
        if (isOp(peek(), '(') && MATS[k.s]) {
          const save = p;
          next();
          const parts = [];
          while (ok) { parts.push(seq([',', ')'])); if (isOp(peek(), ',')) { next(); continue; } break; }
          if (ok && isOp(peek(), ')') && parts.every(a => a.trim())) {
            const tex = MATS[k.s](parts);
            if (tex) { next(); return { tex, inner: tex, group: true }; }
          }
          ok = true; p = save;
        }
        if (isOp(peek(), '(')) {
          next(); const args = seq([')'], true);
          // lenient: a call without its ) stays open
          const shut = isOp(peek(), ')');
          if (!shut && !lenient) return fail();
          if (shut) next();
          const R = shut ? '\\right)' : '\\right.';
          const n = k.s;
          let tex;
          if (n === 'sqrt') tex = '\\sqrt{' + (lenient && !args ? PH : args) + '}';
          else if (FN_CMD[n]) tex = '\\' + n + '\\left(' + args + R;
          else {
            let nt = /^[A-Za-zͰ-Ͽ](_\w+)?$/.test(n) || /'$/.test(n) ? nameTex(n) : (/^[A-Za-z][A-Za-z0-9]*$/.test(n) ? '\\operatorname{' + n + '}' : nameTex(n));
            if (nt == null) { if (!lenient) return fail(); nt = '\\text{' + textEsc(n) + '}'; }
            tex = nt + '\\left(' + args + R;
          }
          tex = mk(k, tex);
          return { tex, inner: tex, indexable: true };
        }
        let nt = nameTex(k.s);
        if (nt == null) {
          if (!lenient) return fail();
          // a name that ends in _ (a subscript still to type): an empty subscript box; anything else as it is written
          const m = /^([^_$]+)_$/.exec(k.s);
          const b = m ? nameTex(m[1]) : null;
          nt = b != null ? b + '_{' + PH + '}' : '\\text{' + textEsc(k.s) + '}';
        }
        nt = mk(k, nt);
        if (kinds[p - 1] === 'unit') nt = '\\textcolor{' + CGTex.unitColor + '}{' + nt + '}';
        else if (kinds[p - 1] === 'const') nt = '\\textcolor{' + CGTex.constColor + '}{' + nt + '}';
        return { tex: nt, inner: nt, atom: true, indexable: true };
      }
      if (isOp(k, '(')) {
        const p0 = p;
        next(); const inside = seq([')'], true);
        if (!isOp(peek(), ')')) { if (!lenient) return fail(); return { tex: '\\left(' + inside + '\\right.', inner: '\\left(' + inside + '\\right.', group: true }; }
        next();
        // a fraction alone in brackets: (a/b) only keeps it together (no brackets shown); ((a/b)) is a bracket typed
        // round it (shown once)
        const nx = peek();
        if (wholeFrac(inside) && !(nx && nx.t === 'op' && /^(\^|!|'|''|%|‰|ᵀ|\[)$/.test(nx.s))) {
          let q = p0 + 1, d = 0, m = -1;
          if (isOp(toks[q], '(')) for (; q < p; q++) { if (isOp(toks[q], '(')) d++; else if (isOp(toks[q], ')')) { d--; if (!d) { m = q; break; } } }
          if (m === p - 2) return { tex: '\\left(' + inside + '\\right)', inner: '\\left(' + inside + '\\right)', group: true, indexable: true };
          return { tex: inside, inner: inside, group: true };
        }
        return { tex: '\\left(' + inside + '\\right)', inner: inside, group: true, indexable: true };
      }
      if (isOp(k, '[')) {
        // a vector or matrix: [1, 2; 3, 4]
        next();
        const rows = [[]];
        let cell = '';
        while (p < toks.length && !isOp(peek(), ']')) {
          const t = peek();
          if (isOp(t, ',')) { next(); rows[rows.length - 1].push(cell); cell = ''; continue; }
          if (isOp(t, ';')) { next(); rows[rows.length - 1].push(cell); cell = ''; rows.push([]); continue; }
          const c = seq([',', ';', ']']);
          if (!ok) return null;
          cell += c;
        }
        if (!isOp(peek(), ']')) {
          if (!lenient) return fail();
          // a vector without its ]: the bracket and what is typed after it, as written
          rows[rows.length - 1].push(cell);
          const t = '\\lbrack ' + rows.map(r => r.join(',')).join(';');
          return { tex: t, inner: t };
        }
        next();
        rows[rows.length - 1].push(cell);
        const tex = '\\begin{bmatrix}' + rows.map(r => r.map(c => c.trim() === '' ? '\\placeholder{}' : c).join('&')).join('\\\\') + '\\end{bmatrix}';
        return { tex, inner: tex, indexable: true };
      }
      if (isOp(k, '|')) {
        next(); const inside = seq(['|'], true);
        if (!isOp(peek(), '|')) { if (!lenient) return fail(); return { tex: '\\left|' + inside + '\\right.', inner: '\\left|' + inside + '\\right.' }; }
        next();
        return { tex: '\\left|' + inside + '\\right|', inner: '\\left|' + inside + '\\right|' };
      }
      return null;
    }
    let tex = seq([]);
    if (!ok || p < toks.length) return null;
    // the error at the end: the last empty box is where it is (2^□), else a box is added there
    if (errEnd) { const i = tex.lastIndexOf(PH), c = '\\textcolor{' + errC + '}{' + PH + '}'; tex = i >= 0 ? tex.slice(0, i) + c + tex.slice(i + PH.length) : tex + c; }
    return rangeWordsTex(tex);
  }
  // A range in words (0 to 10 step 0.5, 0 to 10 in 21) is typed with its words as single, fixed pieces: to, step,
  // and with … values for in. Removing one removes the range (the typeset editor does that).
  // (MathLive macros: single atoms the cursor can't go into; the app defines them on every MathLive field and turns
  // them back into \\operatorname{…} for KaTeX)
  const RW = { to: '\\cgto ', step: '\\cgstep ', with: '\\cgwith ', values: '\\cgvalues ' };
  function rangeWordsTex(tex) {
    if (!/\\:to\\:/.test(tex)) return tex;
    // in, step after the end of a range are its words, not the units inch and the like (coloured as units by then)
    tex = tex.replace(/\\:\\textcolor\{[^{}]*\}\{(step|in)\}\\:/g, '\\:$1\\:');
    // the count after in: up to the next space, a closing bracket or the end
    tex = tex.replace(/\\:in\\:((?:\\placeholder\{\}|\{[^{}]*\}|[^\\{}\s=,;<>]|\\[A-Za-z]+(?:\{[^{}]*\})?)+?)(?=\\:|\\right|[=,;<>]|$)/g, (m, n) => RW.with + n + RW.values);
    return tex.replace(/\\:to\\:/g, RW.to).replace(/\\:step\\:/g, RW.step);
  }

  /* ---------------- LaTeX → text ---------------- */
  function lexTex(s) {
    const out = [];
    for (let i = 0; i < s.length;) {
      const c = s[i];
      if (c === '\\') {
        const m = s.slice(i).match(/^\\([A-Za-z]+)\s*/);
        if (m) { out.push({ t: 'cmd', s: m[1] }); i += m[0].length; continue; }
        out.push({ t: 'cmd', s: s[i + 1] || '' }); i += 2; continue;
      }
      if (c === '{' || c === '}') { out.push({ t: c }); i++; continue; }
      if (/\s/.test(c)) { i++; continue; }   // spaces in LaTeX don't count; \: and \, are the typed spaces
      out.push({ t: 'ch', s: c }); i++;
    }
    return out;
  }

  function fromLatex(latex) {
    const L = lexTex(String(latex || ''));
    let p = 0, ok = true, asWritten = false;
    const fail = () => { ok = false; };
    // read one argument: {…} or a single token
    function arg() {
      const k = L[p];
      if (!k) { fail(); return []; }
      if (k.t === '{') { p++; const r = list('}'); if (L[p] && L[p].t === '}') p++; else fail(); return r; }
      return list(null, true);
    }
    function rawArg() {   // the text of {…} as it is (for \text, \operatorname)
      let o = '';
      if (!L[p] || L[p].t !== '{') { const k = L[p++]; return k ? (k.s || '') : ''; }
      p++;
      let d = 1;
      while (p < L.length) {
        const k = L[p++];
        if (k.t === '{') { d++; continue; }
        if (k.t === '}') { if (--d === 0) break; continue; }
        if (k.t === 'cmd') { o += k.s === ' ' ? ' ' : /^[#$%&_{}]$/.test(k.s) ? k.s : k.s === 'textasciitilde' ? '~' : k.s === 'textasciicircum' ? '^' : (GREEK[k.s] || ''); continue; }
        o += k.s;
      }
      return o;
    }
    const T = (t, s, x) => Object.assign({ t, s }, x || {});
    // the d of dx in an integral: \mathrm{d}, \differentialD, \operatorname{d} or a plain d after a thin space
    function isD(i) {
      const k = L[i];
      if (!k) return false;
      if (k.t === 'cmd' && (k.s === 'differentialD' || k.s === 'dd')) return true;
      if (k.t === 'cmd' && (k.s === 'mathrm' || k.s === 'operatorname' || k.s === 'text')) {
        const a = L[i + 1], b = L[i + 2], c = L[i + 3];
        return !!(a && a.t === '{' && b && b.t === 'ch' && b.s === 'd' && c && c.t === '}') || !!(a && a.t === 'ch' && a.s === 'd');
      }
      return false;
    }
    function skipD() { const k = L[p++]; if (k.t === 'cmd' && (k.s === 'mathrm' || k.s === 'operatorname' || k.s === 'text')) rawArg(); }
    // the operand right after an operator (d/dx, Σ): a \left( … \right) group, or the one item there
    function groupAfter() {
      const r = [];
      if (!(L[p] && L[p].t === 'cmd' && L[p].s === 'left')) { if (p < L.length) item(r); return join(r).trim(); }
      p++; if (L[p] && L[p].t === 'ch') p++;
      let d = 0;
      while (p < L.length && ok) {
        const k = L[p];
        if (k.t === 'cmd' && k.s === 'left') d++;
        if (k.t === 'cmd' && k.s === 'right') { if (d === 0) { p++; if (L[p] && L[p].t === 'ch') p++; break; } d--; }
        item(r);
      }
      return join(r).trim();
    }
    // the tokens of a group, until `end` ('}' or a \right / \end), or only one item when `one`
    function list(end, one) {
      const o = [];
      while (p < L.length && ok) {
        const k = L[p];
        if (end && k.t === end) break;
        if (k.t === '}') break;
        if (k.t === 'cmd' && k.s === 'end') break;
        if (k.t === 'ch' && (k.s === '&')) break;
        if (k.t === 'cmd' && k.s === '\\') break;
        item(o);
        if (one) break;
      }
      return o;
    }
    function item(o) {
      const k = L[p++];
      if (k.t === '{') { const r = list('}'); if (L[p] && L[p].t === '}') p++; o.push(...r); return; }
      if (k.t === 'ch') {
        const c = k.s;
        if (/[0-9.]/.test(c)) { o.push(T('num', c)); return; }
        if (ID0.test(c)) { o.push(T('id', c)); return; }
        if (c === '^') { sup(o); return; }
        if (c === '_') { sub(o); return; }
        if (c === "'") { o.push(T('op', "'")); return; }
        if (c === '−') { o.push(T('op', '-')); return; }
        if (c === '×' || c === '·' || c === '⋅') { o.push(T('op', '*')); return; }
        if (c === '~') { o.push(T('sp', ' ')); return; }
        if (c === '(' || c === '[') { o.push(T('open', c)); return; }
        if (c === ')' || c === ']') { o.push(T('close', c)); return; }
        if (c === '"') { o.push(T('op', '"')); return; }
        if ('+-*/=<>!,;:?|%‰'.includes(c)) { o.push(T('op', c)); return; }
        fail(); return;
      }
      if (k.t === 'cmd') {
        const s = k.s;
        if (GREEK[s]) { o.push(T('id', GREEK[s])); return; }
        if (s === 'ell') { o.push(T('id', 'ℓ')); return; }
        if (s === 'degree' || s === 'circ') { o.push(T('id', '°')); return; }
        if (s === 'infty') { o.push(T('id', 'Infinity')); return; }
        if (s === 'exponentialE') { o.push(T('id', 'e')); return; }
        if (s === 'imaginaryI') { o.push(T('id', 'i')); return; }
        if (s === ',' || s === ':' || s === ';' || s === ' ' || s === 'quad' || s === 'qquad' || s === 'enspace' || s === 'thinspace' || s === 'medspace') { o.push(T('sp', ' ')); return; }
        if (s === '!' || s === 'left' || s === 'right' || s === 'displaystyle' || s === 'textstyle' || s === 'mathstrut') {
          if ((s === 'left' || s === 'right') && L[p] && L[p].t === 'ch' && L[p].s === '.') p++;
          return;
        }
        if (s === '{' || s === '}') { fail(); return; }
        if (s === '%') { o.push(T('op', '%')); return; }
        if (s === 'cdot' || s === 'ast') { o.push(T('op', '*')); return; }
        if (s === 'times') { o.push(T('op', '⨯')); return; }   // the cross product, u × v
        if (s === 'div') { o.push(T('op', '/')); return; }
        if (s === 'coloneq' || s === 'coloneqq' || s === 'colonequals' || s === 'Coloneq') { o.push(T('op', ':=')); return; }
        if (s === 'le' || s === 'leq' || s === 'leqslant') { o.push(T('op', '<=')); return; }
        if (s === 'ge' || s === 'geq' || s === 'geqslant') { o.push(T('op', '>=')); return; }
        if (s === 'ne' || s === 'neq') { o.push(T('op', '!=')); return; }
        if (s === 'lt') { o.push(T('op', '<')); return; }
        if (s === 'gt') { o.push(T('op', '>')); return; }
        if (s === 'vert' || s === 'mid' || s === 'lvert' || s === 'rvert' || s === '|') { o.push(T('op', '|')); return; }
        if (s === 'lbrack') { o.push(T('open', '[')); return; }
        if (s === 'rbrack') { o.push(T('close', ']')); return; }
        if (s === 'lparen') { o.push(T('open', '(')); return; }
        if (s === 'rparen') { o.push(T('close', ')')); return; }
        if (s === 'cdots' || s === 'ldots' || s === 'dots') { o.push(T('op', '..')); return; }
        if (s === 'prime') { o.push(T('op', "'")); return; }
        if (s === 'intercal' || s === 'top' || s === 'mathsf' && L[p] && L[p].t === '{' && L[p + 1] && L[p + 1].s === 'T' && L[p + 2] && L[p + 2].t === '}') { if (s === 'mathsf') p += 3; o.push(T('op', 'T__')); return; }
        // an empty box stays in the text as □, so it comes back as a box (and the line says to fill it in)
        if (s === 'placeholder') { if (L[p] && L[p].t === 'ch' && L[p].s === '[') { while (p < L.length && !(L[p].t === 'ch' && L[p].s === ']')) p++; p++; } rawArg(); o.push(T('id', '□')); return; }
        if (s === 'bm' || s === 'boldsymbol' || s === 'mathbf') {
          const a = arg();
          if (a.length && a[0].t === 'op' && a[0].s === '=') { o.push(T('op', '=='), ...a.slice(1)); return; }
          o.push(...a); return;
        }
        // \mathrm{bar}: a name that is always the unit ($bar), when it is a unit
        if (s === 'textcolor' || s === 'color') {
          const c = rawArg().trim().toLowerCase();
          if (s === 'color') return;
          const a = arg();
          if (c === String(CGTex.forcedColor).toLowerCase()) {
            // the forced-unit colour: the name in it is always the unit
            a.forEach(t => { if (t.t === 'id' && t.s[0] !== '$') t.s = '$' + t.s; });
            // letters run together into one name: only its first part takes the $
            for (let i = 1; i < a.length; i++) if (a[i].t === 'id' && a[i - 1].t === 'id' && !a[i - 1].closed) a[i].s = a[i].s.slice(1);
          }
          o.push(...a); return;
        }
        if (s === 'mathrm' || s === 'underline' || s === 'mathit' || s === 'mathsf' || s === 'mathtt' || s === 'mathnormal' || s === 'textit' || s === 'textrm' || s === 'textbf' || s === 'mathbb' || s === 'mathcal') { o.push(...arg()); return; }
        if (s === 'text' || s === 'textnormal' || s === 'mbox') {
          const r = rawArg().replace(/''/g, '"');
          if (/^".*"$/.test(r)) { o.push(T('str', r)); return; }
          // anything else (a character CalcGineer doesn't know, from a line with an error) is kept as it is
          for (const ch of r) { if (/\s/.test(ch)) o.push(T('sp', ' ')); else if (/\d|\./.test(ch)) o.push(T('num', ch)); else if (ID0.test(ch)) o.push(T('id', ch)); else o.push(T('op', ch)); }
          return;
        }
        if (s === 'cgto' || s === 'cgstep' || s === 'cgwith') { o.push(T('sp', ' '), T('id', s === 'cgwith' ? 'in' : s.slice(2)), T('sp', ' ')); return; }
        if (s === 'cgvalues') { o.push(T('sp', ' ')); return; }
        if (s === 'cgaw') { asWritten = true; return; }   // {'…} in a text: shown as written (a ' before the rest)
        if (s === 'operatorname') {
          const r = rawArg().replace(/\s+/g, '');
          // the words of a range: 0 to 10 step 0.5, 0 to 10 in 21 (with … values)
          if (r === 'to' || r === 'step' || r === 'with') { o.push(T('sp', ' '), T('id', r === 'with' ? 'in' : r), T('sp', ' ')); return; }
          if (r === 'values') { o.push(T('sp', ' ')); return; }
          if (!/^[A-Za-zÀ-ÖØ-öø-ɏ][\w$À-ÖØ-öø-ɏ]*$/.test(r)) { fail(); return; } o.push(T('id', r, { fn: true })); return;
        }
        if (FN_CMD[s]) { o.push(T('id', s, { fn: true })); return; }
        if (FN_BACK[s]) { o.push(T('id', FN_BACK[s], { fn: true })); return; }
        if (s === 'dot') { const a = arg(); const t = join(a); if (!/^[A-Za-zͰ-Ͽ]$/.test(t)) { fail(); return; } o.push(T('id', t + 'dot')); return; }
        // ∫ₐᵇ f dx (integral), ∫ f dx (integrate): the integrand runs until the d of dx
        if (s === 'int' || s === 'intop' || s === 'smallint') {
          let lo = null, hi = null;
          for (let i = 0; i < 3; i++) {
            if (L[p] && L[p].t === 'cmd' && (L[p].s === 'limits' || L[p].s === 'nolimits')) { p++; continue; }
            if (L[p] && L[p].t === 'ch' && L[p].s === '_' && lo == null) { p++; lo = join(arg()); continue; }
            if (L[p] && L[p].t === 'ch' && L[p].s === '^' && hi == null) { p++; hi = join(arg()); continue; }
          }
          const r = [];
          while (p < L.length && ok && !isD(p)) { const k2 = L[p]; if (k2.t === '}' || (k2.t === 'cmd' && k2.s === 'end')) break; item(r); }
          if (!isD(p)) { fail(); return; }
          skipD();
          const v = join(arg()).trim();
          if (!/^([A-Za-zÀ-ÖØ-öø-ɏͰ-Ͽ][\wÀ-ÖØ-öø-ɏͰ-Ͽ]*|□)$/.test(v)) { fail(); return; }
          const f = join(r).trim(), e = x => (x == null ? '' : x.trim());
          o.push(T('raw', (lo == null && hi == null) ? 'integrate(' + f + ', ' + v + ')' : 'integral(' + f + ', ' + v + ', ' + e(lo) + ', ' + e(hi) + ')', { operand: true }));
          return;
        }
        // Σ and Π: Sum(f, i, a, b), Prod(f, i, a, b)
        if (s === 'sum' || s === 'prod') {
          let lo = '', hi = '';
          for (let i = 0; i < 3; i++) {
            if (L[p] && L[p].t === 'cmd' && (L[p].s === 'limits' || L[p].s === 'nolimits')) { p++; continue; }
            if (L[p] && L[p].t === 'ch' && L[p].s === '_') { p++; lo = join(arg()); continue; }
            if (L[p] && L[p].t === 'ch' && L[p].s === '^') { p++; hi = join(arg()); continue; }
          }
          const m = /^\s*([A-Za-zÀ-ÖØ-öø-ɏͰ-Ͽ][\wÀ-ÖØ-öø-ɏͰ-Ͽ]*)\s*=\s*(.*)$/.exec(lo);
          if (!m) { fail(); return; }
          const f = groupAfter();
          if (!ok) return;
          o.push(T('raw', (s === 'sum' ? 'Sum(' : 'Prod(') + f + ', ' + m[1] + ', ' + m[2].trim() + ', ' + hi.trim() + ')', { operand: true }));
          return;
        }
        if (s === 'frac' || s === 'dfrac' || s === 'tfrac' || s === 'cfrac') {
          const a = arg(), b = arg();
          const num = join(a), den = join(b);
          if (!ok) return;
          // d/dx of what follows: diff(f, x), the n-th: d^n/dx^n → diff(f, x, n)
          const nd = /^d(?:\^\(?(\d+)\)?)?$/.exec(num.replace(/\s+/g, '')), dd = /^d([A-Za-zÀ-ÖØ-öø-ɏͰ-Ͽ][\wÀ-ÖØ-öø-ɏͰ-Ͽ]*?)(?:\^\(?(\d+)\)?)?$/.exec(den.replace(/\s+/g, ''));
          if (nd && dd && (nd[1] || '') === (dd[2] || '')) {
            const f = groupAfter();
            if (!ok) return;
            o.push(T('raw', 'diff(' + f + ', ' + dd[1] + (nd[1] ? ', ' + nd[1] : '') + ')', { operand: true }));
            return;
          }
          o.push(T('frac', null, { num, den, numTop: topOps(a), denTop: topOps(b) }));
          return;
        }
        if (s === 'sqrt') {
          let n = null;
          if (L[p] && L[p].t === 'ch' && L[p].s === '[') { p++; const r = []; while (p < L.length && !(L[p].t === 'ch' && L[p].s === ']')) item(r); p++; n = join(r); if (/^[\s□]*$/.test(n || '')) n = null; }
          const a = join(arg());
          o.push(T('id', n ? 'nthRoot' : 'sqrt', { fn: true }), T('open', '('), T('raw', a + (n ? ', ' + n : '')), T('close', ')'));
          return;
        }
        if (s === 'begin') {
          const env = rawArg();
          if (!/^[bpvBV]?matrix\*?$|^array$/.test(env)) { fail(); return; }
          if (env === 'array') rawArg();
          const rows = [[]];
          while (p < L.length && ok) {
            const cell = list(null);
            rows[rows.length - 1].push(join(cell));
            const k2 = L[p];
            if (!k2) { fail(); break; }
            if (k2.t === 'ch' && k2.s === '&') { p++; continue; }
            if (k2.t === 'cmd' && k2.s === '\\') { p++; rows.push([]); continue; }
            if (k2.t === 'cmd' && k2.s === 'end') { p++; rawArg(); break; }
            fail(); break;
          }
          // a row break at the very end adds no row
          const rs = rows.length > 1 && rows[rows.length - 1].length === 1 && !rows[rows.length - 1][0].trim() ? rows.slice(0, -1) : rows;
          o.push(T('raw', '[' + rs.map(r => r.join(', ')).join('; ') + ']', { operand: true }));
          return;
        }
        fail(); return;
      }
      fail();
    }
    function sup(o) {
      const a = arg();
      if (!ok) return;
      if (a.length && a.every(t => t.t === 'op' && t.s === "'")) { a.forEach(() => o.push(T('op', "'"))); return; }
      if (a.length === 1 && a[0].t === 'id' && a[0].s === '°') { o.push(T('id', '°')); return; }
      if (a.length === 1 && a[0].t === 'op' && a[0].s === 'T__') { o.push(T('op', 'ᵀ')); return; }
      const e = join(a);
      const last = o[o.length - 1];
      if (last && last.t === 'frac') last.wrap = true;
      if (!e.trim()) { o.push(T('pow', '')); return; }
      o.push(T('pow', /^-?[\w.Ͱ-Ͽ]+$/.test(e) && !/^-?\d+\.?\d*[A-Za-z]/.test(e) ? e : '(' + e + ')'));
    }
    // a,b in a subscript is F_a_b; a subscript in a subscript, F_{a_{b}}, is F_a__b
    let subDepth = 0;
    function sub(o) {
      subDepth++;
      const a = arg();
      subDepth--;
      if (!ok) return;
      const e = join(a).replace(/[\s□]+/g, '').replace(/,/g, '_');
      const last = o[o.length - 1];
      // an empty subscript box (a_ still being typed): the name ends in _
      if (last && last.t === 'id' && e === '' && subDepth === 0) { last.s += '_'; last.closed = true; return; }
      if (!last || last.t !== 'id' || !/^[\wÀ-ÖØ-öø-ɏͰ-ϿµΩ°]+$/.test(e)) { fail(); return; }
      last.s += (subDepth > 0 ? '__' : '_') + e; last.closed = true;
    }
    // a fraction's part needs brackets when it has + or − at its top level (the numerator), or any operation at all
    // except a power (the denominator: a/b^2 is a/(b^2), a/(b*c) needs them)
    function needParens(str, isNum) {
      let d = 0;
      for (let i = 0; i < str.length; i++) {
        const c = str[i];
        if (c === '(' || c === '[') d++;
        else if (c === ')' || c === ']') d--;
        else if (d === 0 && i > 0) {
          if (c === '+' || c === '-') { if (!/[eE]/.test(str[i - 1]) || !/\d/.test(str[i - 2] || '')) return true; }
          else if (!isNum && (c === '*' || c === '/' || c === ' ' || c === ',' || c === ';' || c === '=' || c === '<' || c === '>')) return true;
          else if (isNum && (c === ',' || c === ';' || c === '=' || c === '<' || c === '>')) return true;
        }
      }
      return false;
    }
    // is the whole of str one bracket pair, (…)?
    function wholeBracket(str) {
      str = str.trim();
      if (str[0] !== '(' || str[str.length - 1] !== ')') return false;
      let d = 0;
      for (let i = 0; i < str.length; i++) {
        if (str[i] === '(' || str[i] === '[') d++;
        else if (str[i] === ')' || str[i] === ']') { d--; if (d === 0 && i < str.length - 1) return false; }
      }
      return d === 0;
    }
    // does a group have + or − (or spaces, separators) at its top level? (then a fraction needs brackets round it)
    function topOps(a) {
      let d = 0, pm = false, any = false;
      a.forEach((t, i) => {
        if (t.t === 'open') d++;
        else if (t.t === 'close') d--;
        else if (d === 0 && t.t === 'op' && (t.s === '+' || t.s === '-') && i > 0) pm = true;
        else if (d === 0 && (t.t === 'op' && t.s !== "'" && t.s !== '!' && t.s !== '%') || (d === 0 && t.t === 'sp') || (d === 0 && t.t === 'frac')) any = true;
        if (d === 0 && t.t === 'op' && (t.s === '+' || t.s === '-') && i === 0) any = true;
      });
      // several separate operands next to each other (a b, 2 x) count as an operation too
      const operands = a.filter(t => t.t !== 'pow').length;
      return { pm, any: any || pm || (operands > 1 && !a.every(t => t.t === 'id' || t.t === 'num')) };
    }
    const isOperandEnd = t => t && (t.t === 'num' || t.t === 'id' || t.t === 'close' || t.t === 'frac' || t.t === 'pow' || t.t === 'str' || (t.t === 'raw' && t.operand) || (t.t === 'op' && (t.s === "'" || t.s === '!' || t.s === '%' || t.s === 'ᵀ')));
    // the tokens as text: letters run together into names, a number then a name gets a space (6 bar)
    function join(ts) {
      let o = '';
      for (let i = 0; i < ts.length; i++) {
        const t = ts[i], prev = ts[i - 1];
        if (t.t === 'id') {
          if (prev && prev.t === 'num' && /^[eE]$/.test(t.s) && ts[i + 1] && (ts[i + 1].t === 'num' || (ts[i + 1].t === 'op' && /^[-+]$/.test(ts[i + 1].s) && ts[i + 2] && ts[i + 2].t === 'num'))) { o += t.s; continue; }
          if (prev && prev.t === 'num') o += ' ';
          else if (prev && prev.t === 'id' && (prev.closed || prev.fn || t.fn)) o += ' ';
          else if (prev && (prev.t === 'close' || prev.t === 'frac' || prev.t === 'pow')) o += ' ';
          o += t.s; continue;
        }
        if (t.t === 'num') {
          if (prev && prev.t === 'id' && prev.closed) o += ' ';
          else if (prev && (prev.t === 'close' || prev.t === 'frac')) o += ' ';
          o += t.s; continue;
        }
        if (t.t === 'sp') { if (!/ $/.test(o) && o !== '') o += ' '; continue; }
        if (t.t === 'pow') { o += '^' + t.s; continue; }
        if (t.t === 'frac') {
          // a part that is in brackets of its own (typed, and shown, inside the fraction) keeps them: one more pair,
          // as the outer pair of a fraction's part only groups it
          const num = !t.num.trim() ? '()' : needParens(t.num, true) || wholeBracket(t.num) ? '(' + t.num + ')' : t.num;
          const den = !t.den.trim() ? '()' : needParens(t.den, false) || wholeBracket(t.den) ? '(' + t.den + ')' : t.den;
          let f = num + '/' + den;
          // after a / or before a ^ the whole fraction needs brackets; right after a number or name it's multiplied
          const pp = ts[i - 1];
          let pre = '';
          if (pp && isOperandEnd(pp)) pre = /\s$/.test(o) ? '' : '*';
          // multiplied by what comes before it (100·L/min, 2 x/y): bracketed, so it is read as it is shown, 100·(L/min)
          let pq = i - 1; while (pq >= 0 && ts[pq].t === 'sp') pq--;
          const pt = pq >= 0 ? ts[pq] : null;
          const times = pt && (isOperandEnd(pt) || (pt.t === 'op' && /^[*\/]$/.test(pt.s)));
          if (t.wrap || times || (pre === '*' && needParens(t.num, true))) f = '(' + f + ')';
          // the fraction alone in brackets typed round it, (a/b): doubled, ((a/b)), so the sheet shows those brackets
          // (a single pair round a fraction only keeps it together, and isn't shown)
          else if (ts[i - 1] && ts[i - 1].t === 'open' && ts[i - 1].s === '(' && ts[i + 1] && ts[i + 1].t === 'close' && ts[i + 1].s === ')' && !(ts[i - 2] && ts[i - 2].t === 'id' && ts[i - 2].fn) && !(ts[i + 2] && (ts[i + 2].t === 'pow' || (ts[i + 2].t === 'op' && /^(!|'|%|‰|ᵀ)$/.test(ts[i + 2].s))))) f = '(' + f + ')';
          o += pre + f; continue;
        }
        if (t.t === 'open') { if (prev && prev.t === 'num') o += '*'; o += t.s; continue; }
        if (t.t === 'raw') { if (prev && prev.t === 'num' && t.operand) o += '*'; o += t.s; continue; }
        if (t.t === 'str') { o += t.s; continue; }
        if (t.t === 'op') {
          const nx = ts[i + 1];
          if (t.s === ':' && nx && nx.t === 'op' && nx.s === '=') { o = o.replace(/\s+$/, '') + ' := '; i++; continue; }
          if (t.s === '=' && nx && nx.t === 'op' && nx.s === '=') { o = o.replace(/\s+$/, '') + ' == '; i++; continue; }
          if (t.s === ':=' || t.s === '==' || t.s === '<=' || t.s === '>=' || t.s === '!=') { o = o.replace(/\s+$/, '') + ' ' + t.s + ' '; continue; }
          if (t.s === '=' || t.s === '<' || t.s === '>' || t.s === '⨯') { o = o.replace(/\s+$/, '') + ' ' + t.s + ' '; continue; }
          if (t.s === ',' ) { o = o.replace(/\s+$/, '') + ', '; continue; }
          if (t.s === ';') { o = o.replace(/\s+$/, '') + '; '; continue; }
          o += t.s; continue;
        }
        o += t.s || '';
      }
      return o;
    }
    const top = list(null);
    if (!ok || p < L.length) return null;
    return (asWritten ? "'" : '') + join(top).replace(/\s*\?\s*=/g, ' ?=').replace(/_□/g, '_').replace(/\s+/g, ' ').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').trim();
  }

  // one character as LaTeX (α → \alpha)
  const charTex = ch => CMD_OF[ch] ? '\\' + CMD_OF[ch] + ' ' : ch === 'µ' ? '\\mu ' : ch;
  // which names (as shown) are drawn as units, in order, for the editor's live colouring
  function nameKinds(text, opts) {
    const toks = tokenize(String(text));
    if (!toks) return null;
    const kinds = unitKinds(toks, opts);
    return toks.map((k, i) => k.t === 'name' ? { name: k.s, kind: kinds[i], fn: !!(toks[i + 1] && toks[i + 1].t === 'op' && toks[i + 1].s === '(') } : null).filter(Boolean);
  }
  // the range words as MathLive macros (one atom each, not editable inside), and back to KaTeX's \operatorname
  const macros = { cgto: { def: '\\;\\,\\mathrm{to}\\;\\,', args: 0, captureSelection: true, expand: false }, cgstep: { def: '\\;\\,\\mathrm{step}\\,\\textcolor{#8a8f86}{\\scriptscriptstyle\\blacktriangledown}\\;\\,', args: 0, captureSelection: true, expand: false },
    cgaw: { def: '\\text{\'}\\,', args: 0, captureSelection: true, expand: false },
    cgwith: { def: '\\;\\,\\mathrm{with}\\,\\textcolor{#8a8f86}{\\scriptscriptstyle\\blacktriangledown}\\;\\,', args: 0, captureSelection: true, expand: false }, cgvalues: { def: '\\;\\,\\mathrm{values}', args: 0, captureSelection: true, expand: false },
    // :=, with its spacing in it (spacing added to it afterwards, outside MathLive, put the selection's box one place off)
    coloneq: { def: '\\;\\char"2254\\;', args: 0, captureSelection: true, expand: false } };
  const katexWords = t => String(t).replace(/\\cg(to|step|with|values)(?![A-Za-z])\s*/g, (m, w) => '\\;\\,\\operatorname{' + w + '}' + (w === 'values' ? '' : '\\;\\,'));
  window.CGTex = { toLatex, fromLatex, charTex, nameKinds, isUnit: null, unitColor: '#9a5b00', constColor: '#0b5a2e', forcedColor: '#9a5b01', macros, katexWords };
})();
