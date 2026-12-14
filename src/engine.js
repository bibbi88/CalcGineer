
// The page exactly as loaded, before the app changes anything; exam files are built from it
(function () { try { window.__CG_TOP = '<!doctype html>\n' + document.documentElement.outerHTML.replace(/^(<html[^>]*?) data-theme="[^"]*"/, '$1'); } catch (e) {} })();
function createEngine(math) {
  // As in worksheet tools: 1 rev = 2π rad = 360°, rpm = rev/min, and radians count as dimensionless when converting
  try { math.createUnit('rev', { definition: '1 cycle', aliases: ['revs', 'revolution', 'revolutions'] }); } catch (e) {}
  try { math.createUnit('rpm', { definition: '1 rev/min' }); } catch (e) {}
  // the usual name for the gram, since g is standard gravity
  try { math.createUnit('gm', { definition: '1 g' }); } catch (e) {}
  // Ω as the unit of resistance (typed as the capital Greek letter); kΩ, MΩ, mΩ … too
  try { math.createUnit('Omega', { definition: '1 ohm', prefixes: 'short' }); } catch (e) {}
  // Normal litre: a litre of free air at atmospheric pressure, as used for air consumption (NL, NL/min)
  // A temperature difference's Δ°C: the same size as a kelvin (ΔF: 5/9 K)
  try { math.createUnit('DeltaC', { definition: '1 K', aliases: ['DeltadegC'] }); } catch (e) {}
  // Per cent and per mille, for showing a plain number as a percentage: eta := 0.85 = % shows 85 %
  try { math.createUnit('percent', { definition: '0.01', aliases: ['pct'] }); } catch (e) {}
  try { math.createUnit('permille', { definition: '0.001' }); } catch (e) {}
  // Short names for longer times (math.js already has s, min, h, day, week, month, year and hour, minute …)
  try { math.createUnit('wk', { definition: '1 week' }); } catch (e) {}
  // More prefixed units engineers write: kOhm, MOhm (as kΩ), Nm and kNm for torque, kcal, and megapascal written out
  try { math.createUnit('Ohm', { definition: '1 ohm', prefixes: 'short' }); } catch (e) {}
  try { math.createUnit('Nm', { definition: '1 N m', prefixes: 'short' }); } catch (e) {}
  try { math.createUnit('cal', { definition: '4.184 J', prefixes: 'short', aliases: ['calorie', 'calories'] }); } catch (e) {}
  try { math.createUnit('pascal', { definition: '1 Pa', prefixes: 'long', aliases: ['pascals'] }); } catch (e) {}
  try { math.createUnit('yr', { definition: '1 year' }); } catch (e) {}
  try { math.createUnit('DeltaF', { definition: '0.5555555555555556 K', aliases: ['DeltadegF'] }); } catch (e) {}
  try { math.createUnit('NL', { definition: '1 L', aliases: ['Nl'] }); } catch (e) {}
  // viscosity: dynamic in poise (cP = mPa·s), kinematic in stokes (cSt = mm²/s). (No bare P or St: P is a power or a
  // pressure, St a Stanton number, in too many sheets.)
  try { math.createUnit('poise', { definition: '0.1 Pa s', aliases: ['poises'] }); } catch (e) {}
  try { math.createUnit('cP', { definition: '0.001 Pa s', aliases: ['centipoise', 'cPo'] }); } catch (e) {}
  try { math.createUnit('stokes', { definition: '1 cm^2/s' }); } catch (e) {}
  try { math.createUnit('cSt', { definition: '1 mm^2/s', aliases: ['centistokes'] }); } catch (e) {}
  // Currencies: each one its own kind of quantity, since exchange rates change. To convert, define a rate
  // on the sheet, like rate := 11.2 SEK/EUR. kEUR is a thousand euros. Typed €, $ and £ become EUR, USD, GBP.
  const CURRENCIES = ['EUR', 'USD', 'GBP', 'SEK', 'NOK', 'DKK', 'CHF', 'JPY', 'CNY', 'PLN'];
  CURRENCIES.forEach(c => { try { math.createUnit(c, { prefixes: 'short' }); } catch (e) {} });

  const GREEK = ['alpha','beta','gamma','delta','epsilon','zeta','eta','theta','iota','kappa','lambda','mu','nu','xi','pi','rho','sigma','tau','upsilon','phi','chi','psi','omega',
    'Gamma','Delta','Theta','Lambda','Xi','Pi','Sigma','Upsilon','Phi','Psi','Omega'];
  const GREEK_SET = new Set(GREEK);
  const SPECIAL = { cosphi: '\\cos\\varphi', sinphi: '\\sin\\varphi' };
  const RESERVED = new Set(['pi','e','i','PI','Infinity','NaN','true','false','null']);
  // Constants math.js knows that aren't CalcGineer's: an undefined φ, τ or E would otherwise quietly be the golden ratio,
  // 2π or Euler's number. Here they are undefined names, like any other, until the sheet defines them.
  const HIDDEN_CONST = new Set(['phi', 'tau', 'E', 'LN2', 'LN10', 'LOG2E', 'LOG10E', 'SQRT1_2', 'SQRT2', 'version']);

  function isUnitName(n) { try { return math.Unit.isValuelessUnit(n); } catch (e) { return false; } }
  // A unit name followed by the power 2, 3 or 4: "mm4" means mm^4 (math.js knows only some, such as cm3)
  function powerUnit(n) {
    const m = /^([A-Za-z]+?)([234])$/.exec(n);
    if (!m || !isUnitName(m[1])) return null;
    return { base: m[1], exp: +m[2], builtin: isUnitName(n) };
  }
  const fixPowers = str => String(str).replace(/(^|[^\w$])([A-Za-z]+?)([234])(?![\w$])/g, (w, pre, b, e) => (!isUnitName(b + e) && isUnitName(b)) ? pre + b + '^' + e : w);

  function greekTex(b) { return '\\' + (b === 'epsilon' ? 'varepsilon' : b === 'phi' ? 'varphi' : b); }

  function baseTex(b) {
    if (/[^\x00-\x7F]/.test(b) && !/[\u0370-\u03ff]/.test(b)) return '\\text{' + b + '}';   // å ä ö and similar
    if (b.includes('$')) return b.split('$').filter(Boolean).map(x => GREEK_SET.has(x) ? greekTex(x) + ' ' : (x.length === 1 ? x : '\\mathit{' + x + '}')).join('');
    if (SPECIAL[b]) return SPECIAL[b];
    if (GREEK_SET.has(b)) return greekTex(b);
    let m = b.match(/^Delta([A-Za-zÀ-ÖØ-öø-ɏ][\w$À-ÖØ-öø-ɏ]*)$/);
    if (m) return '\\Delta ' + baseTex(m[1]);
    m = b.match(/^d([A-Za-z])$/);
    if (m) return '\\Delta ' + m[1];
    m = b.match(/^([A-Za-z]+)dot$/);
    if (m && (m[1].length === 1 || GREEK_SET.has(m[1]))) return '\\dot{' + baseTex(m[1]) + '}';
    if (b.length === 1) return b;
    return '\\mathit{' + b + '}';
  }

  // F_a_b: the subscript a,b; F_a__b: a nested subscript (b is a's subscript)
  function subTex(s) {
    const nest = s.indexOf('__');
    if (nest > 0 && nest < s.length - 2) return subTex(s.slice(0, nest)) + '_{' + subTex(s.slice(nest + 2)) + '}';
    return s.split('_').map(p => GREEK_SET.has(p) ? greekTex(p) : /^\d+$/.test(p) ? p
      : /[^\x00-\x7F]/.test(p) ? '\\text{' + p + '}'
      : p.includes('$') ? p.split('$').filter(Boolean).map(x => GREEK_SET.has(x) ? greekTex(x) + ' ' : '\\mathrm{' + x + '}').join('')
      : '\\mathrm{' + p + '}').join(',');
  }

  // functions of the engine's own that math.js has no typesetting for: written upright, like sin
  const UPRIGHT_FNS = /^(lsolve|rows|cols|augment|stack|submatrix|eigenvals|eigenvecs|eigs)$/;
  function symTex(name) {
    // m_dot and m_dot_in: the dot goes over the name, like mdot and mdot_in
    const dm = name.match(/^([A-Za-z]+)_dot(?:_(.+))?$/);
    if (dm && (dm[1].length === 1 || GREEK_SET.has(dm[1]))) name = dm[1] + 'dot' + (dm[2] ? '_' + dm[2] : '');
    // F_ (the subscript left empty): F with a red empty box where the subscript goes
    const em = name.match(/^(.+?)_+$/);
    if (em) return '{' + symTex(em[1]) + '}_{\\textcolor{' + ERR_COLOR + '}{\\square}}';
    const i = name.indexOf('_');
    if (i > 0 && i < name.length - 1) return '{' + baseTex(name.slice(0, i)) + '}_{' + subTex(name.slice(i + 1)) + '}';
    return baseTex(name);
  }

  // Units are wrapped in a sentinel colour; the page swaps it for a CSS class after rendering.
  const UNIT_COLOR = '#0a0b0c';
  const uc = x => '\\textcolor{' + UNIT_COLOR + '}{' + x + '}';
  // Parts of a formula that cause an error get this sentinel colour; the page shows it in red.
  const ERR_COLOR = '#0e0f10';
  const ec = x => '\\textcolor{' + ERR_COLOR + '}{' + x + '}';
  // The built-in constants (g, π, e, while the sheet hasn't a name of its own for them) get this sentinel colour
  const CONST_COLOR = '#0b0c0d';
  const cc = x => '\\textcolor{' + CONST_COLOR + '}{' + x + '}';
  // g is the built-in standard gravity while its value is that (a sheet's own g := … is a name like any other)
  const isBuiltinG = scope => { if (!scope || !scope.get) return false; const v = scope.get('g'); try { return !!(v && v.toNumber && Math.abs(v.toNumber('m/s^2') - 9.80665) < 1e-9); } catch (e) { return false; } };

  function unitWordRaw(w) {
    const pw = powerUnit(w);
    if (pw) return unitWordRaw(pw.base) + '^{' + pw.exp + '}';
    if (w === 'deg') return '{}^{\\circ}';
    if (w === 'percent' || w === 'pct') return '\\%';
    if (w === 'permille') return '\\text{‰}';
    if (w === 'degC') return '{}^{\\circ}\\mathrm{C}';
    if (w === 'degF') return '{}^{\\circ}\\mathrm{F}';
    if (w === 'DeltaC' || w === 'DeltadegC') return '\\Delta{}^{\\circ}\\mathrm{C}';
    if (w === 'DeltaF' || w === 'DeltadegF') return '\\Delta{}^{\\circ}\\mathrm{F}';
    const cur = w.match(/^([kM]?)(EUR|USD|GBP)$/);
    if (cur) return (cur[1] ? '\\mathrm{' + cur[1] + '}' : '') + { EUR: '€', USD: '\\$', GBP: '£' }[cur[2]];
    let m = w.match(/^(\w*?)(?:ohm|Ohm|Omega)$/);
    if (m) return m[1] ? '\\mathrm{' + (m[1] === 'u' ? '\\mu ' : m[1]) + '}\\Omega' : '\\Omega';
    if (/^u[A-Za-z]/.test(w) && isUnitName(w.slice(1))) return '\\mathrm{\\mu ' + w.slice(1) + '}';
    return '\\mathrm{' + w + '}';
  }
  function unitWordTex(w) { return uc(unitWordRaw(w)); }

  function unitStrTex(str) {
    if (!str) return '';
    let s = str.trim().replace(/\s*\/\s*/g, '/').replace(/\s+/g, '\\cdot ');
    s = s.replace(/\^\((-?[\d.]+)\)/g, '^{$1}').replace(/\^(-?[\d.]+)/g, '^{$1}');
    s = s.replace(/[A-Za-z]+[234]?(?![\d.])/g, w => (w === 'cdot' ? w : unitWordRaw(w)));
    s = s.replace(/\\\\cdot/g, '\\cdot');
    return uc(s.replace(/\(/g, '\\left(').replace(/\)/g, '\\right)'));
  }

  function numTex(str) {
    const m = str.match(/^(-?[\d.]+)e([+-]?\d+)$/);
    if (m) return m[1] + '\\times 10^{' + String(parseInt(m[2], 10)) + '}';
    return str;
  }

  function fmtOpts(sig) { return { precision: sig, lowerExp: -4, upperExp: 7 }; }
  // Results with a fixed number of decimals instead of significant digits (the usual default), trailing zeros dropped;
  // very small or very large values switch to powers of ten
  let DEC = null;
  function setDecimals(d) { DEC = (d === null || d === undefined || d === '') ? null : Math.max(0, Math.min(10, +d)); }
  function fmtDec(x, d) {
    if (!isFinite(x)) return String(x);
    if (x === 0 || Object.is(x, -0)) return '0';
    const a = Math.abs(x);
    const trim = t => t.indexOf('.') >= 0 ? t.replace(/0+$/, '').replace(/\.$/, '') : t;
    if (a >= 1e7 || a < 0.5 * Math.pow(10, -d)) {
      const [m, ex] = x.toExponential(Math.max(d, 1)).split('e');
      return trim(m) + 'e' + (+ex);
    }
    const t = trim(x.toFixed(d));
    return t === '-0' ? '0' : t;
  }
  // How numbers are written: auto (powers of ten only for very large or small values), fixed (never),
  // sci (scientific: 1.23·10³) or eng (engineering: the power a multiple of 3, 12.3·10³)
  let NOTATION = 'auto';
  function setNotation(n) { NOTATION = ['fixed', 'sci', 'eng', 'pct'].includes(n) ? n : 'auto'; }
  const trimZ = t => t.indexOf('.') >= 0 ? t.replace(/0+$/, '').replace(/\.$/, '') : t;
  function fmtReal(x, sig) {
    if (NOTATION === 'auto' || NOTATION === 'pct' || !isFinite(x)) return DEC !== null ? fmtDec(x, DEC) : math.format(x, fmtOpts(sig));
    if (x === 0 || Object.is(x, -0)) return '0';
    if (NOTATION === 'fixed') {
      // a value too small for the decimals keeps its digits rather than showing as 0
      if (DEC !== null) { const t = trimZ(x.toFixed(DEC)); if (+t === 0) return fmtDec(x, DEC); return t; }
      return math.format(x, { precision: sig, lowerExp: -300, upperExp: 300 });
    }
    if (NOTATION === 'sci') {
      const [m, e] = x.toExponential(DEC !== null ? DEC : Math.max(0, sig - 1)).split('e');
      return +e === 0 ? trimZ(m) : trimZ(m) + 'e' + (+e);
    }
    // engineering
    let e = Math.floor(Math.log10(Math.abs(x)) / 3) * 3, m = x / Math.pow(10, e);
    let ms = DEC !== null ? m.toFixed(DEC) : (+m.toPrecision(sig)).toString();
    if (Math.abs(+ms) >= 1000) { e += 3; m = x / Math.pow(10, e); ms = DEC !== null ? m.toFixed(DEC) : (+m.toPrecision(sig)).toString(); }
    ms = trimZ(ms);
    return e === 0 ? ms : ms + 'e' + e;
  }
  function fmtNum(v, sig) {
    if (typeof v === 'number' && (DEC !== null || NOTATION !== 'auto')) return fmtReal(v, sig);
    return math.format(v, fmtOpts(sig));
  }

  function rangeTex(a, sig, vector) {
    const n = a.length;
    // a vector typed as [1, 2, 3] is a row (a range, worked out value by value, is a column)
    if (vector) {
      const idr = n <= 12 ? a.map((x, i) => i) : [0, 1, 2, 3, 4, -1, n - 2, n - 1];
      let u = null;
      if (n && a.every(x => math.isUnit(x))) { const u0 = a[0].formatUnits(); try { if (u0 && a.every(x => x.equalBase(a[0]))) u = u0; } catch (e) {} }
      const cellR = i => { if (i < 0) return '\\cdots'; const x = a[i]; if (u) { try { return numTex(fmtNum(x.toNumber(u), sig)); } catch (e) {} } return valueTex(x, sig); };
      return '\\begin{bmatrix}' + idr.map(cellR).join('&') + '\\end{bmatrix}' + (u ? '\\,' + unitStrTex(u) : '') + (idr.length < n ? '\;{\\scriptstyle (' + n + '\\ \\mathrm{values})}' : '');
    }
    const idx = n <= 12 || (vector && n <= 30) ? a.map((x, i) => i) : [0, 1, 2, 3, 4, 5, -1, n - 2, n - 1];
    let unit = null;
    if (a.every(x => math.isUnit(x)) && a.length) {
      const u = a[0].formatUnits();
      try { if (u && a.every(x => x.equalBase(a[0]))) unit = u; } catch (e) {}
    }
    const cell = i => {
      if (i < 0) return '\\vdots';
      const x = a[i];
      if (unit) { try { return numTex(fmtNum(x.toNumber(unit), sig)); } catch (e) {} }
      return valueTex(x, sig);
    };
    return '\\begin{bmatrix}' + idx.map(cell).join('\\\\') + '\\end{bmatrix}' + (unit ? '\\,' + unitStrTex(unit) : '') + (idx.length < n ? '\\;{\\scriptstyle (' + n + '\\ \\mathrm{values})}' : '');
  }
  // A short form for chips and suggestion lists: a range shows its first and last values
  function shortTex(v, sig) {
    if (!isRange(v)) {
      // a long vector (an imported column) shows as first … last (n), like a range
      const a = math.isMatrix(v) ? v.toArray() : Array.isArray(v) ? v : null;
      if (a && a.length > 6) {
        const flat = a.every(x => !Array.isArray(x)) ? a : a.every(x => Array.isArray(x) && x.length === 1) ? a.map(x => x[0]) : null;
        if (flat) return valueTex(flat[0], sig) + '\\,…\\,' + valueTex(flat[flat.length - 1], sig) + '\\;{\\scriptstyle (' + flat.length + ')}';
        return '\\mathrm{matrix}\\;{\\scriptstyle (' + a.length + '\\times' + (Array.isArray(a[0]) ? a[0].length : 1) + ')}';
      }
      return valueTex(v, sig);
    }
    const a = rangeArr(v);
    if (!a.length) return '[\\,]';
    return valueTex(a[0], sig) + '\\,…\\,' + valueTex(a[a.length - 1], sig) + '\\;{\\scriptstyle (' + a.length + ')}';
  }
  // cm · cm → cm²: the same unit (with the same prefix) written twice becomes one unit with a power
  function mergeUnits(v) {
    try {
      if (!math.isUnit(v) || v.units.length < 2) return v;
      const out = [];
      v.units.forEach(u => {
        const o = out.find(x => x.unit.name === u.unit.name && x.prefix.name === u.prefix.name);
        if (o) o.power += u.power; else out.push({ unit: u.unit, prefix: u.prefix, power: u.power });
      });
      const kept = out.filter(x => Math.abs(x.power) > 1e-12);
      if (kept.length === v.units.length) return v;
      const c = v.clone(); c.units = kept.length ? kept : [];
      if (!kept.length) return v.toNumber ? v.toSI().toNumber() : v;
      return c;
    } catch (e) { return v; }
  }
  function valueTex(v, sig) {
    v = mergeUnits(v);
    if (v === undefined || v === null) return '';
    if (typeof v === 'object' && typeof v.pct === 'number') return numTex(fmtNum(v.pct, sig)) + '\\,\\%';
    if (v && typeof v === 'object' && Array.isArray(v.split)) {
      // whole hours, minutes … and what is left in the last unit, rounded as the sheet rounds; 59.9996 min carries to 1 h
      const f = v.split.map(u => math.unit(1, u).toNumber('s')), n = f.length;
      const dec = DEC !== null ? DEC : 3;
      let rest = v.secs; const q = [];
      for (let i = 0; i < n - 1; i++) { const k = Math.floor(rest / f[i] + 1e-9); q.push(k); rest -= k * f[i]; }
      let last = +(rest / f[n - 1]).toFixed(dec);
      for (let i = n - 1; i > 0 && last * f[i] >= f[i - 1] - 1e-9; i--) { q[i - 1]++; last = 0; }
      q.push(last);
      for (let i = n - 2; i >= 0; i--) if (q[i] * f[i] >= (i > 0 ? f[i - 1] : Infinity) - 1e-9) { q[i] = 0; q[i - 1]++; }
      let first = q.findIndex((x, i) => x !== 0 || i === n - 1);
      return (v.neg ? '-' : '') + q.slice(first).map((x, j) => {
        const i = first + j;
        return numTex(i < n - 1 ? String(x) : (DEC !== null ? fmtDec(x, DEC) : fmtNum(x, sig))) + '\\,' + unitStrTex(v.split[i]);
      }).join('\\;\\,');
    }
    if (typeof v === 'boolean') return '\\mathrm{' + v + '}';
    // text (a grade, a name from a table or a parameter file): upright, without its quotes
    if (typeof v === 'string') return '\\text{' + v.replace(/[\\{}$&#^_%~]/g, c => '\\' + (c === '\\' ? 'textbackslash ' : c === '~' ? 'textasciitilde ' : c === '^' ? 'textasciicircum ' : c)) + '}';
    if (typeof v === 'function') return '\\mathrm{function}';
    if (isRange(v)) return rangeTex(rangeArr(v), sig, !isIter(v));
    if (v && typeof v === 'object' && !math.isUnit(v) && !math.isMatrix(v) && !Array.isArray(v) && v.values !== undefined) return valueTex(v.values, sig);
    if (math.isMatrix(v) || Array.isArray(v)) {
      const a = math.isMatrix(v) ? v.toArray() : v;
      const rows = Array.isArray(a[0]) ? a : a.map(x => [x]);
      // A long vector or a big matrix shows its first and last rows/columns, not hundreds of lines
      const nr = rows.length, nc = rows[0] ? rows[0].length : 0;
      const ri = nr <= 30 ? rows.map((r, i) => i) : [0, 1, 2, 3, 4, 5, -1, nr - 2, nr - 1];
      const ci = nc <= 12 ? Array.from({ length: nc }, (x, i) => i) : [0, 1, 2, 3, -1, nc - 2, nc - 1];
      const body = ri.map(i => ci.map(j => i < 0 ? (j < 0 ? '\\ddots' : '\\vdots') : j < 0 ? '\\cdots' : valueTex(rows[i][j], sig)).join(' & ')).join(' \\\\ ');
      const cut = ri.length < nr || ci.length < nc;
      return '\\begin{bmatrix}' + body + '\\end{bmatrix}' + (cut ? '\\;{\\scriptstyle (' + nr + (nc > 1 ? '\\times' + nc : '\\ \\mathrm{values}') + ')}' : '');
    }
    if (math.isUnit(v)) {
      let s = v.format(fmtOpts(sig));
      if (DEC !== null || NOTATION !== 'auto') {
        const full = v.format({ precision: 15, lowerExp: -30, upperExp: 30 }), fm = full.match(/^(\S+)(\s+.+)?$/);
        if (fm && isFinite(+fm[1])) s = fmtReal(+fm[1], sig) + (fm[2] || '');
      }
      const m = s.match(/^(\S+)\s+(.+)$/);
      if (!m) return numTex(s);
      return numTex(m[1]) + '\\,' + unitStrTex(m[2]);
    }
    // percentage: a plain number shown times 100 with %, like 0.153 → 15.3 %
    if (NOTATION === 'pct' && typeof v === 'number') return numTex(fmtNum(v * 100, sig)) + '\\,\\%';
    return numTex(fmtNum(v, sig));
  }

  // Unit names written after a number are units, even when a variable has the same name:
  // 2 A is two amperes although A is an area above; so are the units joined to them, as in 5 m/s or 4.18 kJ/(kg*K).
  // To multiply by the variable instead, write 2*A.
  // An explicit * continues the units only with names that aren't variables here: 0 N*s/m is N·s/m even when a mass m
  // is defined (s isn't a variable, so /m still belongs to the units), but 10 m/s * t uses a time t. A variable that
  // shares a unit's name right after such a * is listed in out.afterStar, so the sheet can point it out.
  function forcedUnits(node, scope, params) {
    const out = new Set();
    out.afterStar = new Set();
    const isVar = name => !!((scope && scope.has(name)) || (params && params.has(name)));
    const un = n => n.type === 'ParenthesisNode' ? un(n.content) : n;
    // the built-in standard gravity g (2 kg * g) is meant as g; only flag it once the sheet defines its own g
    const builtinG = name => { if (name !== 'g' || !scope || !scope.get) return false; const v = scope.get('g'); try { return !!(v && v.toNumber && Math.abs(v.toNumber('m/s^2') - 9.80665) < 1e-9); } catch (e) { return false; } };
    const leaves = n0 => {
      const n = un(n0);
      if (n.type === 'SymbolNode') return n.name[0] !== '$' && (isUnitName(n.name) || powerUnit(n.name)) ? [n] : null;
      if (n.type === 'OperatorNode' && (n.fn === 'multiply' || n.fn === 'divide') && n.args.length === 2) { const a = leaves(n.args[0]), b = leaves(n.args[1]); return a && b ? a.concat(b) : null; }
      if (n.type === 'OperatorNode' && n.fn === 'pow' && un(n.args[1]).type === 'ConstantNode') return leaves(n.args[0]);
      return null;
    };
    const isNum = n => { n = un(n); return n.type === 'ConstantNode' && typeof n.value === 'number' || (n.type === 'OperatorNode' && n.fn === 'unaryMinus' && un(n.args[0]).type === 'ConstantNode'); };
    // a quantity: number unit, then any further units joined with * or /
    const qty = n0 => {
      const n = un(n0);
      if (n.type !== 'OperatorNode' || n.args.length !== 2) return false;
      if (n.fn === 'multiply' && n.implicit && isNum(n.args[0])) { const l = leaves(n.args[1]); if (l) { l.forEach(s => out.add(s)); return true; } return false; }
      // continued with / or with a space (5 N m)
      if (((n.fn === 'multiply' && n.implicit) || n.fn === 'divide') && qty(n.args[0])) { const l = leaves(n.args[1]); if (l) { l.forEach(s => out.add(s)); return true; } }
      // continued with an explicit * by unit names that aren't variables (0 N*s/m); a variable there stays the variable
      if (n.fn === 'multiply' && !n.implicit && qty(n.args[0])) {
        const l = leaves(n.args[1]);
        if (l && !l.some(s => isVar(s.name))) { l.forEach(s => out.add(s)); return true; }
        if (l) l.forEach(s => { if (isVar(s.name) && !(params && params.has(s.name)) && !builtinG(s.name)) out.afterStar.add(s.name); });
      }
      return false;
    };
    node.traverse(n => { if (n.type === 'OperatorNode') qty(n); });
    return out;
  }
  // Unit names standing alone in a formula (F/A with no variable A): read as the unit (ampere), which is seldom what
  // is meant. Not those after a number (2 A, 10 mm^2, 5*kg, 50/s), $A (marked as the unit), a variable, a function
  // name or the own variable of integral/diff/Sum
  function loneUnits(node, scope, params) {
    const forced = forcedUnits(node, scope, params), bv = boundVars(node), out = [];
    const un = n => n.type === 'ParenthesisNode' ? un(n.content) : n;
    const isNum = n => { n = un(n); return (n.type === 'ConstantNode' && typeof n.value === 'number') || (n.type === 'OperatorNode' && n.fn === 'unaryMinus' && un(n.args[0]).type === 'ConstantNode'); };
    const unitLeaves = (n0, acc) => { const n = un(n0);
      if (n.type === 'SymbolNode') return isUnitName(n.name) || powerUnit(n.name) ? (acc.push(n), true) : false;
      if (n.type === 'OperatorNode' && (n.fn === 'multiply' || n.fn === 'divide') && n.args.length === 2) return unitLeaves(n.args[0], acc) && unitLeaves(n.args[1], acc);
      if (n.type === 'OperatorNode' && n.fn === 'pow' && un(n.args[1]).type === 'ConstantNode') return unitLeaves(n.args[0], acc);
      return false; };
    const withNum = new Set();
    node.traverse(n => {
      if (n.type === 'OperatorNode' && (n.fn === 'multiply' || n.fn === 'divide') && n.args.length === 2 && isNum(n.args[0])) {
        const acc = []; if (unitLeaves(n.args[1], acc)) acc.forEach(x => withNum.add(x));
      }
    });
    node.traverse((n, path, parent) => {
      if (n.type !== 'SymbolNode' || (parent && parent.type === 'FunctionNode' && path === 'fn')) return;
      if (n.name[0] === '$' || forced.has(n) || withNum.has(n) || bv.has(n.name)) return;
      if ((scope && scope.has(n.name)) || (params && params.has(n.name))) return;
      if (!isUnitName(n.name)) return;
      if (!out.includes(n.name)) out.push(n.name);
    });
    return out;
  }
  // the line with each lone name marked as the unit ($A), for the "Keep the unit" button
  const markUnits = (line, names) => names.reduce((t, nm) => t.replace(new RegExp('(^|[^\\w$.])' + nm.replace(/[$]/g, '\\$&') + '(?![\\w(])', 'g'), '$1$' + nm), line);
  const unitWord = nm => { try { const u = math.unit(1, nm); const nmL = (u.units[0].unit.name || nm); return nmL; } catch (e) { return nm; } };
  // [1, 2, 3] is a row vector (a 1 × 3 matrix); [1; 2; 3] is the column. math.js would keep it
  // one-dimensional, which works as either.
  function rowVectors(node) {
    const isRow = n => n.type === 'ArrayNode' && n.items.length > 0 && n.items.every(it => it.type !== 'ArrayNode');
    const walk = n => {
      if (n.type === 'ArrayNode') {
        if (isRow(n)) return new math.ArrayNode([new math.ArrayNode(n.items.map(walk))]);
        // a matrix: its rows stay rows
        return new math.ArrayNode(n.items.map(it => it.type === 'ArrayNode' ? new math.ArrayNode(it.items.map(walk)) : walk(it)));
      }
      return n.map((c, path) => (n.type === 'FunctionNode' && path === 'fn') ? c : walk(c));
    };
    try { return walk(node); } catch (e) { return node; }
  }
  // The own variable of integral(…, x, …), diff, Sum, Prod and root is that formula's variable, never a unit (t, s, h …)
  const BOUND_FNS = /^(integral|diff|Sum|Prod|root)$/;
  function boundVars(node) {
    const out = new Set();
    node.traverse(n => { if (n.type === 'FunctionNode' && n.fn && BOUND_FNS.test(n.fn.name) && n.args[1] && n.args[1].type === 'SymbolNode' && (n.fn.name !== 'integral' || n.args.length === 4)) out.add(n.args[1].name); });
    return out;
  }
  function prepare(node, scope, params) {
    const bv = boundVars(node);
    if (bv.size) params = new Set([...(params || []), ...bv]);
    return rowVectors(pctChange(vecIndex(absTempLiterals(prepare0(node, scope, params)))));
  }
  // a + p% and a − p% change a by that percentage (120 N − 10% = 108 N), as calculators do;
  // elsewhere p% is simply p/100 (200 N * 15% = 30 N)
  function pctChange(node) {
    return node.transform(n => {
      if (n.type === 'OperatorNode' && (n.fn === 'add' || n.fn === 'subtract') && n.args.length === 2) {
        const b = n.args[1];
        if (b.type === 'FunctionNode' && b.fn.name === 'pct__' && b.args.length === 1) {
          const f = new math.OperatorNode(n.op, n.fn, [new math.ConstantNode(1), new math.OperatorNode('*', 'multiply', [b.args[0], new math.ConstantNode(0.01)])]);
          return new math.OperatorNode('*', 'multiply', [pctChange(n.args[0]), new math.ParenthesisNode(f)]);
        }
      }
      return n;
    });
  }
  // As in worksheet tools, a temperature written in °C or °F is absolute everywhere in a formula, so
  // 50 °C − 40 °C = 10 K and T + 5 Δ°C adds a difference. (Definitions are stored in kelvin by absTemp.)
  const OFFSET_T = new Set(['degC', 'degF', 'celsius', 'fahrenheit']);
  function absTempLiterals(node) {
    const isOffsetUnit = n => n && n.type === 'ConstantNode' && math.isUnit(n.value) && n.value.value === null
      && n.value.units.length === 1 && OFFSET_T.has(n.value.units[0].unit.name) && n.value.units[0].power === 1;
    const numOf = n => {
      if (!n) return null;
      if (n.type === 'ConstantNode' && typeof n.value === 'number') return n.value;
      if (n.type === 'OperatorNode' && n.fn === 'unaryMinus' && n.args[0].type === 'ConstantNode' && typeof n.args[0].value === 'number') return -n.args[0].value;
      if (n.type === 'OperatorNode' && n.fn === 'unaryPlus') return numOf(n.args[0]);
      return null;
    };
    const lit = n => {
      if (n.type === 'OperatorNode' && n.fn === 'multiply' && n.args.length === 2 && isOffsetUnit(n.args[1])) {
        const v = numOf(n.args[0]);
        if (v !== null) return new math.ConstantNode(math.unit(v, n.args[1].value.units[0].unit.name).to('K'));
      }
      return null;
    };
    return node.transform(n => {
      const a = lit(n);
      if (a) return a;
      // -10 °C read as −(10 °C): the minus belongs to the number
      if (n.type === 'OperatorNode' && n.fn === 'unaryMinus' && n.args.length === 1) {
        const inner = n.args[0].type === 'ParenthesisNode' ? null : n.args[0];
        if (inner && inner.type === 'OperatorNode' && inner.fn === 'multiply' && inner.args.length === 2 && isOffsetUnit(inner.args[1]) && numOf(inner.args[0]) !== null)
          return new math.ConstantNode(math.unit(-numOf(inner.args[0]), inner.args[1].value.units[0].unit.name).to('K'));
      }
      return n;
    });
  }
  function prepare0(node, scope, params) {
    // Unit names that clash with functions (e.g. min) must resolve to the unit.
    // A name written $m always means the unit m, even when a variable m exists.
    const forced = forcedUnits(node, scope, params);
    return node.transform((n, path, parent) => {
      if (n.type === 'SymbolNode' && HIDDEN_CONST.has(n.name) && !scope.has(n.name) && !(params && params.has(n.name)) && !(parent && parent.type === 'FunctionNode' && path === 'fn'))
        throw new Error('Undefined symbol ' + n.name);
      if (n.type === 'SymbolNode' && forced.has(n) && !(params && params.has(n.name))) {
        if (isUnitName(n.name)) return new math.ConstantNode(math.unit(n.name));
        const pu0 = powerUnit(n.name);
        if (pu0) return new math.ConstantNode(math.pow(math.unit(1, pu0.base), pu0.exp));
      }
      if (n.type === 'SymbolNode' && !scope.has(n.name) && !(params && params.has(n.name)) && !isUnitName(n.name) && !(parent && parent.type === 'FunctionNode' && path === 'fn')) {
        const pu = powerUnit(n.name);
        if (pu) return new math.ConstantNode(math.pow(math.unit(1, pu.base), pu.exp));
      }
      if (n.type === 'SymbolNode' && n.name[0] === '$' && !(parent && parent.type === 'FunctionNode' && path === 'fn')) {
        const u = n.name.slice(1);
        if (!isUnitName(u)) throw new Error('“' + u + '” is marked as a unit, but it isn’t one.');
        return new math.ConstantNode(math.unit(u));
      }
      if (n.type === 'SymbolNode' && !(parent && parent.type === 'FunctionNode' && path === 'fn')
          && !scope.has(n.name) && !(params && params.has(n.name)) && isUnitName(n.name)) {
        return new math.ConstantNode(math.unit(n.name));
      }
      return n;
    });
  }

  // Brackets are redundant where the layout already groups: fraction parts, function arguments, exponents.
  function tidy(node) {
    return node.transform((n, path, parent) => {
      if (n.type !== 'ParenthesisNode') return n;
      // ((b / c)): a bracket typed round a fraction (the typeset editor writes it doubled): shown once
      if (n.content.type === 'ParenthesisNode' && n.content.content.type === 'OperatorNode' && n.content.content.fn === 'divide') return tidy(n.content);
      if (!parent) return n;
      if (parent.type === 'OperatorNode' && parent.fn === 'divide') return tidy(n.content);
      if (parent.type === 'FunctionNode' && parent.fn && parent.fn.name === 'sqrt') return tidy(n.content);
      if (parent.type === 'OperatorNode' && parent.fn === 'pow' && path === 'args[1]') return tidy(n.content);
      // a * (b / c): brackets only there to keep the fraction together (the fraction bar shows it): not shown
      if (n.content.type === 'OperatorNode' && n.content.fn === 'divide' && parent.type === 'OperatorNode'
          && ['multiply', 'add', 'subtract', 'unaryMinus', 'unaryPlus'].includes(parent.fn)) return tidy(n.content);
      return n;
    });
  }

  // f′(x), f′ and 15 %, for the internal deriv__(f, order, x), derivfn__(f, order) and pct__(x); A′ of a matrix is Aᵀ
  // the usual matrix operators: u × v (cross), u · v (dot), |M| (det), |v| (norm), M⁻¹ (inv); not when the sheet defines
  // its own function with that name
  const MAT_SYM = { cross: 2, dot: 2, det: 1, norm: 1, inv: 1 };
  const matSymTex = n => n.fn && MAT_SYM[n.fn.name] === n.args.length && !fnDefs.has(n.fn.name);
  // an operand of ×, · or ⁻¹: in brackets unless it is one thing (a name, number, bracket, call, matrix, power)
  const operandTex = (a, options, pow) => {
    const t = a.toTex(options);
    const one = ['SymbolNode', 'ParenthesisNode', 'FunctionNode', 'ArrayNode', 'ConstantNode', 'AccessorNode'].includes(a.type) || (!pow && a.type === 'OperatorNode' && a.fn === 'pow');
    return one ? t : '\\left(' + t + '\\right)';
  };
  // M[i, :] and M[:, j] (a whole row or column), v[a:] and v[:b] (to the end, from the start). The column is shown as
  // the usual column operator, M⟨j⟩; the others as a subscript with the colon.
  const isAll = d => d.type === 'SymbolNode' && d.name === 'all__';
  const wholeIndex = n => n.index && !n.index.isObjectProperty() && n.index.dimensions.some(d => isAll(d) || (d.type === 'RangeNode' && [d.start, d.end].some(x => x.type === 'SymbolNode' && /^(end|start__)$/.test(x.name))));
  function indexTex(n, options) {
    const ds = n.index.dimensions, obj = n.object.toTex(options);
    const base = ['SymbolNode', 'ParenthesisNode'].includes(n.object.type) ? obj : '\\left(' + obj + '\\right)';
    if (ds.length === 2 && isAll(ds[0]) && !isAll(ds[1])) return '{' + base + '}^{\\langle ' + ds[1].toTex(options) + '\\rangle}';
    const part = d => isAll(d) ? ':' : d.type === 'RangeNode'
      ? (d.start.type === 'SymbolNode' && d.start.name === 'start__' ? '' : d.start.toTex(options)) + ':' + (d.end.type === 'SymbolNode' && d.end.name === 'end' ? '' : d.end.toTex(options))
      : d.toTex(options);
    return base + '_{' + ds.map(part).join(',') + '}';
  }
  function specialTex(n, options, scope) {
    if (n.fn.name === 'absbar__' && n.args.length === 1) return '\\left|' + n.args[0].toTex(options) + '\\right|';
    if (matSymTex(n)) {
      const nm = n.fn.name, a = n.args;
      if (nm === 'cross') return operandTex(a[0], options) + '\\times ' + operandTex(a[1], options);
      if (nm === 'dot') return operandTex(a[0], options) + '\\cdot ' + operandTex(a[1], options);
      if (nm === 'inv') return '{' + operandTex(a[0], options, true) + '}^{-1}';
      return '\\left|' + a[0].toTex(options) + '\\right|';
    }
    if (n.fn.name === 'timesum__') return n.args.map(a => a.toTex(options)).join('\\;');
    // the usual calculus operators: ∫ₐᵇ f dx, d/dx f, Σ and Π over an index
    const bv = k => n.args[k] && n.args[k].type === 'SymbolNode' ? symTex(n.args[k].name) : (n.args[k] ? n.args[k].toTex(options) : 'x');
    const body = () => { const a = n.args[0]; const t = a.toTex(options); return a.type === 'OperatorNode' && ['add', 'subtract'].includes(a.fn) ? '\\left(' + t + '\\right)' : t; };
    if (n.fn.name === 'integral' && n.args.length === 4) return '\\int_{' + n.args[2].toTex(options) + '}^{' + n.args[3].toTex(options) + '} ' + body() + '\\,\\mathrm{d}' + bv(1);
    if (n.fn.name === 'diff' && n.args.length >= 2) {
      const k = n.args[2] && n.args[2].type === 'ConstantNode' ? +n.args[2].value : 1;
      return k > 1 ? '\\frac{\\mathrm{d}^{' + k + '}}{\\mathrm{d}' + bv(1) + '^{' + k + '}}\\,' + body() : '\\frac{\\mathrm{d}}{\\mathrm{d}' + bv(1) + '}\\,' + body();
    }
    if ((n.fn.name === 'Sum' || n.fn.name === 'Prod') && n.args.length === 4) return (n.fn.name === 'Sum' ? '\\sum' : '\\prod') + '_{' + bv(1) + '=' + n.args[2].toTex(options) + '}^{' + n.args[3].toTex(options) + '} ' + body();
    // Aᵀ shows a transpose (written with ᵀ, Ctrl+1, or transpose(A))
    if (n.fn.name === 'transpose' && n.args.length === 1) {
      const a = n.args[0], t = a.toTex(options);
      return '{' + (['SymbolNode', 'ParenthesisNode', 'FunctionNode', 'ArrayNode', 'ConstantNode'].includes(a.type) ? t : '\\left(' + t + '\\right)') + '}^{\\mathsf{T}}';
    }
    if (n.fn.name === 'derivfn__' && n.args.length === 2 && n.args[0].type === 'SymbolNode') {
      const nm = n.args[0].name, k = Math.max(1, Math.min(3, +n.args[1].value || 1));
      const v = scope && scope.has(nm) ? scope.get(nm) : undefined;
      if (v !== undefined && (math.isMatrix(v) || Array.isArray(v))) return '{' + symTex(nm) + '}^{' + (k % 2 ? '\\mathsf{T}' : '\\mathsf{T}\\mathsf{T}') + '}';
      return '{' + symTex(nm) + '}^{' + '\\prime'.repeat(k) + '}';
    }
    if (n.fn.name === 'pct__' && n.args.length === 1) {
      const a = n.args[0], t = a.toTex(options);
      return (['ConstantNode', 'SymbolNode', 'ParenthesisNode', 'FunctionNode'].includes(a.type) ? t : '\\left(' + t + '\\right)') + '\\,\\%';
    }
    if (n.fn.name === 'deriv__' && n.args.length >= 2 && n.args[0].type === 'SymbolNode') {
      const k = Math.max(1, Math.min(3, +n.args[1].value || 1));
      const nm = n.args[0].name, builtin = nm.length > 1 && typeof math[nm] === 'function' && !fnDefs.has(nm);
      return '{' + (builtin ? '\\operatorname{' + nm + '}' : symTex(nm)) + '}^{' + '\\prime'.repeat(k) + '}\\left(' + n.args.slice(2).map(a => a.toTex(options)).join(',\\,') + '\\right)';
    }
    return undefined;
  }
  const texText = v => '\\text{“' + String(v).replace(/[\\{}#$%&_^~]/g, c => '\\' + ({ '\\': 'textbackslash', '^': 'textasciicircum', '~': 'textasciitilde' }[c] || c) + (c === '\\' || c === '^' || c === '~' ? '{}' : '')) + '”}';
  function exprTex(node, scope, params, hi) {
    const bvx = boundVars(node);
    if (bvx.size) params = new Set([...(params || []), ...bvx]);
    const tn = tidy(node), forced = forcedUnits(tn, scope, params);
    return tn.toTex({
      implicit: 'hide', parenthesis: 'keep',
      handler: (n, options) => {
        if (n.type === 'SymbolNode' && forced.has(n) && !(params && params.has(n.name))) return unitWordTex(n.name);
        // hi.str marks a failing sub-expression, hi.symbols failing names
        if (hi && hi.str && !hi.busy && n.type !== 'SymbolNode' && n.toString() === hi.str) {
          hi.busy = true;
          try { return ec(n.toTex(options)); } finally { hi.busy = false; }
        }
        if (n.type === 'ConstantNode' && typeof n.value === 'string') return texText(n.value);
        // [1, 2, 3] is a row, as typed ([1; 2; 3] is the column)
        if (n.type === 'ArrayNode' && n.items.length && n.items.every(it => it.type !== 'ArrayNode')) return '\\begin{bmatrix}' + n.items.map(it => it.toTex(options)).join('&') + '\\end{bmatrix}';
        if (n.type === 'FunctionNode' && n.fn && n.fn.name === 'ln' && n.args.length === 1) return '\\ln\\left(' + n.args[0].toTex(options) + '\\right)';
        if (n.type === 'AccessorNode' && wholeIndex(n)) return indexTex(n, options);
        if (n.type === 'FunctionNode' && n.fn && (/^(deriv__|derivfn__|pct__|transpose|absbar__|timesum__|diff|Sum|Prod)$/.test(n.fn.name) || (n.fn.name === 'integral' && n.args.length === 4) || matSymTex(n))) return specialTex(n, options, scope);
        // a function of the sheet's own, like F_ext(t): named like its variables, F with "ext" as a subscript
        if (n.type === 'FunctionNode' && n.fn && n.fn.type === 'SymbolNode' && typeof math[n.fn.name] !== 'function') return '{' + symTex(n.fn.name) + '}\\left(' + n.args.map(a => a.toTex(options)).join(',\\,') + '\\right)';
        if (n.type === 'FunctionNode' && n.fn && n.fn.type === 'SymbolNode' && UPRIGHT_FNS.test(n.fn.name) && !fnDefs.has(n.fn.name)) return '\\operatorname{' + n.fn.name + '}\\left(' + n.args.map(a => a.toTex(options)).join(',\\,') + '\\right)';
        if (n.type === 'FunctionNode' && n.fn && n.fn.name === 'integral' && n.args.length === 3 && n.args[0].type === 'SymbolNode') {
          const fname = n.args[0].name, pv = (fnParams.get(fname) || ['x'])[0];
          return '\\int_{' + n.args[1].toTex(options) + '}^{' + n.args[2].toTex(options) + '} ' + symTex(fname) + '\\left(' + symTex(pv) + '\\right)\\,\\mathrm{d}' + symTex(pv);
        }
        if (n.type !== 'SymbolNode') return undefined;
        const name = n.name;
        let out;
        if (hi && hi.symbols && hi.symbols.has(name) && name[0] !== '$') return ec('{' + symTex(name) + '}');
        if (name[0] === '$') out = unitWordTex(name.slice(1));
        else if (name === 'g' && !(params && params.has(name)) && isBuiltinG(scope)) out = cc('{g}');
        else if (scope.has(name) || (params && params.has(name))) out = '{' + symTex(name) + '}';
        else if (isUnitName(name) || powerUnit(name)) out = unitWordTex(name);
        else if (name === 'pi') out = cc('\\pi');
        else if (name === 'e') out = cc('{e}');
        else out = '{' + symTex(name) + '}';
        if (hi && hi.symbols && hi.symbols.has(name)) out = ec(out);
        return out;
      }
    });
  }

  // The smallest sub-expression that fails while all of its parts work
  function findCulprit(root, scope) {
    let found = null;
    const ok = n => { try { prepare(n, scope).evaluate(scope); return true; } catch (e) { return false; } };
    (function walk(n) {
      if (found) return;
      n.forEach(c => walk(c));
      if (!found && !ok(n)) found = n;
    })(root);
    return found;
  }

  // n target · leftover, with the leftover in red
  function mismatchTex(te, sig) {
    const mi = te.mismatch;
    const n = typeof mi.resNum === 'number' && isFinite(mi.resNum) ? numTex(fmtNum(mi.resNum, sig)) : '?';
    return n + '\\,' + unitStrTex(mi.target) + '\\cdot' + ec(unitStrTex(mi.resUnit));
  }
  function mismatchShort(te) {
    const mi = te.mismatch;
    return (mi.action === 'divide' ? '÷ ' : '× ') + unitPretty(mi.factorUnit) + ' to get ' + unitPretty(mi.target);
  }

  function highlightTex(node, scope, msg) {
    const t = tidy(node);
    const symbols = new Set();
    let m = msg.match(/Undefined symbol (\S+)/);
    if (m) symbols.add(m[1]);
    m = msg.match(/^Uses (\S+), which/);
    if (m) symbols.add(m[1]);
    let str = null;
    if (!symbols.size) {
      const c = findCulprit(t, scope);
      if (c && c.type === 'SymbolNode') symbols.add(c.name);
      else if (c) str = c.toString();
    }
    return exprTex(t, scope, null, { symbols, str });
  }

  function shortError(msg) {
    let m;
    if (/CoolProp is starting/.test(msg)) return 'starting CoolProp…';
    if (/CoolProp couldn’t start/.test(msg)) return 'CoolProp unavailable';
    if (/isn’t available in this exam/.test(msg)) return 'not available in this exam';
    if (/isn’t a CoolProp fluid or property/.test(msg)) return 'unknown fluid or property';
    if ((m = msg.match(/"(\w+)" needs a value in units like/))) return 'wrong unit for ' + m[1];
    if (/(HA)?PropsSI takes|Props1SI takes/.test(msg)) return 'wrong number of values';
    if (/(HA)?PropsSI|Props1SI/.test(msg)) return 'CoolProp: no result for these inputs';
    if ((m = msg.match(/Undefined symbol (\S+)/))) return m[1] + ' isn’t defined yet';
    if ((m = msg.match(/^Uses (\S+), which/))) return m[1] + ' has an error above';
    if (/Units do not match|Units don’t match/.test(msg)) return 'units don’t match';
    if ((m = msg.match(/Can’t convert .* to (.+)\. The dimensions/))) return 'can’t show this in ' + m[1];
    if (/can be shown (in %|as a percentage)/.test(msg)) return 'not a ratio, so not in %';
    if ((m = msg.match(/^Index (\S+) is outside the \w+, which runs from (\S+) to (\S+?)[ .]/))) return 'index ' + m[1] + ' outside ' + m[2] + '…' + m[3];
    if (/^A matrix takes two indices/.test(msg)) return 'a matrix needs two indices';
    if (/^\|A\| is the determinant of a square matrix/.test(msg)) return 'not square, so no |A|';
    if ((m = msg.match(/^(\S+)′ is a derivative, but/))) return m[1] + ' is a value, not a function';
    if ((m = msg.match(/^(\S+)′ needs a function/))) return m[1] + ' isn’t a function yet';
    if ((m = msg.match(/can’t be shown in (.+)\.$/))) return 'has no unit, so not in ' + m[1];
    if ((m = msg.match(/^“([^”]{1,24})” (?:isn’t a unit|is marked as a unit, but it isn’t one)/))) return '“' + m[1] + '” isn’t a unit';
    if (/isn’t a unit|but it isn’t one/.test(msg)) return 'not a unit';
    if (/Too (few|many) arguments/.test(msg)) return 'wrong number of values in ' + ((msg.match(/function (\w+)/) || [])[1] || 'a function');
    if (/Unexpected type of argument/.test(msg)) return 'units don’t match';
    if (/Unexpected end of expression/.test(msg)) return 'incomplete';
    if (/Value expected/.test(msg)) return 'a value is missing';
    if (/Unexpected|Parenthesis|expected/.test(msg)) return 'syntax error';
    if (/Dimension mismatch|size/i.test(msg)) return 'sizes don’t match';
    return 'error';
  }

  // Index of the evaluation "=" (not part of :=, ==, <=, >=, !=), last one wins.
  function findEvalEq(line) {
    for (let i = line.length - 1; i >= 0; i--) {
      if (line[i] !== '=') continue;
      const p = line[i - 1], n = line[i + 1];
      if (p === ':' || p === '<' || p === '>' || p === '!' || p === '=' || n === '=') continue;
      return i;
    }
    return -1;
  }

  /* ---------- Unit mismatch: what is left over, and what to change ---------- */
  const BASE_SYM = ['kg', 'm', 's', 'A', 'K', 'cd', 'mol', 'rad', 'bit'].concat(CURRENCIES);
  const dimsOf = v => math.isUnit(v) ? v.dimensions.slice() : new Array(9).fill(0);
  // dimension lists can differ in length (currencies add dimensions after the built-in units were made)
  const sameDims = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) if (Math.abs((a[i] || 0) - (b[i] || 0)) >= 1e-9) return false; return true; };
  const isZeroDims = d => d.every(x => Math.abs(x) < 1e-9);
  // Friendlier names for common dimensions (the unit, and what the quantity is)
  const NAMED = [
    ['N', 'a force', [1, 1, -2]], ['Pa', 'a pressure', [1, -1, -2]], ['J', 'an energy', [1, 2, -2]], ['W', 'a power', [1, 2, -3]],
    ['m/s^2', 'an acceleration', [0, 1, -2]], ['m/s', 'a speed', [0, 1, -1]], ['m', 'a length', [0, 1]], ['m^2', 'an area', [0, 2]],
    ['m^3', 'a volume', [0, 3]], ['kg', 'a mass', [1]], ['s', 'a time', [0, 0, 1]], ['kg/m^3', 'a density', [1, -3]],
    ['m^3/s', 'a volume flow', [0, 3, -1]], ['kg/s', 'a mass flow', [1, 0, -1]], ['1/s', 'a frequency or rate', [0, 0, -1]],
    ['K', 'a temperature', [0, 0, 0, 0, 1]], ['mol', 'an amount of substance', [0, 0, 0, 0, 0, 0, 1]],
    ['V', 'a voltage', [1, 2, -3, -1]], ['A', 'a current', [0, 0, 0, 1]],
    ['ohm', 'a resistance', [1, 2, -3, -2]], ['J/(kg K)', 'a specific heat', [0, 2, -2, 0, -1]], ['W/(m K)', 'a thermal conductivity', [1, 1, -3, 0, -1]],
    ['Pa s', 'a dynamic viscosity', [1, -1, -1]], ['m^2/s', 'a kinematic viscosity', [0, 2, -1]], ['N/m', 'a stiffness', [1, 0, -2]], ['1/m', 'an inverse length', [0, -1]],
    ['1/kg', 'an inverse mass', [-1]], ['m^3/kg', 'a specific volume', [-1, 3]], ['J/kg', 'a specific energy', [0, 2, -2]],
    ['1/K', 'an inverse temperature', [0, 0, 0, 0, -1]], ['W/m^2', 'a heat flux', [1, 0, -3]]
  ].map(([u, name, d]) => [u, name, d.concat(new Array(9 - d.length).fill(0))]);
  function namedFor(d) { return NAMED.find(n => sameDims(n[2], d)); }
  function unitFromDims(d) {
    const nm = namedFor(d);
    if (nm) return nm[0];
    const part = sign => d.map((x, i) => [x * sign, BASE_SYM[i]]).filter(([x]) => x > 1e-9)
      .map(([x, u]) => u + (Math.abs(x - 1) < 1e-9 ? '' : '^' + (+x.toFixed(3)))).join(' ');
    const num = part(1), den = part(-1);
    if (!num && !den) return '';
    if (!den) return num;
    return (num || '1') + '/' + (den.includes(' ') ? '(' + den + ')' : den);
  }
  const quantityName = d => isZeroDims(d) ? 'a plain number' : (namedFor(d) || [, 'a quantity in ' + unitPretty(unitFromDims(d))])[1];
  const unitPretty = u => u.replace(/\^2/g, '²').replace(/\^3/g, '³').replace(/ /g, '·');

  // Why value can't be shown in target, what's left over, and how to fix it
  function mismatchInfo(value, target, scope) {
    let tu;
    try { tu = math.unit(1, target); } catch (e) { return null; }
    const vd = dimsOf(value), td = tu.dimensions.slice();
    const rd = Array.from({ length: Math.max(vd.length, td.length) }, (_, i) => (vd[i] || 0) - (td[i] || 0));
    if (isZeroDims(rd)) return null;
    const residual = math.divide(value, tu);
    const resUnit = unitFromDims(rd);
    let resNum;
    resNum = math.isUnit(residual) ? residual.value : residual;
    try { if (math.isUnit(residual) && namedFor(rd) && !/\//.test(resUnit)) resNum = residual.toNumber(resUnit); } catch (e) {}
    const found = d => { const ex = []; if (scope) scope.forEach((v, k) => { if (ex.length < 2 && k[0] !== '$' && math.isUnit(v) && sameDims(v.dimensions, d)) ex.push(k); }); return ex; };
    const inv = rd.map(x => -x);
    const score = (d, ex) => (ex.length ? 4 : 0) + (namedFor(d) ? 2 : 0) + (d.filter(x => x < -1e-9).length ? 0 : 1);
    const exDiv = found(rd), exMul = found(inv);
    const action = score(inv, exMul) > score(rd, exDiv) ? 'multiply' : 'divide';
    const fd = action === 'divide' ? rd : inv;
    const factorUnit = unitFromDims(fd);
    const examples = action === 'divide' ? exDiv : exMul;
    const natural = math.isUnit(value) ? ((value.format({ precision: 4 }).match(/^\S+\s+(.+)$/) || [])[1] || unitFromDims(vd)) : '';
    return { resUnit, resNum, action, factorUnit, factorName: quantityName(fd), examples, natural,
      valueName: quantityName(vd), targetName: quantityName(td) };
  }

  function mismatchError(value, target, scope) {
    const mi = mismatchInfo(value, target, scope);
    if (!mi) return null;
    const verb = mi.action === 'divide' ? 'divide the formula by' : 'multiply the formula by';
    const e = new Error('The result is ' + mi.valueName + (mi.natural ? ' (' + mi.natural + ')' : '') + ', not ' + mi.targetName + ' (' + target + '). ' +
      'To get ' + target + ', ' + verb + ' ' + (/^a quantity in /.test(mi.factorName) ? 'something in ' + unitPretty(mi.factorUnit) : mi.factorName + ' (' + unitPretty(mi.factorUnit) + ')') +
      (mi.examples.length ? ', for example ' + mi.examples.join(' or ') : '') + '.');
    e.mismatch = Object.assign({ target }, mi);
    return e;
  }

  // rad/s shown in Hz (or 1/s, 1/min), or a frequency shown in rad/s: by SI's rule the numbers are the same, but an
  // angular speed is 2π times the frequency of the turns, so the line says so
  function twoPiNote(value, shown) {
    try {
      const vd = dimsOf(value), sd = dimsOf(shown);
      if (Math.abs((vd[7] || 0) - (sd[7] || 0)) < 1e-9) return null;
      const t = noAngle(sd);
      if (!t.every((x, i) => i === 2 ? Math.abs(x + 1) < 1e-9 : Math.abs(x) < 1e-9)) return null;
      return Math.abs(sd[7] || 0) < 1e-9
        ? 'An angular speed shown as a frequency: the number is the same (rad counts as 1). Turns per second are this divided by 2π.'
        : 'A frequency shown as an angular speed: the number is the same (rad counts as 1). For turns per second, ω = 2π·f.';
    } catch (e) { return null; }
  }
  // SI treats the radian as dimensionless, so 1/s can be shown in rad/s and N·m·rad/s in W
  function angleFree(value, target) {
    try {
      const tu = math.unit(1, target), vd = dimsOf(value), td = tu.dimensions;
      const d = td[7] - vd[7];
      if (!d || !vd.every((x, i) => i === 7 || Math.abs(x - td[i]) < 1e-9)) return null;
      return math.multiply(value, math.pow(math.unit(1, 'rad'), d)).to(target);
    } catch (e) { return null; }
  }

  // A result in mixed units, like bar · mm², shown in the natural unit for what it is (a force in N),
  // with a prefix that gives a readable number. Units from one family (L/min, kg/m³) are left alone.
  const TIDY = { N: ['mN', 'N', 'kN', 'MN'], J: ['mJ', 'J', 'kJ', 'MJ', 'GJ'], W: ['mW', 'W', 'kW', 'MW'], Pa: ['Pa', 'kPa', 'MPa', 'GPa'],
    ohm: ['mohm', 'ohm', 'kohm', 'Mohm'], A: ['uA', 'mA', 'A', 'kA'], V: ['mV', 'V', 'kV'] };
  // Preferred units of the sheet (Preferred units at the top): a result with no unit of its own asked for is shown in
  // one of them when one is of the right kind; with several of a kind, the one that gives a readable number
  // Preferred units: one unit per kind of quantity (Area, Torque …), keyed by kindOf(…).key. A result with no unit of
  // its own asked for is shown in the unit of its kind, when there is one
  let PREFERRED = {};
  const cleanUnit = t => fixPowers(String(t || '').trim().replace(/\$/g, '').replace(/Ω/g, 'Omega').replace(/µ/g, 'u').replace(/·/g, '*'));
  function setPreferredUnits(map) {
    PREFERRED = {};
    if (Array.isArray(map)) { const m = {}; map.forEach(u => { const k = kindOf(u); if (k && !m[k.key]) m[k.key] = u; }); map = m; }
    Object.keys(map || {}).forEach(k => {
      const u = noAngleFactor(cleanUnit(perUnit(String(map[k] || ''))));
      if (!u) return;
      try { if (math.unit(1, u).value !== null) PREFERRED[k] = u; } catch (e) {}
    });
  }
  // A preferred unit with an angle as a factor of its own beside other units (m·rad/s, from a v = R·ω written down as
  // it came out) is the unit without it (m/s): the radian counts as a plain number. An angle that is all there is
  // above the line (rad/s, rpm, °) stays: that is how a rotation is told apart from a plain rate.
  function noAngleFactor(t) {
    try {
      const v = math.unit(1, t);
      const isAng = x => { const d = x.unit.base.dimensions; return Math.abs(d[7] || 0) > 1e-9 && d.every((y, i) => i === 7 || Math.abs(y) < 1e-9); };
      const ang = v.units.filter(isAng), rest = v.units.filter(x => !isAng(x));
      if (!ang.length || !rest.some(x => x.power > 0)) return t;
      const part = x => x.prefix.name + x.unit.name + (x.power === 1 ? '' : '^' + x.power);
      const out = rest.map(part).join('*');
      math.unit(1, out);
      return out;
    } catch (e) { return t; }
  }
  const capFirst = t => t.charAt(0).toUpperCase() + t.slice(1);
  // the kind of quantity of a value or a unit: { key, label }. A force times a length (or an energy per angle) is a
  // torque, apart from an energy; angles in it don't count (rpm and 1/s are both a frequency), unless it is only an angle
  function kindOf(v) {
    try {
      if (typeof v === 'string') { const t = cleanUnit(perUnit(v)); if (!t) return null; v = math.unit(1, t); }
      if (!math.isUnit(v)) return null;
      const d = v.dimensions.slice(), na = noAngle(d);
      if (isZeroDims(d)) return null;
      const r = x => Math.round(x * 1000) / 1000;
      if (isZeroDims(na)) return { key: 'D:' + d.map(r).join(','), label: 'Angle' };
      const nm = namedFor(na);
      const torque = !!nm && nm[0] === 'J' && ((d[7] || 0) < -1e-9 || v.units.some(x => x.unit.name === 'N' || x.unit.name === 'lbf'));
      if (torque) return { key: 'T:' + na.map(r).join(','), label: 'Torque' };
      return { key: 'D:' + na.map(r).join(','), label: nm ? capFirst(nm[1].replace(/^(an?|the)\s+/i, '')) : 'Quantity in ' + unitPretty(unitFromDims(na)) };
    } catch (e) { return null; }
  }
  // the dimensions without the angle (SI counts the radian as a plain number)
  const noAngle = d => d.map((x, i) => i === 7 ? 0 : x);
  // v in unit u, also across a radian (energy per revolution in N·m)
  function toUnit(v, u) { try { return v.to(u); } catch (e) { return angleFree(v, u); } }
  function pickReadable(v, list) {
    let pick = null, best = Infinity;
    list.forEach(u => {
      const w = toUnit(v, u); if (!w) return;
      const x = Math.abs(w.toNumber(u));
      // a number from 1 to 1000 is best; otherwise as close to it as can be
      const cost = x === 0 ? 0 : x >= 1 && x < 1000 ? 0 : x < 1 ? Math.log10(1 / x) : Math.log10(x / 1000) + 0.001;
      if (cost < best) { best = cost; pick = w; }
    });
    return pick;
  }
  function preferredFor(v) {
    if (!math.isUnit(v) || v.value === null) return null;
    const k = kindOf(v), u = k && PREFERRED[k.key];
    if (!u) return null;
    return toUnit(v, u);
  }
  const TORQUE = ['N*mm', 'N*m', 'kN*m', 'MN*m'];
  // 1/K, 1/(m*K): math.js reads these as the number 1 with a unit, which can't be converted to: K^-1, m^-1*K^-1
  function perUnit(t) {
    const m = /^\s*1\s*\/\s*(?:\(([^()]+)\)|([^()\/]+))\s*$/.exec(t);
    if (!m) return t;
    const parts = (m[1] || m[2]).trim().split(/\s*\*\s*|\s+/).filter(Boolean);
    return parts.map(p => { const q = /^(.+?)\^\(?(-?[\d.]+)\)?$/.exec(p); return q ? q[1] + '^' + (-parseFloat(q[2])) : p + '^-1'; }).join('*');
  }
  // a unit to a negative power keeps its own prefix (12·10⁻⁶ K⁻¹, not 12 MK⁻¹)
  function noPrefixGuess(v) {
    try {
      if (!math.isUnit(v) || v.value === null || v.fixPrefix || v.units.length !== 1 || v.units[0].power >= 0) return v;
      const u = v.units[0];
      return v.to(u.prefix.name + u.unit.name + '^' + u.power);
    } catch (e) { return v; }
  }
  // prefixes for an SI unit picked for a value whose units were unclear (a number from 1 to 1000 where it can)
  const SI_FAM = { m: ['mm', 'm', 'km'], 'm^2': ['mm^2', 'm^2'], 'm^3': ['mm^3', 'cm^3', 'm^3'], s: ['ms', 's'], kg: ['g', 'kg'] };
  // false when a value's units say what it is; otherwise the unit to show it in ('plain' when nothing is left):
  // two units of one kind (mm and m, s and min), or angles that cancel beside other units (cm³·rpm/rev)
  function unclearUnits(v) {
    const us = v.units;
    if (us.length < 2) return false;
    const isAng = x => { const d = x.unit.base.dimensions; return Math.abs(d[7] || 0) > 1e-9 && d.every((y, i) => i === 7 || Math.abs(y) < 1e-9); };
    const hasAng = x => Math.abs(x.unit.base.dimensions[7] || 0) > 1e-9;
    const key = x => x.unit.base.dimensions.map(y => Math.round(y * 1000)).join(',');
    const seen = new Map();
    let dup = false;
    us.forEach(x => { if (isAng(x)) return; const k = key(x); if (seen.has(k)) dup = true; else seen.set(k, x); });
    const angCancel = Math.abs(v.dimensions[7] || 0) < 1e-9 && us.some(hasAng) && us.some(x => !isAng(x));
    if (!dup && !angCancel) return false;
    if (angCancel && us.some(x => hasAng(x) && !isAng(x))) return 'named';   // (rpm: an angle inside; only its kind can say)
    // each kind of unit once, as it first comes (its powers added up); angles left out
    const pw = new Map();
    us.forEach(x => { if (isAng(x)) return; const k = key(x); const f = seen.get(k); pw.set(f, (pw.get(f) || 0) + x.power); });
    const parts = [...pw].filter(([, p]) => Math.abs(p) > 1e-9).map(([x, p]) => x.prefix.name + x.unit.name + (p === 1 ? '' : '^' + p));
    return parts.length ? parts.join('*') : 'plain';
  }
  function tidyUnit(v) {
    try {
      if (!math.isUnit(v) || v.value === null) return v;
      // the unit of its kind in Preferred units, also for a value written with units (E := 1 N*1 m =)
      const pref = preferredFor(v);
      if (pref) return pref;
      // only an angle left, to a power other than 1 or −1 (√(η·ω/p) with ω in rpm gives rad^0.5): a radian counts
      // as a plain number (SI), so this is a plain number
      const a0 = v.dimensions[7] || 0;
      if (Math.abs(a0) > 1e-9 && Math.abs(Math.abs(a0) - 1) > 1e-9 && isZeroDims(noAngle(v.dimensions))) return v.value;
      if (v.units.length < 2) return noPrefixGuess(v);
      // with an angle in it (cm³·bar/rev, N·m·rev/min): the same without the angle; an energy per angle is a torque
      const ang = v.dimensions[7] || 0;
      if (Math.abs(ang) > 1e-9) {
        const d = noAngle(v.dimensions), nm = namedFor(d);
        if (!nm || isZeroDims(d)) return v;
        if (nm[0] === 'J' && ang < 0) return pickReadable(v, TORQUE) || v;
        const fam = TIDY[nm[0]] || SI_FAM[nm[0]];
        return (fam ? pickReadable(v, fam) : toUnit(v, nm[0])) || v;
      }
      // units that don't say what it is (mm·m, L·s/min, km·min/h, cm³·rpm/rev): in SI, the named unit of its kind
      // when there is one (m², m³, m, m³/s), else with each kind of unit once (W·mm/(m·K) → W/K)
      const un = unclearUnits(v);
      if (un) {
        const nm0 = namedFor(v.dimensions);
        if (nm0) { const fam0 = TIDY[nm0[0]] || SI_FAM[nm0[0]]; return (fam0 ? pickReadable(v, fam0) : toUnit(v, nm0[0])) || v; }
        if (un === 'plain') return v.toSI().value;
        try { return v.to(un); } catch (e) { return v; }
      }
      const nm = namedFor(v.dimensions);
      const fam = nm && TIDY[nm[0]];
      if (!fam) return v;
      // a force times a length is a torque: N·m rather than calling it an energy (kept as written when it is in pound-force)
      if (nm[0] === 'J' && v.units.some(u => u.unit.name === 'lbf')) return v;
      if (nm[0] === 'J' && v.units.some(u => u.unit.name === 'N')) return pickReadable(v, TORQUE) || v;
      let pick = fam[0];
      for (const u of fam) { const x = Math.abs(v.to(u).toNumber()); if (x >= 1 || pick === fam[0] && x === 0) pick = u; if (x < 1000 && x >= 1) break; }
      if (Math.abs(v.toSI().toNumber()) === 0) pick = nm[0];
      return v.to(pick);
    } catch (e) { return v; }
  }
  function applyTarget(value, target, scope) {
    if (isRange(value)) { const m = math.matrix(rangeArr(value).map(x => applyTarget(x, target, scope))); if (isIter(value)) m._range = true; if (value._over) m._over = value._over; return m; }
    if (math.isMatrix(value) && target) return value.map(x => applyTarget(x, target, scope));
    if (!target) return tidyUnit(value);
    target = fixPowers(target.replace(/\$/g, '').replace(/Ω/g, 'Omega').replace(/µ/g, 'u'));
    // = (L/min): the brackets only say that all of it is the unit
    { const t = target.trim(); if (/^\(.*\)$/.test(t)) { let d = 0, whole = true; for (let i = 0; i < t.length; i++) { if (t[i] === '(') d++; else if (t[i] === ')') { d--; if (d === 0 && i < t.length - 1) { whole = false; break; } } } if (whole) target = t.slice(1, -1); } }
    // = % shows a plain number (or a ratio of like quantities, such as 3 kW / 4 kW) as a percentage
    if (/^(%|percent|pct|‰|permille)$/.test(target.trim())) {
      const per = /^(‰|permille)$/.test(target.trim()) ? 'permille' : 'percent';
      let n = value;
      if (math.isUnit(n)) {
        if (n.dimensions.every(x => Math.abs(x) < 1e-12) && n.value !== null) n = n.value;
        else throw new Error('Only a plain number, or a ratio of two quantities of the same kind, can be shown as a percentage. This is ' + quantityName(n.dimensions) + '.');
      }
      if (typeof n !== 'number') throw new Error('Only a plain number can be shown as a percentage.');
      return math.unit(n * (per === 'percent' ? 100 : 1000), per);
    }
    // = h min (or day h min, min s …) shows a time split up the everyday way: 1 h 30 min
    const tparts = target.trim().split(/\s+/);
    if (tparts.length > 1 && tparts.every(u => TIME_RANK[u] !== undefined)) {
      if (!math.isUnit(value) || !value.equalBase(math.unit('s'))) throw new Error('Only a time can be split into ' + tparts.join(' and ') + '.' + (math.isUnit(value) ? ' This is ' + quantityName(value.dimensions) + '.' : ''));
      const ord = tparts.slice().sort((a, b) => TIME_RANK[b] - TIME_RANK[a]);
      const t = value.toNumber('s');
      return { split: ord, secs: Math.abs(t), neg: t < 0 };
    }
    if (/^[-+\d.eE\s]+$/.test(target)) throw new Error('“' + target + '” isn’t a unit. To define a variable, use := instead of =.');
    target = perUnit(target);
    try { math.unit(target); } catch (e) {
      throw new Error('“' + target + '” isn’t a unit. To define a variable, use := instead of =.');
    }
    if (!math.isUnit(value)) {
      const af = angleFree(value, target);
      if (af) return af;
      throw mismatchError(value, target, scope) || new Error('The result has no units, so it can’t be shown in ' + target + '.');
    }
    try { return value.to(target); } catch (e) {
      const af = angleFree(value, target);
      if (af) return af;
      const me = mismatchError(value, target, scope);
      if (me) throw me;
      const simple = (value.format({ precision: 4 }).match(/^\S+\s+(.+)$/) || [, value.formatUnits()])[1];
      throw new Error('Can’t convert ' + simple + ' to ' + target + '. The dimensions differ: the result is in ' + simple + ', which isn’t the same kind of quantity as ' + target + '.');
    }
  }

  function isNeg(v) {
    try { return (typeof v === 'number' || math.isUnit(v)) && math.isNegative(v); } catch (e) { return false; }
  }

  // The expression with every variable replaced by its value, as TeX. Null if nothing to substitute.
  function substTex(node, scope, sig) {
    if (node.type === 'SymbolNode') return null;
    const vals = new Map();
    let k = 0;
    const forcedS = forcedUnits(node, scope), bvS = boundVars(node);
    const t = node.transform((n, path, parent) => {
      if (n.type !== 'SymbolNode' || !scope.has(n.name) || forcedS.has(n) || bvS.has(n.name)) return n;
      if (parent && parent.type === 'FunctionNode' && /^deriv(fn)?__$/.test(parent.fn.name) && path === 'args[0]') return n;   // the f of f′
      if (parent && parent.type === 'FunctionNode' && path === 'fn') return n;
      let v = scope.get(n.name);
      if (typeof v === 'function') return n;
      // in the unit it is shown in where it was worked out (43.2 L/min, not 43200 cm³/min)
      const sh = shownOf(scope).get(n.name);
      if (sh && math.isUnit(sh) && math.isUnit(v) && sh.equalBase(v)) { try { v = v.to(sh.formatUnits().replace(/\s+/g, ' ')); } catch (e) { v = sh; } }
      else if (math.isUnit(v) && v.units.length > 1 && !v.skipAutomaticSimplification) v = tidyUnit(v);
      let tx = valueTex(v, Math.max(sig, 6));
      const isBase = parent && parent.type === 'OperatorNode' && parent.fn === 'pow' && path === 'args[0]';
      const underMinus = parent && parent.type === 'OperatorNode' && parent.fn === 'unaryMinus';
      if (isNeg(v) || (isBase && (math.isUnit(v) || /\\times/.test(tx))) || (underMinus && math.isUnit(v))) {
        tx = '\\left(' + tx + '\\right)';
      }
      const name = 'zzsub' + (k++);
      vals.set(name, tx);
      return new math.SymbolNode(name);
    });
    if (!vals.size) return null;
    return tidy(t).toTex({
      implicit: 'show', parenthesis: 'keep',
      handler: (n, options) => {
        if (n.type === 'OperatorNode' && n.implicit && n.args.length === 2 && n.args[1].type === 'SymbolNode'
            && !vals.has(n.args[1].name) && (n.args[1].name[0] === '$' || isUnitName(n.args[1].name) || powerUnit(n.args[1].name))) {
          return n.args[0].toTex(options) + '\\,' + unitWordTex(n.args[1].name.replace(/^\$/, ''));
        }
        if (n.type === 'ConstantNode' && typeof n.value === 'string') return texText(n.value);
        if (n.type === 'FunctionNode' && n.fn && n.fn.name === 'ln' && n.args.length === 1) return '\\ln\\left(' + n.args[0].toTex(options) + '\\right)';
        if (n.type === 'AccessorNode' && wholeIndex(n)) return indexTex(n, options);
        if (n.type === 'FunctionNode' && n.fn && (/^(deriv__|derivfn__|pct__|transpose|absbar__|timesum__|diff|Sum|Prod)$/.test(n.fn.name) || (n.fn.name === 'integral' && n.args.length === 4) || matSymTex(n))) return specialTex(n, options, scope);
        // a function of the sheet's own, like F_ext(t): named like its variables, F with "ext" as a subscript
        if (n.type === 'FunctionNode' && n.fn && n.fn.type === 'SymbolNode' && typeof math[n.fn.name] !== 'function') return '{' + symTex(n.fn.name) + '}\\left(' + n.args.map(a => a.toTex(options)).join(',\\,') + '\\right)';
        if (n.type === 'FunctionNode' && n.fn && n.fn.type === 'SymbolNode' && UPRIGHT_FNS.test(n.fn.name) && !fnDefs.has(n.fn.name)) return '\\operatorname{' + n.fn.name + '}\\left(' + n.args.map(a => a.toTex(options)).join(',\\,') + '\\right)';
        if (n.type !== 'SymbolNode') return undefined;
        if (n.name[0] === '$') return unitWordTex(n.name.slice(1));
        if (vals.has(n.name)) return vals.get(n.name);
        if (isUnitName(n.name) || powerUnit(n.name)) return unitWordTex(n.name);
        if (n.name === 'pi') return cc('\\pi');
        return undefined;
      }
    });
  }

  // Splits "expr = unit" / "expr ?= unit". Returns { expr, show, subst, target }.
  function splitShow(str) {
    const ei = findEvalEq(str);
    if (ei < 0) return { expr: str.trim(), show: false, subst: false, target: '' };
    const subst = str[ei - 1] === '?';
    return { expr: str.slice(0, subst ? ei - 1 : ei).trim(), show: true, subst, target: str.slice(ei + 1).trim() };
  }

  function checkFailed(node, scope, failed) {
    if (!failed || !failed.size) return;
    node.traverse(n => {
      if (n.type === 'SymbolNode' && n.name[0] !== '$' && failed.has(n.name) && !scope.has(n.name)) {
        throw new Error('Uses ' + n.name + ', which has an error above.');
      }
    });
  }

  // Superscript powers and typographic operators, as typed on many keyboards: cm³, 2·x, a × b, a ÷ b, −3
  const SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-' };
  // ṁ, ẋ, V̇ (precomposed or with a combining dot) become mdot, xdot, Vdot
  const dotted = s => s.replace(/([A-Za-z])\u0307/g, '$1dot').replace(/[\u1E00-\u1EFF\u010A\u010B\u0116\u0117\u0120\u0121\u017B\u017C]/g, ch => { const d = ch.normalize('NFD'); return d.length === 2 && d[1] === '\u0307' ? d[0] + 'dot' : ch; });
  function normalizeTypography(text) {
    text = dotted(String(text)).replace(/€/g, ' EUR ').replace(/£/g, ' GBP ');
    return String(text)
      .replace(/[⁻]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, m => '^' + (m.length > 1 || m === '⁻' ? '(' + [...m].map(c => SUP[c]).join('') + ')' : SUP[m]))
      .replace(/\^\((\d)\)/g, '^$1')
      .replace(/[·×⋅]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-')
      // =? (the order worksheet tools users may type) is the same as ?=: show the result with the numbers put in
      .replace(/(^|[^:=<>!?])=\?(?![=?])/g, '$1?=')
      // °C, °F and the differences Δ°C, Δ°F as typed
      .replace(/Δ\s*°\s*([CF])(?![\w$])/g, 'Delta$1').replace(/°\s*([CF])(?![\w$])/g, 'deg$1').replace(/ΔC(?![\w$])/g, 'DeltaC')
      // "0bar" would read as a binary number; a number glued to a unit gets a space (exponents like 1e5 stay)
      .replace(/(^|[^\w$.])(\d+(?:\.\d*)?)(?=[A-Za-zµΩ°])(?![eE][-+]?\d)/g, '$1$2 ')
      // Ω with an optional prefix is the resistance unit: kΩ -> kOmega
      .replace(/(^|[^A-Za-z_$])((?:[yzafpnumcdhkMGTPEZY]|da|µ)?)Ω(?![\w$])/g, (m, pre, px) => pre + (px === 'µ' ? 'u' : px) + 'Omega');
  }
  const inDQuotes = (s, i) => { let n = 0; for (let k = 0; k < i; k++) if (s[k] === '"') n++; return n % 2 === 1; };
  // Greek letters as typed or pasted (ω, Δp, ρ_w) become the names the sheet uses (omega, Deltap, rho_w); letters
  // next to other letters are joined with $, as in Δ$x. Editors show the letters again.
  const GREEK_CH = 'αβγδεζηθικλμνξπρστυφχψωΓΔΘΛΞΠΣΥΦΨΩ';
  const NAME_OF_CH = { 'ϕ': 'phi', 'ϵ': 'epsilon', 'ϑ': 'theta' };
  [...GREEK_CH].forEach((c, i) => { NAME_OF_CH[c] = GREEK[i]; });
  function asciiNames(s) {
    s = String(s);
    if (!/[Ͱ-Ͽ]/.test(s)) return s;
    let out = '';
    const idc = ch => !!ch && /[A-Za-z0-9Ͱ-ϿÀ-ÖØ-öø-ɏ]/.test(ch);
    for (let i = 0; i < s.length; i++) {
      const c = s[i], name = NAME_OF_CH[c];
      if (!name || inDQuotes(s, i)) { out += c; continue; }
      const prevId = idc(s[i - 1]), nextId = idc(s[i + 1]);
      if (c === 'Δ' && nextId && !prevId) { out += 'Delta'; continue; }
      // A unit prefix right before Ω, as in kΩ or MΩ, is the prefixed resistance unit
      if (c === 'Ω' && !nextId) {
        const pm = out.match(/(^|[^A-Za-z_$])([yzafpnumcdhkMGTPEZY]|da|µ)$/);
        if (pm) { out = out.slice(0, out.length - pm[2].length) + (pm[2] === 'µ' ? 'u' : pm[2]) + 'Omega'; continue; }
      }
      out += (prevId ? '$' : '') + name + (nextId ? '$' : '');
    }
    return out;
  }
  // f'(x), f′(x), f''(x), f″(x): the derivative of a function. Worked out as deriv__(f, order, x)
  // A name with a prime and no bracket, like v := s', is the derivative as a function (derivfn__(s, order));
  // for a matrix, A' is still its transpose
  function primeCalls(s) {
    if (!/['′″‴]/.test(s)) return s;
    const order = pr => pr === '″' ? 2 : pr === '‴' ? 3 : pr.length;
    const s1 = s.replace(/([A-Za-zÀ-ÖØ-öø-ɏ][\w$À-ÖØ-öø-ɏ]*)\s*('{1,3}|′{1,3}|″|‴)\s*\(/g, (m, name, pr, i) =>
      inDQuotes(s, i) ? m : 'deriv__(' + name + ', ' + order(pr) + ', ');
    return s1.replace(/([A-Za-zÀ-ÖØ-öø-ɏ][\w$À-ÖØ-öø-ɏ]*)\s*('{1,3}|′{1,3}|″|‴)/g, (m, name, pr, i) =>
      inDQuotes(s1, i) ? m : 'derivfn__(' + name + ', ' + order(pr) + ')');
  }
  // % is always percent: 15% is 0.15, x/(a + b)% divides by that percentage. It applies to the number,
  // name or bracket just before it (written pct__(…) internally). A % with nothing before it, as in = %, is left alone.
  const percentSigns = s => postfixSign(s, '%', 'pct__');
  // ᵀ transposes's Ctrl+1: Aᵀ and (A*B)ᵀ become transpose(A) and transpose(A*B)
  const transposeSigns = s => postfixSign(s, 'ᵀ', 'transpose');
  // A sign written after what it applies to (a number, name or bracket) becomes a function call around that
  function postfixSign(s, sign, fn) {
    if (s.indexOf(sign) < 0) return s;
    let out = s;
    for (let i = out.length - 1; i >= 0; i--) {
      if (out[i] !== sign || inDQuotes(out, i)) continue;
      let e = i;
      while (e > 0 && /\s/.test(out[e - 1])) e--;
      let b = e;
      if (/[)\]]/.test(out[e - 1] || '')) {
        let d = 0;
        for (b = e - 1; b >= 0; b--) { const c = out[b]; if (c === ')' || c === ']') d++; else if ((c === '(' || c === '[') && --d === 0) break; }
        if (b < 0) continue;
        while (b > 0 && /[\w$À-ÖØ-öø-ɏ]/.test(out[b - 1])) b--;   // a function call, like sqrt(2)%
      } else while (b > 0 && /[\w.$À-ÖØ-öø-ɏ]/.test(out[b - 1])) b--;
      if (b === e) continue;
      out = out.slice(0, b) + fn + '(' + out.slice(b, e) + ')' + out.slice(i + 1);
      i = out.length;
    }
    return out;
  }
  // |x| bars, become absbar__(x). A bar opens where a value is expected (at the start, after an
  // operator, a bracket, a comma or another opening bar) and closes otherwise.
  function absBars(s) {
    if (s.indexOf('|') < 0) return s;
    let out = '', open = 0, q = false;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === '"') q = !q;
      if (c !== '|' || q) { out += c; continue; }
      const before = out.replace(/\s+$/, ''), last = before[before.length - 1];
      const opens = !before || /[-+*\/^=,;(\[:<>!]/.test(last) || /absbar__\($/.test(before);
      if (opens) { out += 'absbar__('; open++; }
      else if (open) { out += ')'; open--; }
      else { out += ' absbar__('; open++; }   // right after a value, as in 2|x|: times the size of x
    }
    if (open) return s;
    return out;
  }
  // u ⨯ v, the usual cross product (the palette's u×v; × itself is still multiplication), becomes cross(u, v). The
  // operands are the one thing right before and after it (a name, number, call, bracket or matrix, with an index,
  // power or ᵀ already written as calls); u ⨯ v ⨯ w is cross(cross(u, v), w).
  const CROSS = '\u2a2f';
  function crossSigns(s) {
    if (s.indexOf(CROSS) < 0) return s;
    const W = /[\w.$À-ÖØ-öø-ɏͰ-Ͽ]/;
    let out = s;
    for (let guard = 0; guard < 50; guard++) {
      let i = -1;
      for (let k = 0; k < out.length; k++) if (out[k] === CROSS && !inDQuotes(out, k)) { i = k; break; }
      if (i < 0) break;
      // left: back over brackets and a name before them (a call), or a name / number
      let e = i; while (e > 0 && /\s/.test(out[e - 1])) e--;
      let b = e;
      while (b > 0) {
        if (/[)\]]/.test(out[b - 1])) {
          let d = 0, k = b - 1;
          for (; k >= 0; k--) { const c = out[k]; if (c === ')' || c === ']') d++; else if ((c === '(' || c === '[') && --d === 0) break; }
          if (k < 0) break;
          b = k; while (b > 0 && W.test(out[b - 1])) b--;
          continue;
        }
        if (W.test(out[b - 1])) { while (b > 0 && W.test(out[b - 1])) b--; }
        break;
      }
      // right: a name or number, then brackets (a call or an index), then ^ and what it raises
      let j = i + 1; while (j < out.length && /\s/.test(out[j])) j++;
      const r0 = j;
      const group = () => { let d = 0; for (; j < out.length; j++) { const c = out[j]; if (c === '(' || c === '[') d++; else if ((c === ')' || c === ']') && --d === 0) { j++; return true; } } return false; };
      const operand = () => {
        if (out[j] === '-' || out[j] === '+') j++;
        while (j < out.length && W.test(out[j])) j++;
        while (j < out.length && /[(\[]/.test(out[j])) if (!group()) return false;
        if (out[j] === '^') { j++; return operand(); }
        return true;
      };
      if (b === e || !operand() || j === r0) { out = out.slice(0, i) + '*' + out.slice(i + 1); continue; }   // (nothing on one side: left to show the error)
      out = out.slice(0, b) + 'cross(' + out.slice(b, e) + ', ' + out.slice(r0, j) + ')' + out.slice(j);
    }
    return out;
  }
  // The text as calculated: typography, derivatives, transposes, |bars| and percent signs
  // A time written the everyday way, 1 h 30 min or 2 day 6 h or 3 min 20 s, is a sum: timesum__(1 h, 30 min), shown as typed
  const TIME_RANK = { ms: 0, s: 1, sec: 1, second: 1, seconds: 1, min: 2, mins: 2, minute: 2, minutes: 2, h: 3, hr: 3, hour: 3, hours: 3, day: 4, days: 4, week: 5, weeks: 5, wk: 5, month: 6, months: 6, year: 7, years: 7, yr: 7 };
  const TIME_W = Object.keys(TIME_RANK).sort((a, b) => b.length - a.length).join('|');
  const TIME_RE = new RegExp('(^|[^\\w.$])((?:\\d+(?:\\.\\d*)?|\\.\\d+)\\s*(?:' + TIME_W + ')(?:\\s+(?:\\d+(?:\\.\\d*)?|\\.\\d+)\\s*(?:' + TIME_W + '))+)(?![\\w$^(])', 'g');
  function timeSums(text) {
    if (!/\d\s*[a-z]+\s+\d/.test(text)) return text;
    return text.replace(TIME_RE, (all, pre, chain) => {
      const parts = chain.trim().split(/\s+(?=[\d.])/);
      const ranks = parts.map(p => TIME_RANK[p.replace(/^[\d.\s]+/, '')]);
      for (let i = 1; i < ranks.length; i++) if (!(ranks[i] < ranks[i - 1])) return all;   // largest first, as people write it
      return pre + 'timesum__(' + parts.join(', ') + ')';
    });
  }
  // The micro prefix written as the Greek letter: 5 μm, 3 µA, 10 μF, = μs (μ or the micro sign µ, before a unit)
  const MICRO_RE = /(^|[^A-Za-z_$\u0370-\u03ff])[µμ](?=(?:mol|Pa|Hz|bar|rad|Ohm|ohm|Omega|Wb|Nm|cal|m|A|s|g|L|l|F|H|V|W|N|J|C|T|K|S|Ω)(?![\w$\u0370-\u03ff]))/g;
  const microUnits = s => /[µμ]/.test(s) ? s.replace(MICRO_RE, '$1u') : s;
  // In an index, a colon on its own is the whole row or column (M[1, :], M[:, 2]); a:  runs to the end, :b from the start
  // (written all__, a:end and start__:b for math.js)
  function indexColons(s) {
    if (s.indexOf(':') < 0 || s.indexOf('[') < 0) return s;
    let out = '', q = false;
    const st = [];   // open brackets: true for an index (after a name or a closing bracket)
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === '"') q = !q;
      if (q) { out += c; continue; }
      if (c === '[') { st.push(/[\w$)\]À-ÖØ-öø-ɏͰ-Ͽ']\s*$/.test(out)); out += c; continue; }
      if (c === '(') { st.push(false); out += c; continue; }
      if (c === ']' || c === ')') { st.pop(); out += c; continue; }
      if (c === ':' && s[i + 1] !== '=' && st.length && st[st.length - 1]) {
        const before = out.replace(/\s+$/, ''), prev = before[before.length - 1];
        const rest = s.slice(i + 1).replace(/^\s+/, ''), nx = rest[0];
        const noStart = prev === '[' || prev === ',', noEnd = nx === ',' || nx === ']';
        if (noStart && noEnd) { out = before + (prev === ',' ? ' ' : '') + 'all__'; continue; }
        out += (noStart ? 'start__' : '') + ':' + (noEnd ? 'end' : '');
        continue;
      }
      out += c;
    }
    return out;
  }
  // ; as well as , around solve: a == b; solve, x (also ; solve; x) is a == b, solve, x
  const solveSemis = s => /;\s*solve\s*[,;]|,\s*solve\s*;/.test(s) ? s.replace(/[;,](\s*)solve(\s*)[;,]/, ',$1solve$2,') : s;
  const normEval = s => solveSemis(percentSigns(crossSigns(absBars(transposeSigns(primeCalls(asciiNames(timeSums(microUnits(indexColons(normalizeTypography(s)))))))))));

  // Position of a top-level "==" outside quotes, or -1
  // a side that is just 0 (or −0, (0), 0.0): zero in any unit — y'' + y == 0 needs no unit after the 0
  function isZeroLit(n) {
    while (n && (n.type === 'ParenthesisNode' || (n.type === 'OperatorNode' && (n.fn === 'unaryMinus' || n.fn === 'unaryPlus')))) n = n.type === 'ParenthesisNode' ? n.content : n.args[0];
    return !!n && n.type === 'ConstantNode' && Number(n.value) === 0;
  }
  // zero in the unit of a value (0 N for a force), or plain 0
  const zeroLike = (math, v) => { try { return math.isUnit(v) ? math.multiply(v, 0) : (v && typeof v === 'object' && v.isMatrix) ? math.multiply(v, 0) : 0; } catch (e) { return 0; } };
  function topLevelEqEq(line) {
    let q = false;
    for (let i = 0; i < line.length - 1; i++) {
      if (line[i] === '"') q = !q;
      if (!q && line[i] === '=' && line[i + 1] === '=' && line[i - 1] !== '=' && line[i + 2] !== '=') return i;
    }
    return -1;
  }
  // Typeset-only math: names are variables, except units written after a number (5 mm, 0 m/s)
  function symbolicTex(str, scope) {
    const node = math.parse(str);
    const names = new Set(), forced = forcedUnits(node, scope);
    node.traverse((n, path, parent) => {
      if (n.type !== 'SymbolNode' || (parent && parent.type === 'FunctionNode' && path === 'fn')) return;
      const afterNumber = forced.has(n) || (parent && parent.type === 'OperatorNode' && parent.implicit && parent.args[1] === n && parent.args[0].type === 'ConstantNode');
      if (!afterNumber && n.name[0] !== '$') names.add(n.name);
    });
    return exprTex(node, scope, names);
  }
  const EQ_SIGN = '\\mathrel{\\textcolor{#0f0e0d}{=}}';   // drawn bold by the page (class "eqb")
  function eqTex(line, scope) {
    const i = topLevelEqEq(line);
    const L = line.slice(0, i).trim(), R = line.slice(i + 2).trim();
    if (!L || !R) throw new Error('An equation needs something on both sides of the bold =.');
    return symbolicTex(L, scope) + ' ' + EQ_SIGN + ' ' + symbolicTex(R, scope);
  }
  // A note may hold math between { }: {F_ext =} shows a result, {a == b} an equation,
  // {x := 5 mm} defines a variable, and anything else is typeset as it is
  // {σ} or {sigma} alone in a text: the letter itself, in the text's font (beside the text the thin math italic looked faint)
  const loneGreek = n => { n = String(n).trim(); if (n.length === 1 && GREEK_CH.indexOf(n) >= 0) return n; const k = GREEK.indexOf(n); return k >= 0 ? GREEK_CH[k] : null; };
  // the formula each variable was defined by, per scope (F := m*g → F: m*g), for F ?=
  const DEFS = new WeakMap();
  const defsOf = scope => { let d = DEFS.get(scope); if (!d) { d = new Map(); DEFS.set(scope, d); } return d; };
  // how each variable was shown where it was worked out (= L/min, or the automatic unit), for ?= further on
  const SHOWN = new WeakMap();
  const shownOf = scope => { let d = SHOWN.get(scope); if (!d) { d = new Map(); SHOWN.set(scope, d); } return d; };
  function noteLine(text, scope, sig, failed, mark) {
    if (text.indexOf('{') < 0) return { kind: 'text', text };
    const parts = [];
    let nb = 0;
    let i = 0;
    while (i < text.length) {
      const a = text.indexOf('{', i);
      if (a < 0) { parts.push({ text: text.slice(i) }); break; }
      let depth = 0, b = -1;
      for (let k = a; k < text.length; k++) { if (text[k] === '{') depth++; else if (text[k] === '}' && --depth === 0) { b = k; break; } }
      if (b < 0) { parts.push({ text: text.slice(i) }); break; }
      if (a > i) parts.push({ text: text.slice(i, a) });
      // {p: 6 bar} defines, as : does in a math region
      let inner = normEval(text.slice(a + 1, b).trim()).replace(/^([A-Za-zÀ-ÖØ-öø-ɏ][\w$À-ÖØ-öø-ɏ]*(?:\s*\([^)]*\))?)\s*:(?!=)\s*/, '$1 := ');
      // {'name} or {'F/A}: shown as written, not worked out
      const asWritten = /^['’]/.test(inner);
      if (asWritten) inner = inner.replace(/^['’]\s*/, '');
      // {length in mm}: just the value, in that unit
      const inU = !asWritten && inner.indexOf('=') < 0 ? /^(.*\S)\s+in\s+([^\s].*)$/.exec(inner) : null;
      const valueOnly = (expr, unit) => {
        const r = evaluateLine(expr + ' = ' + (unit || ''), scope, sig, failed);
        if (r.kind === 'error') return { err: r.short || r.message, msg: r.message, tex: null };
        return r.valTex ? { tex: r.valTex, val: r.value } : { tex: r.tex || '', val: r.value };
      };
      try {
        if (!inner) parts.push({ text: '{}' });
        else if (asWritten && loneGreek(inner)) parts.push({ text: loneGreek(inner) });
        else if (asWritten) parts.push({ tex: topLevelEqEq(inner) > 0 && inner.indexOf(':=') < 0 ? eqTex(inner, scope) : symbolicTex(inner, scope) });
        else if (inU) parts.push(valueOnly(inU[1], inU[2]));
        else if (topLevelEqEq(inner) > 0 && inner.indexOf(':=') < 0) parts.push({ tex: eqTex(inner, scope) });
        else if (inner.indexOf(':=') < 0 && findEvalEq(inner) < 0) {
          const v = valueOnly(inner, '');
          // a name alone that has no value: say how to show the name itself ({'σ}), with a button that does it
          if (v.err && /^[A-Za-zͰ-ϿÀ-ÖØ-öø-ɏ][\wͰ-ϿÀ-ÖØ-öø-ɏ$]*$/.test(inner) && /isn’t defined/.test(v.msg || '')) {
            const shown = loneGreek(inner) || inner;
            v.msg = v.msg + ' To show the name ' + shown + ' itself in the text, not a value, put an apostrophe in front: {\'' + shown + '}.';
            v.fixText = (mark || '"') + text.slice(0, a + 1) + "'" + text.slice(a + 1);
            v.fixLabel = 'Show ' + shown + ' as written';
          }
          parts.push(v);
        }
        else if (inner.indexOf(':=') >= 0 || findEvalEq(inner) >= 0) {
          const r = evaluateLine(inner, scope, sig, failed);
          if (r.kind === 'error') parts.push({ err: r.short || r.message, msg: r.message, tex: r.tex || null });
          // a definition shown with = or ?= has its value apart from its formula
          else parts.push({ tex: r.kind === 'def' && r.valTex ? r.tex + ' = ' + r.valTex : r.tex || (r.lhsTex ? r.lhsTex + ' = ' + r.valTex : ''), val: r.value });
        } else parts.push({ tex: symbolicTex(inner, scope) });
      } catch (e) { parts.push({ err: cleanError(e.message) }); }
      // which {…} of the text this part is (the text editor's unit box finds its value by it)
      if (parts.length) parts[parts.length - 1].bi = nb;
      nb++;
      i = b + 1;
    }
    return { kind: 'text', text, parts };
  }

  /* ---------- Ranges: x := 0, 0.5 .. 10, range(a, b, step), linspace(a, b, n) ---------- */
  // A formula that uses a range is worked out for each of its values; inside sum(), max() and
  // the like the range is used as a whole
  const AGG = new Set(['sum', 'max', 'min', 'mean', 'median', 'std', 'variance', 'prod', 'size', 'length', 'count', 'diff', 'cumsum', 'sort', 'flatten']);
  // a column of values: shown as a column, with one unit after it
  const isRange = v => (math.isMatrix(v) && v.size().length === 1) || (Array.isArray(v) && v.length && v.every(x => !Array.isArray(x)));
  // a range proper (from range(), linspace() or a formula using one) is worked out value by value;
  // a vector typed as [1, 2, 3] is a vector, for dot(), cross(), norm() and matrix products
  const isIter = v => math.isMatrix(v) && v._range === true && v.size().length === 1;
  const asRange = m => { m._range = true; return m; };
  const rangeArr = v => math.isMatrix(v) ? v.toArray() : v;
  const MAX_RANGE = 10000;
  // Guards: a matrix of billions of elements, or a product of two huge matrices, would use up all memory or
  // freeze the app; past these sizes it is an error on that line instead
  const MAX_ELEMS = 1000000, MAX_WORK = 3e8, MAX_SQUARE = 1500;
  const tooBig = n => { throw new Error('That would make a matrix of ' + (n >= 1e9 ? (n / 1e9).toPrecision(3) + ' billion' : n >= 1e6 ? (n / 1e6).toPrecision(3) + ' million' : n) + ' elements; at most ' + MAX_ELEMS.toLocaleString('en') + ' (like 1000×1000) are allowed.'); };
  const matDims = v => math.isMatrix(v) ? v.size() : Array.isArray(v) ? math.size(v).valueOf() : [];
  const elemsOf = v => matDims(v).reduce((a, b) => a * b, 1);
  (function guardSizes() {
    const sizeArgs = args => {
      const a = args.filter(x => typeof x === 'number' || math.isMatrix(x) || Array.isArray(x) || (x && x.isBigNumber));
      if (!a.length) return 1;
      const nums = a.length === 1 && (math.isMatrix(a[0]) || Array.isArray(a[0])) ? math.flatten(math.isMatrix(a[0]) ? a[0].toArray() : a[0]) : a.filter(x => typeof x === 'number' || (x && x.isBigNumber));
      return nums.reduce((p, n) => p * Math.max(0, Math.abs(+n) || 0), 1);
    };
    const wrap = {};
    const keep = (name, check) => {
      const orig = math[name];
      if (typeof orig !== 'function') return;
      wrap[name] = function () { check([...arguments]); return orig.apply(null, arguments); };
    };
    const limit = n => { if (n > MAX_ELEMS) tooBig(n); };
    ['zeros', 'ones'].forEach(f => keep(f, args => limit(sizeArgs(args.filter(x => typeof x !== 'string')))));
    ['random', 'randomInt'].forEach(f => keep(f, args => { if (args[0] && (math.isMatrix(args[0]) || Array.isArray(args[0]))) limit(sizeArgs([args[0]])); }));
    keep('identity', args => { const n = args.filter(x => typeof x === 'number'); if (n.length === 1 && math.isMatrix(args[0]) === false && Array.isArray(args[0])) limit(sizeArgs([args[0]])); else limit(n.length ? (n.length === 1 ? n[0] * n[0] : n[0] * n[1]) : sizeArgs([args[0]])); });
    keep('reshape', args => limit(sizeArgs([args[1]])));
    keep('resize', args => limit(sizeArgs([args[1]])));
    keep('kron', args => limit(elemsOf(args[0]) * elemsOf(args[1])));
    keep('concat', args => limit(args.reduce((p, x) => p + (math.isMatrix(x) || Array.isArray(x) ? elemsOf(x) : 0), 0)));
    keep('range', args => { const n = args.filter(x => typeof x === 'number'); if (n.length >= 2) { const st = n[2] || 1; const c = Math.abs((n[1] - n[0]) / st); if (c > MAX_ELEMS) tooBig(Math.round(c)); } });
    keep('diag', args => { const v = args[0]; if (math.isMatrix(v) || Array.isArray(v)) { const d = matDims(v); if (d.length === 1 || d.includes(1)) limit(Math.pow(Math.max(...d), 2)); } });
    // heavy linear algebra: n×n with n past MAX_SQUARE takes minutes
    ['inv', 'det', 'lusolve', 'lup', 'qr', 'eigs', 'pinv', 'expm', 'sqrtm', 'schur'].forEach(f => keep(f, args => { const d = matDims(args[0]); if (d.length === 2 && Math.max(d[0], d[1]) > MAX_SQUARE) throw new Error(f + ' of a ' + d[0] + '×' + d[1] + ' matrix would take too long; at most ' + MAX_SQUARE + '×' + MAX_SQUARE + '.'); }));
    // a matrix product: rows × inner × columns steps
    keep('multiply', args => {
      if (args.length !== 2) return;
      const [A, B] = args, isM = x => math.isMatrix(x) || Array.isArray(x);
      if (!isM(A) || !isM(B)) { const M = isM(A) ? A : isM(B) ? B : null; if (M && elemsOf(M) > MAX_ELEMS) tooBig(elemsOf(M)); return; }
      const a = matDims(A), b = matDims(B);
      const work = (a[0] || 1) * (a[1] || 1) * (b.length > 1 ? b[1] : 1);
      if (work > MAX_WORK) throw new Error('That matrix product (' + a.join('×') + ' times ' + b.join('×') + ') would take too long.');
    });
    try { math.import(wrap, { override: true }); } catch (e) {}
  })();
  function makeRange(a, step, end) {
    const q = math.divide(math.subtract(end, a), step);
    if (typeof q !== 'number' || !isFinite(q)) throw new Error('The start, step and end of a range must be the same kind of quantity.');
    if (q < -1e-9) throw new Error('The range never reaches its end value: the step goes the wrong way.');
    const n = Math.floor(q + 1e-9) + 1;
    if (n > MAX_RANGE) throw new Error('That range has ' + n + ' values; at most ' + MAX_RANGE + ' are allowed.');
    const out = [];
    for (let i = 0; i < n; i++) out.push(i ? math.add(a, math.multiply(step, i)) : a);
    return asRange(math.matrix(out));
  }
  const unitStep = a => math.isUnit(a) ? math.unit(1, a.formatUnits()) : 1;
  const RANGE_FNS = {
    // the worksheet tools way of writing it
    rangeNext__: (a, b, end) => { const st = math.subtract(b, a); if (math.equal(st, math.multiply(st, 0))) throw new Error('The second value of a range must differ from the first: it sets the step.'); return makeRange(a, st, end); },
    rangeOne__: (a, end) => makeRange(a, math.larger(end, a) ? unitStep(a) : math.unaryMinus(unitStep(a)), end),
    range: (a, end, step) => { if (step === undefined) step = unitStep(a); if (math.equal(step, math.multiply(step, 0))) throw new Error('The step of a range can’t be zero.'); return makeRange(a, step, end); },
    rangeTo__: (a, end, step) => {
      // a unit written only at the end is the unit of them all: 0 to 10 step 1 bar, 0 to 10 bar
      const U = v => math.unit(1, v.formatUnits());
      if (step !== undefined && math.isUnit(step) && !math.isUnit(a) && !math.isUnit(end)) { a = math.multiply(a, U(step)); end = math.multiply(end, U(step)); }
      else if (math.isUnit(end) && !math.isUnit(a)) { a = math.multiply(a, U(end)); if (step !== undefined && !math.isUnit(step)) step = math.multiply(step, U(end)); }
      if (step === undefined) step = math.larger(end, a) ? unitStep(a) : math.unaryMinus(unitStep(a));
      if (math.equal(step, math.multiply(step, 0))) throw new Error('The step of a range can’t be zero.');
      return makeRange(a, step, end);
    },
    // (0 to 10 step 1)·bar: the whole range in a unit (see rangeMulRaw below)
    rangeMul__: (r, u) => asRange(math.multiply(r, u)),
    rangeIn__: (a, end, n) => {
      if (math.isUnit(end) && !math.isUnit(a)) a = math.multiply(a, math.unit(1, end.formatUnits()));
      if (!(typeof n === 'number' && Math.round(n) >= 2)) throw new Error('After “in” comes how many values the range has, a whole number of at least 2, like 0 to 10 in 21.');
      return RANGE_FNS.linspace(a, end, n);
    },
    linspace: (a, end, n) => {
      n = typeof n === 'number' ? Math.round(n) : NaN;
      if (!(n >= 2)) throw new Error('linspace(start, end, n) needs a whole number of values n of at least 2.');
      if (n > MAX_RANGE) throw new Error('At most ' + MAX_RANGE + ' values are allowed.');
      const st = math.divide(math.subtract(end, a), n - 1), out = [];
      for (let i = 0; i < n; i++) out.push(i === n - 1 ? end : math.add(a, math.multiply(st, i)));
      return asRange(math.matrix(out));
    }
  };
  try { math.import(RANGE_FNS, { override: true }); } catch (e) {}
  // A radian counts as a plain number (SI): a torque from P/n (J per radian, shown as N·m) adds to 1 N·m, and an
  // F from it to 1 N. Two values whose units differ only in an angle are added, subtracted and compared with the
  // angle left out. An angle with a plain number counts as its number in radians.
  (function angleAsNumber() {
    const dropAngle = u => { const k = u.dimensions[7]; return Math.abs(k) < 1e-12 ? u : math.multiply(u, math.pow(math.unit(1, 'rad'), -k)); };
    const onlyAngleDiffers = (a, b) => {
      if (!math.isUnit(a) || !math.isUnit(b)) return false;
      const da = a.dimensions, db = b.dimensions;
      if (Math.abs((da[7] || 0) - (db[7] || 0)) < 1e-12) return false;
      if (!da.every((x, i) => i === 7 || Math.abs(x - db[i]) < 1e-12)) return false;
      return !isZeroDims(noAngle(da.slice()));   // not a pure angle against a number
    };
    const wrap = {};
    // a value that is only an angle (rad, deg, rad² …), with a number
    const pureAngle = u => math.isUnit(u) && u.value !== null && Math.abs(u.dimensions[7] || 0) > 1e-9 && isZeroDims(noAngle(u.dimensions));
    const fracAngleOnly = u => { const k = u.dimensions[7] || 0; return u.value !== null && Math.abs(k) > 1e-9 && Math.abs(Math.abs(k) - 1) > 1e-9 && isZeroDims(noAngle(u.dimensions)); };
    ['add', 'subtract', 'larger', 'smaller', 'largerEq', 'smallerEq', 'equal', 'unequal', 'compare'].forEach(name => {
      const orig = math[name];
      if (typeof orig !== 'function') return;
      wrap[name] = math.typed(name, {
        'Unit, Unit': (a, b) => {
          if (!onlyAngleDiffers(a, b)) return orig(a, b);
          const r = orig(dropAngle(a), dropAngle(b));
          // a sum in the units of the side without an angle (811.69 N·m + 1 N·m in N·m, not J)
          const plain = Math.abs(a.dimensions[7]) < 1e-12 ? a : Math.abs(b.dimensions[7]) < 1e-12 ? b : null;
          if (math.isUnit(r) && plain && plain.units.length) { try { return r.to(plain.formatUnits()); } catch (e) { return r; } }
          return r;
        },
        // an angle against a plain number: the angle's number in radians (SI: 30 deg + 1 = 1.524)
        'Unit, number': (a, b) => orig(pureAngle(a) ? a.value : a, b),
        'number, Unit': (a, b) => orig(a, pureAngle(b) ? b.value : b),
        'any, any': (a, b) => orig(a, b)
      });
    });
    // where only a plain number makes sense (an exponent, exp, ln, log), an angle is its number in radians:
    // e^(μ·α), 2^(1 rad), ln(φ/1 rad)
    const pow0 = math.pow;
    wrap.pow = math.typed('pow', {
      'any, Unit': (a, b) => pow0(math.isUnit(a) && pureAngle(a) && pureAngle(b) ? a.value : a, pureAngle(b) ? b.value : b),
      'any, any': (a, b) => pow0(a, b)
    });
    ['exp', 'expm1', 'log10', 'log2', 'log1p'].forEach(name => {
      const orig = math[name];
      if (typeof orig !== 'function') return;
      wrap[name] = math.typed(name, { 'Unit': a => orig(pureAngle(a) ? a.value : a), 'any': a => orig(a) });
    });
    const log0 = math.log;
    if (typeof log0 === 'function') wrap.log = math.typed('log', {
      'Unit': a => log0(pureAngle(a) ? a.value : a),
      'Unit, any': (a, b) => log0(pureAngle(a) ? a.value : a, math.isUnit(b) && pureAngle(b) ? b.value : b),
      'any, Unit': (a, b) => log0(a, pureAngle(b) ? b.value : b),
      'any': a => log0(a), 'any, any': (a, b) => log0(a, b)
    });
    try { math.import(wrap, { override: true }); } catch (e) { dbg(e); }
  })();
  // (0 to 1 MPa step 50) kPa: the unit for all is given to the numbers without a unit of their own (not to a count of
  // values); the range is made from them. (Its parts are read as written, so 1 MPa keeps its unit.)
  try {
    const rangeMulRaw = function (args, _m, scope) {
      const inner = args[0], u = args[1].compile().evaluate(scope);
      const fn = inner && inner.type === 'FunctionNode' ? inner.fn.name : '';
      if (fn === 'rangeTo__' || fn === 'rangeIn__') {
        const vals = inner.args.map((a, i) => { const v = a.compile().evaluate(scope); return (fn === 'rangeIn__' && i === 2) || math.isUnit(v) ? v : math.multiply(v, u); });
        return RANGE_FNS[fn](...vals);
      }
      return asRange(math.multiply(inner.compile().evaluate(scope), u));
    };
    rangeMulRaw.rawArgs = true;
    math.import({ rangeMul__: rangeMulRaw }, { override: true });
  } catch (e) {}
  // dot, norm, cross and lsolve that also take quantities with units (math.js's own ones only take plain numbers),
  // and that treat a column [1; 2; 3] as the vector it is
  (function () {
    const flat = v => math.flatten(math.isMatrix(v) ? v.toArray() : v);
    const hasUnit = v => flat(v).some(x => math.isUnit(x));
    const sameBase = a => a.length && a.every(x => math.isUnit(x) && x.equalBase(a[0])) ? a[0].formatUnits() : null;
    // a vector: one dimension, or a matrix with one row or one column
    const shape = v => (math.isMatrix(v) ? v.size() : Array.isArray(v) ? math.size(v).valueOf() : []);
    const isVec = v => { const sz = shape(v); return sz.length === 1 || (sz.length === 2 && (sz[0] === 1 || sz[1] === 1)); };
    // math.js's lsolve only solves triangular systems; lusolve solves any square one's lsolve does
    const orig = { dot: math.dot, norm: math.norm, lsolve: math.lusolve, cross: math.cross };
    const dot = (u, v) => {
      if (!hasUnit(u) && !hasUnit(v)) return isVec(u) && isVec(v) ? orig.dot(flat(u), flat(v)) : orig.dot(u, v);
      const a = flat(u), b = flat(v);
      if (a.length !== b.length) throw new Error('dot needs two vectors of the same length (' + a.length + ' and ' + b.length + ').');
      return a.reduce((t, x, i) => t === null ? math.multiply(x, b[i]) : math.add(t, math.multiply(x, b[i])), null);
    };
    const norm = (v, p) => {
      if (isVec(v) && !hasUnit(v)) return p === undefined ? orig.norm(flat(v)) : orig.norm(flat(v), p);
      if (p !== undefined || !hasUnit(v)) return p === undefined ? orig.norm(v) : orig.norm(v, p);
      const a = flat(v);
      return math.sqrt(a.reduce((t, x) => t === null ? math.multiply(x, x) : math.add(t, math.multiply(x, x)), null));
    };
    // A · x = b with A and b each in one unit (or none): solved in numbers, the answer gets unit(b) / unit(A)
    // a singular matrix has no single solution: an error (lusolve would quietly pick one of many)
    const singular = M => {
      const a = (math.isMatrix(M) ? M.toArray() : M);
      if (!Array.isArray(a[0]) || a.length !== a[0].length) return false;
      const scale = a.reduce((p, row) => p * Math.max(1e-300, Math.hypot(...row.map(Number))), 1);
      return Math.abs(math.det(a)) <= 1e-12 * scale;
    };
    const lsolve = (A, b) => {
      const plainA = (math.isMatrix(A) ? A : math.matrix(A)).map(x => math.isUnit(x) ? x.value : x);
      if (singular(plainA)) throw new Error('The matrix is singular (its determinant is 0), so the equations don’t have one single solution.');
      if (!hasUnit(A) && !hasUnit(b)) return orig.lsolve(A, isVec(b) ? math.reshape(flat(b), [flat(b).length, 1]) : b);
      const fa = flat(A), fb = flat(b);
      const ua = hasUnit(A) ? sameBase(fa) : '', ub = hasUnit(b) ? sameBase(fb) : '';
      if (ua === null || ub === null) throw new Error('lsolve with units needs all of A in one kind of unit and all of b in one kind of unit.');
      const num = (M, u) => (math.isMatrix(M) ? M : math.matrix(M)).map(x => u ? x.toNumber(u) : x);
      const x = orig.lsolve(num(A, ua), num(b, ub));
      const unit = math.divide(ub ? math.unit(1, ub) : 1, ua ? math.unit(1, ua) : 1);
      return x.map(v => math.multiply(v, unit));
    };
    // the cross product keeps the shape of its first vector: two columns give a column
    const cross = (u, v) => {
      if (!isVec(u) || !isVec(v) || flat(u).length !== 3 || flat(v).length !== 3) return orig.cross(u, v);
      const r = orig.cross(flat(u), flat(v)), sz = shape(u);
      const out = sz.length === 2 ? (sz[1] === 1 ? r.map(x => [x]) : [r]) : r;
      return math.isMatrix(u) ? math.matrix(out) : out;
    };
    try { math.import({ dot, norm, lsolve, cross }, { override: true }); } catch (e) {}
  })();
  // Indexing: v[i] is the i-th value of a vector (a row, a column or a list), A[i, j] row i, column j.
  // Counting starts at ORIGIN, 0 unless the sheet defines ORIGIN := 1. A range of indices works too.
  const originOf = scope => {
    if (!scope || !scope.has('ORIGIN')) return 0;
    const o = scope.get('ORIGIN');
    if (typeof o !== 'number' || !Number.isInteger(o)) throw new Error('ORIGIN is the number the counting of indices starts at, like ORIGIN := 0 or ORIGIN := 1.');
    return o;
  };
  // the 0-based places one index stands for: a number, a range, a vector of indices, : (all), a:, :b, a:end
  function midxList(d, n, o, scope) {
    if (d.type === 'SymbolNode' && d.name === 'all__') return Array.from({ length: n }, (_, k) => k);
    const one = v => { if (typeof v !== 'number' || !Number.isInteger(v)) throw new Error('An index is a whole number, like v[' + o + '].'); return v - o; };
    if (d.type === 'RangeNode') {
      const fix = x => x.transform(y => y.type === 'SymbolNode' && (y.name === 'end' || y.name === 'start__') ? new math.ConstantNode(y.name === 'end' ? o + n - 1 : o) : y);
      const ev = x => fix(x).compile().evaluate(scope);
      const a = ev(d.start), b = ev(d.end), st = d.step ? ev(d.step) : 1, out = [];
      for (let v = a; st > 0 ? v <= b : v >= b; v += st) out.push(one(v));
      return out;
    }
    const v = evalNode(d, scope);
    if (isRange(v) || math.isMatrix(v) || Array.isArray(v)) return math.flatten(isRange(v) ? rangeArr(v) : math.isMatrix(v) ? v.toArray() : v).map(one);
    return [one(v)];
  }
  function midx__(args, mm, scope) {
    const m = args[0].compile().evaluate(scope), o = originOf(scope);
    if (!(math.isMatrix(m) || Array.isArray(m))) throw new Error('Only a vector or matrix can be indexed, like v[' + o + '].');
    const M = math.isMatrix(m) ? m : math.matrix(m), sz = M.size();
    const idx = (d, n, what) => {
      const one = v => {
        if (typeof v !== 'number' || !Number.isInteger(v)) throw new Error('An index is a whole number, like v[' + o + '].');
        if (v < o || v > o + n - 1) throw new Error('Index ' + v + ' is outside the ' + what + ', which runs from ' + o + ' to ' + (o + n - 1) + (o === 0 ? ' (counting from 0; ORIGIN := 1 counts from 1)' : ' (ORIGIN = ' + o + ')') + '.');
        return v - o;
      };
      // M[i, :] the whole row, v[a:] to the end, v[:b] from the start
      if (d.type === 'SymbolNode' && d.name === 'all__') return Array.from({ length: n }, (_, k) => k);
      if (d.type === 'RangeNode') {
        // (end is a keyword math.js won't take from the scope: it and start__ are put in as numbers)
        const fix = x => x.transform(y => y.type === 'SymbolNode' && (y.name === 'end' || y.name === 'start__') ? new math.ConstantNode(y.name === 'end' ? o + n - 1 : o) : y);
        const ev = x => fix(x).compile().evaluate(scope);
        const a = ev(d.start), b = ev(d.end), st = d.step ? ev(d.step) : 1, out = [];
        for (let v = a; st > 0 ? v <= b : v >= b; v += st) out.push(one(v));
        return out;
      }
      const v = d.compile().evaluate(scope);
      if (math.isMatrix(v) || Array.isArray(v)) return math.flatten(math.isMatrix(v) ? v.toArray() : v).map(one);
      return one(v);
    };
    const dims = args.slice(1);
    // a data table by names: steel["S355", "fy"] (row by its first column, column by its heading); a name held in a
    // variable works too (grade := "S355"); numbers count from ORIGIN as usual
    {
      const vals = dims.map(d => (d.type === 'RangeNode' || (d.type === 'SymbolNode' && d.name === 'all__')) ? undefined : d.compile().evaluate(scope));
      if (vals.some(v => typeof v === 'string')) {
        const T = tabOf(m);
        if (!T) throw new Error('Names in [ ] pick from a data table by row and column name, like steel["S355", "fy"]: ' + 'this isn’t a data table.');
        if (dims.length !== 2) throw new Error('A data table takes a row and a column: steel["S355", "fy"] (or numbers from ' + o + ').');
        return tabCell(T, tabRow(T, vals[0], o), tabCol(T, vals[1], o));
      }
    }
    let at;
    if (dims.length === 1) {
      // a vector: one index, whichever way it stands
      const n = sz.length === 1 ? sz[0] : sz[0] === 1 ? sz[1] : sz[1] === 1 ? sz[0] : -1;
      if (n < 0) throw new Error('A matrix takes two indices, row and column, like A[' + o + ', ' + (o + 1) + '].');
      const k = idx(dims[0], n, 'vector');
      at = sz.length === 1 ? [k] : sz[0] === 1 && sz[1] !== 1 ? [0, k] : [k, 0];
    } else if (dims.length === 2 && sz.length === 2) at = [idx(dims[0], sz[0], 'rows'), idx(dims[1], sz[1], 'columns')];
    else throw new Error('A vector takes one index and a matrix two, like v[' + o + '] or A[' + o + ', ' + o + '].');
    const r = M.subset(math.index(...at));
    return Array.isArray(m) && math.isMatrix(r) ? r.toArray() : r;
  }
  midx__.rawArgs = true;
  try { math.import({ midx__ }, { override: true }); } catch (e) {}
  // the transpose of a row [1, 2, 3] is the column [1; 2; 3] (math.js leaves a one-dimensional vector as it is)
  (function () {
    const origT = math.transpose;
    const transpose = x => {
      if (math.isMatrix(x) && x.size().length === 1 && !x._range) return math.matrix(x.toArray().map(v => [v]));
      if (Array.isArray(x) && x.length && x.every(v => !Array.isArray(v))) return x.map(v => [v]);
      return origT(x);
    };
    try { math.import({ transpose }, { override: true }); } catch (e) {}
  })();
  // Matrix tools: rows, cols, augment, stack, submatrix, eigenvals, eigenvecs
  (function () {
    const arr = v => (math.isMatrix(v) ? v.toArray() : v);
    const as2 = (v, fn) => { const a = arr(v); if (!Array.isArray(a) || !a.length) throw new Error(fn + ' takes a vector or a matrix, like ' + fn + '(A).'); return Array.isArray(a[0]) ? a : [a]; };
    const same = (src, a) => (math.isMatrix(src) ? math.matrix(a) : a);
    const rows = v => as2(v, 'rows').length;
    const cols = v => as2(v, 'cols')[0].length;
    const augment = (...ms) => { if (ms.length < 2) throw new Error('augment puts two or more matrices side by side: augment(A, b).'); const a = ms.map(m => as2(m, 'augment')); if (a.some(m => m.length !== a[0].length)) throw new Error('augment puts matrices side by side, so they need the same number of rows (here ' + a.map(m => m.length).join(', ') + ').'); return same(ms[0], a[0].map((_, i) => [].concat(...a.map(m => m[i])))); };
    const stack = (...ms) => { if (ms.length < 2) throw new Error('stack puts two or more matrices one above the other: stack(A, B).'); const a = ms.map(m => as2(m, 'stack')); if (a.some(m => m[0].length !== a[0][0].length)) throw new Error('stack puts matrices one above the other, so they need the same number of columns (here ' + a.map(m => m[0].length).join(', ') + ').'); return same(ms[0], [].concat(...a)); };
    const square = (A, fn) => { const a = as2(A, fn); if (a.length !== a[0].length) throw new Error(fn + ' needs a square matrix; this one is ' + a.length + '×' + a[0].length + '.'); if (math.flatten(a).some(x => math.isUnit(x))) throw new Error(fn + ' works on plain numbers; take the units out first, like A/(1 N/m).'); return a; };
    const eigPairs = A => { const r = math.eigs(math.matrix(A)); const vals = math.flatten(arr(r.values)); const vecs = r.eigenvectors ? r.eigenvectors.map(p => math.flatten(arr(p.vector))) : null; return vals.map((v, i) => ({ v, vec: vecs ? vecs[i] : null })).sort((p, q) => (typeof p.v === 'number' && typeof q.v === 'number' ? p.v - q.v : 0)); };
    const eigenvals = A => { const p = eigPairs(square(A, 'eigenvals')); return same(A, p.map(x => [x.v])); };
    const eigenvecs = A => { const p = eigPairs(square(A, 'eigenvecs')); if (p.some(x => !x.vec)) throw new Error('eigenvecs couldn’t find the eigenvectors of this matrix.'); const unit = p.map(x => { const n = Math.hypot(...x.vec.map(Number)); const v = x.vec.map(c => c / n); const k = v.find(c => Math.abs(c) > 1e-12); return k < 0 ? v.map(c => -c) : v; }); return same(A, unit[0].map((_, i) => unit.map(v => v[i]))); };
    try { math.import({ rows, cols, augment, stack, eigenvals, eigenvecs }, { override: true }); } catch (e) {}
  })();
  function submatrix(args, mm, scope) {
    if (args.length !== 5) throw new Error('submatrix takes the matrix, the first and last row, and the first and last column: submatrix(A, 0, 1, 0, 1).');
    const m = args[0].compile().evaluate(scope), o = originOf(scope);
    if (!(math.isMatrix(m) || Array.isArray(m))) throw new Error('submatrix takes a matrix first, like submatrix(A, 0, 1, 0, 1).');
    const a0 = math.isMatrix(m) ? m.toArray() : m, a = Array.isArray(a0[0]) ? a0 : [a0];
    const ix = args.slice(1).map(n => n.compile().evaluate(scope));
    if (ix.some(v => typeof v !== 'number' || !Number.isInteger(v))) throw new Error('The rows and columns of submatrix are whole numbers.');
    const [ir, jr, ic, jc] = ix.map(v => v - o);
    if (ir < 0 || jr >= a.length || ir > jr) throw new Error('The rows ' + ix[0] + ' to ' + ix[1] + ' aren’t in the matrix, whose rows run from ' + o + ' to ' + (o + a.length - 1) + '.');
    if (ic < 0 || jc >= a[0].length || ic > jc) throw new Error('The columns ' + ix[2] + ' to ' + ix[3] + ' aren’t in the matrix, whose columns run from ' + o + ' to ' + (o + a[0].length - 1) + '.');
    const r = a.slice(ir, jr + 1).map(row => row.slice(ic, jc + 1));
    return math.isMatrix(m) ? math.matrix(r) : r;
  }
  submatrix.rawArgs = true;
  try { math.import({ submatrix }, { override: true }); } catch (e) {}
  const vecIndex = node => node.transform(n => (n.type === 'AccessorNode' && n.index && !n.index.isObjectProperty())
    ? new math.FunctionNode('midx__', [n.object].concat(n.index.dimensions)) : n);
  // |x|: the size of a number or quantity, the length of a vector, the determinant of a square matrix
  const absbar__ = x => {
    if (!(math.isMatrix(x) || Array.isArray(x))) return math.abs(x);
    const sz = math.isMatrix(x) ? x.size() : math.size(x).valueOf();
    if (sz.length === 1 || sz[0] === 1 || sz[1] === 1) return math.norm(x);
    if (sz[0] === sz[1]) return math.det(x);
    throw new Error('|A| is the determinant of a square matrix, or the length of a vector; this matrix is ' + sz[0] + '×' + sz[1] + '.');
  };
  // v·w for two vectors standing the same way is their dot product; a row times a column gives a number
  const mulPlain = math.multiply;
  const vecShape = v => { const sz = math.isMatrix(v) ? v.size() : Array.isArray(v) ? math.size(v).valueOf() : null; return sz && (sz.length === 1 ? 'list' : sz.length === 2 && sz[1] === 1 ? 'col' : sz.length === 2 && sz[0] === 1 ? 'row' : null); };
  const vecLen = v => math.flatten(math.isMatrix(v) ? v.toArray() : v).length;
  const multiply = math.typed('multiply', {
    'any, any': (a, b) => {
      const sa = vecShape(a), sb = vecShape(b);
      if (sa && sb && vecLen(a) === vecLen(b) && vecLen(a) > 1 && ((sa === sb && sa !== 'list') || (sa === 'row' && sb === 'col'))) {
        const fl = v => math.flatten(math.isMatrix(v) ? v.toArray() : v);
        return math.dot(fl(a), fl(b));
      }
      return mulPlain(a, b);
    },
    'any, any, ...any': (a, b, rest) => rest.reduce((acc, x) => multiply(acc, x), multiply(a, b))
  });
  try { math.import({ absbar__, multiply }, { override: true }); } catch (e) {}
  try { math.import({ timesum__: (...a) => a.reduce((x, y) => math.add(x, y)) }, { override: true }); } catch (e) {}
  // ln(x): the natural logarithm, as written in textbooks (log(x) still means the same)
  try { math.import({ ln: x => math.log(x) }, { override: true }); } catch (e) {}
  // "a to b step s", "a to b in n" and "a to b": a range in words; "a, b .. c" and "a .. c": the worksheet tools way.
  // Written as a whole expression, they become function calls.
  function topLevelWord(expr, word) {
    const re = new RegExp('\\s' + word + '\\s', 'g');
    let m;
    while ((m = re.exec(expr))) {
      const before = expr.slice(0, m.index);
      let depth = 0; for (const c of before) { if ('([{'.includes(c)) depth++; else if (')]}'.includes(c)) depth--; }
      if (!depth && (before.split('"').length % 2)) return m.index;
    }
    return -1;
  }
  function rangeWords(expr) {
    // (a range still being typed has empty boxes: "to step" with nothing around the words)
    expr = ' ' + expr + ' ';
    const t = topLevelWord(expr, 'to');
    if (t < 0) return null;
    const a = expr.slice(0, t).trim();
    let rest = expr.slice(t + 4), kind = '', third = '';
    const st = topLevelWord(' ' + rest, 'step'), inn = topLevelWord(' ' + rest, 'in');
    const at = st >= 0 ? st : inn;
    if (at >= 0) { kind = st >= 0 ? 'step' : 'in'; third = (' ' + rest).slice(at + kind.length + 2).trim(); rest = (' ' + rest).slice(0, at); }
    const b = rest.trim();
    if (!a || !b || (kind && !third)) throw new Error('Fill in every box of the range: start to end step s (like 0 to 10 step 0.5), or start to end with n values (like 0 to 10 with 21 values).');
    return kind === 'in' ? 'rangeIn__(' + a + ', ' + b + ', ' + third + ')' : 'rangeTo__(' + a + ', ' + b + (kind ? ', ' + third : '') + ')';
  }
  function rangeSyntax(expr) {
    // (0 to 10 step 1)·bar or (0 to 10) bar: a range in words in brackets, then a unit for all of it
    const pm = /^\s*\((.*)\)\s*\*?\s*([A-Za-zµΩ°$][\w$µΩ°]*(?:\s*[\/*^]\s*[\w$µΩ°.]+)*)\s*$/.exec(expr);
    if (pm && (() => { let d = 0; for (const c of pm[1]) { if ('([{'.includes(c)) d++; else if (')]}'.includes(c) && --d < 0) return false; } return !d; })() && topLevelWord(pm[1], 'to') >= 0 && isUnitName(pm[2].split(/[\/*^\s]/)[0].replace(/^\$/, ''))) {
      const inner = rangeWords(pm[1]);
      if (inner) return 'rangeMul__(' + inner + ', 1 ' + pm[2] + ')';
    }
    const w = rangeWords(expr);
    if (w) return w;
    const i = expr.indexOf('..');
    if (i < 0 || /\.\.\./.test(expr)) return expr;
    const left = expr.slice(0, i), end = expr.slice(i + 2).trim();
    if (!left.trim() || !end) throw new Error('A range is written start .. end, or start, next .. end, like 0, 0.5 .. 10.');
    let depth = 0, comma = -1;
    for (let k = 0; k < left.length; k++) { const c = left[k]; if (c === '(' || c === '[') depth++; else if (c === ')' || c === ']') depth--; else if (c === ',' && !depth) comma = k; }
    return comma >= 0 ? 'rangeNext__(' + left.slice(0, comma).trim() + ', ' + left.slice(comma + 1).trim() + ', ' + end + ')' : 'rangeOne__(' + left.trim() + ', ' + end + ')';
  }
  // Typesetting: the worksheet tools range calls show writes them; ranges in words and range()/linspace()
  // show start … end with the step or the number of values, and the other one, worked out, in grey
  const RANGE_GREY = '#7d8580';
  function texOf(node, scope, wholeVals) {
    if (node.type === 'FunctionNode' && node.fn.name === 'rangeMul__' && node.args.length === 2) {
      const u = node.args[1];
      const ut = u.type === 'OperatorNode' && u.args && u.args[0] && u.args[0].type === 'ConstantNode' && +u.args[0].value === 1 ? exprTex(u.args[1], scope) : exprTex(u, scope);
      // (the step and the count shown are those of the whole range, unit included)
      let whole; try { whole = rangeArr(evalNode(node, scope)); } catch (e) { whole = null; }
      return '\\left(' + texOf(node.args[0], scope, whole) + '\\right)\\,' + ut;
    }
    if (node.type === 'FunctionNode' && (node.fn.name === 'rangeNext__' || node.fn.name === 'rangeOne__')) {
      const a = node.args.map(x => exprTex(x, scope));
      return (a.length === 3 ? a[0] + ',\\, ' + a[1] : a[0]) + ' \\,..\\, ' + a[a.length - 1];
    }
    const fn = node.type === 'FunctionNode' ? node.fn.name : '';
    if (['rangeTo__', 'range', 'rangeIn__', 'linspace'].includes(fn) && node.args.length >= 2) {
      const a = node.args.map(x => exprTex(x, scope));
      const byCount = fn === 'rangeIn__' || fn === 'linspace';
      let vals = null;
      if (wholeVals !== undefined) vals = wholeVals; else try { vals = rangeArr(evalNode(node, scope)); } catch (e) {}
      const grey = t => '\\;\\textcolor{' + RANGE_GREY + '}{' + t + '}';
      const word = t => '\\text{' + t + '}';
      let out = a[0] + ' \\;\\ldots\\; ' + a[1];
      const n = vals ? vals.length : null;
      const step = vals && vals.length > 1 ? math.subtract(vals[1], vals[0]) : null;
      const stepTex = step !== null ? valueTex(step, 4) : null;
      if (byCount) {
        out += ',\\quad ' + (a[2] || '') + word('\\ values');
        if (stepTex) out += grey('(' + word('step ') + stepTex + ')');
      } else {
        if (a[2]) { out += ',\\quad ' + word('step ') + a[2]; if (n) out += grey('(' + n + word(' values') + ')'); }
        else if (stepTex && n) out += grey('(' + word('step ') + stepTex + ',\\ ' + n + word(' values') + ')');
      }
      return out;
    }
    return exprTex(node, scope);
  }
  // The ranges a formula uses outside sum(), max() and the like
  function freeRanges(node, scope) {
    const free = new Set();
    (function walk(n, inAgg) {
      if (n.type === 'SymbolNode') { if (!inAgg && scope.has(n.name) && isIter(scope.get(n.name))) free.add(n.name); return; }
      const agg = n.type === 'FunctionNode' && AGG.has(n.fn.name);
      // in v[i] the vector (or range) v is used as a whole; only its index can be a range worked out value by value
      const ix = n.type === 'FunctionNode' && n.fn.name === 'midx__';
      n.forEach((c, path) => { if (!(n.type === 'FunctionNode' && path === 'fn')) walk(c, inAgg || agg || (ix && path === 'args[0]')); });
    })(node, false);
    return free;
  }
  function evalNode(node, scope) {
    const prepared = prepare(node, scope);
    const free = freeRanges(prepared, scope);
    if (!free.size) return mergeUnits(absTemp(prepared.evaluate(scope)));
    const names = [...free], arrs = names.map(n => rangeArr(scope.get(n)));
    const N = arrs[0].length;
    arrs.forEach((a, k) => { if (a.length !== N) throw new Error('The ranges ' + names[0] + ' and ' + names[k] + ' have different numbers of values (' + N + ' and ' + a.length + '), so they can’t be combined value by value.'); });
    const renamed = (function rn(n, inAgg) {
      if (n.type === 'SymbolNode') return !inAgg && free.has(n.name) ? new math.SymbolNode('it__' + n.name) : n;
      const agg = n.type === 'FunctionNode' && AGG.has(n.fn.name);
      const ix = n.type === 'FunctionNode' && n.fn.name === 'midx__';
      return n.map((c, path) => (n.type === 'FunctionNode' && path === 'fn') ? c : rn(c, inAgg || agg || (ix && path === 'args[0]')));
    })(prepared, false);
    const code = renamed.compile(), work = new Map(scope), out = [];
    for (let i = 0; i < N; i++) {
      names.forEach((n, k) => work.set('it__' + n, arrs[k][i]));
      const v = code.evaluate(work);
      if (math.isMatrix(v) || Array.isArray(v)) throw new Error('Each value of the range must give a single result here.');
      out.push(absTemp(v));
    }
    const res = asRange(math.matrix(out));
    // which range it was worked out over (for the table view: that range in the first column)
    if (names.length === 1) res._over = { name: names[0], vals: arrs[0] };
    return res;
  }

  // v[i] := formula (the usual v_i :=): a vector made value by value, i a range of indices or one index; A[i, j] := … a matrix.
  // An existing vector keeps the values not set here; gaps are filled with 0.
  function elementDef(name, idxText, rhs, scope, sig, failed, st) {
    const sp = splitShow(rhs);
    if (!sp.expr) throw new Error('Nothing to the right of :=');
    const o = originOf(scope);
    const idxNodes = math.parse('f__(' + rangeSyntax(idxText) + ')').args;
    if (idxNodes.length > 2) throw new Error('A vector takes one index and a matrix two, like v[i] := … or A[i, j] := ….');
    const isWhole = n => (n.type === 'SymbolNode' && n.name === 'all__') || (n.type === 'RangeNode' && [n.start, n.end].some(x => x.type === 'SymbolNode' && /^(end|start__)$/.test(x.name)));
    const idxVals = idxNodes.map(n => {
      if (idxNodes.some(isWhole)) return null;   // (worked out below, against the size of the vector or matrix)
      const v = evalNode(n, scope);
      const a = isRange(v) ? rangeArr(v) : [v];
      a.forEach(k => { if (typeof k !== 'number' || !Number.isInteger(k) || k < o) throw new Error('An index is a whole number from ' + o + ' up, like v[' + o + '] or a range i := ' + o + ' to 5.'); });
      if (a.length > MAX_RANGE) throw new Error('At most ' + MAX_RANGE + ' values are allowed.');
      return a;
    });
    const idxNames = idxNodes.map(n => n.type === 'SymbolNode' ? n.name : null);
    if (idxVals[0]) {
      // M[100000, 100000] := 1 would make a matrix of ten billion elements
      const top = a => a ? Math.max(...a) - o + 1 : 1;
      const old1 = scope.has(name) ? scope.get(name) : null, d1 = old1 ? matDims(old1) : [];
      const n = Math.max(top(idxVals[0]), d1[0] || 0) * (idxVals[1] ? Math.max(top(idxVals[1]), d1[1] || 0) : 1);
      if (n > MAX_ELEMS) tooBig(n);
    }
    const node = math.parse(rangeSyntax(sp.expr));
    st.node = node;
    checkFailed(node, scope, failed);
    // M[:, j] := …, M[i, :] := …, v[a:] := …: a whole row, column or stretch of an existing vector or matrix at once
    if (idxNodes.some(isWhole)) {
      const old0 = scope.has(name) ? scope.get(name) : null;
      if (!old0 || !(math.isMatrix(old0) || Array.isArray(old0))) throw new Error(name + ' must be a vector or matrix above this line for ' + name + '[:] := … (a colon means all of its rows or columns).');
      const M0 = math.clone(math.isMatrix(old0) ? old0.toArray() : old0);
      const col = !Array.isArray(M0[0]);
      const M = col ? M0.map(x => [x]) : M0, nr = M.length, nc = M[0].length;
      const isVec = nr === 1 || nc === 1;
      if (isVec !== (idxNodes.length === 1)) throw new Error('A vector takes one index and a matrix two, like v[:] := … or A[:, ' + o + '] := ….');
      const list = (n, len) => {
        const v = midxList(n, len, o, scope);
        v.forEach(k => { if (k < 0 || k >= len) throw new Error('Index ' + (k + o) + ' is outside ' + name + ', whose indices run from ' + o + ' to ' + (o + len - 1) + '.'); });
        return v;
      };
      let R, C;
      if (isVec) { const L = list(idxNodes[0], nr * nc); if (nr === 1) { R = [0]; C = L; } else { R = L; C = [0]; } }
      else { R = list(idxNodes[0], nr); C = list(idxNodes[1], nc); }
      const v = evalNode(node, scope);
      const vals = (math.isMatrix(v) || Array.isArray(v)) ? math.flatten(math.isMatrix(v) ? v.toArray() : v) : null;
      if (vals && vals.length !== R.length * C.length) throw new Error('The right side has ' + vals.length + ' values, but ' + R.length * C.length + ' places are chosen in ' + name + '.');
      let k = 0;
      R.forEach(i => C.forEach(j => { M[i][j] = vals ? vals[k++] : v; }));
      const value = math.matrix(M);
      scope.set(name, value);
      if (failed) failed.delete(name);
      const lt = texOf(math.parse(name + '[' + idxText + ']'), scope);
      let valTex = null;
      if (sp.show) valTex = valueTex(applyTarget(value, sp.target, scope), sig);
      return { kind: 'def', name, tex: lt + ' \\coloneqq ' + texOf(node, scope), valTex, value, unitVars: [] };
    }
    const two = idxNodes.length === 2;
    const old = scope.has(name) ? scope.get(name) : null;
    let A = old && (math.isMatrix(old) || Array.isArray(old)) ? math.clone(math.isMatrix(old) ? old.toArray() : old) : [];
    if (!two && A.length && Array.isArray(A[0])) A = A.every(r => r.length === 1) ? A.map(r => r[0]) : (A.length === 1 ? A[0] : []);
    if (two && A.length && !Array.isArray(A[0])) A = A.map(x => [x]);
    const work = new Map(scope);
    const valueAt = (k, l) => {
      if (idxNames[0]) work.set(idxNames[0], k);
      if (two && idxNames[1]) work.set(idxNames[1], l);
      const v = evalNode(node, work);
      if (math.isMatrix(v) || Array.isArray(v)) throw new Error('Each value of ' + name + '[…] must be a single number or quantity here.');
      return v;
    };
    idxVals[0].forEach(k => {
      if (!two) { while (A.length < k - o) A.push(0); A[k - o] = valueAt(k); return; }
      idxVals[1].forEach(l => {
        while (A.length <= k - o) A.push([]);
        A[k - o][l - o] = valueAt(k, l);
      });
    });
    if (two) {
      const w = Math.max(...A.map(r => r.length));
      A = A.map(r => { const q = r.slice(); for (let j = 0; j < w; j++) if (q[j] === undefined) q[j] = 0; return q; });
    }
    // a vector made value by value is a column
    const value = math.matrix(two ? A : A.map(v => [v]));
    scope.set(name, value);
    if (failed) failed.delete(name);
    const lt = '{' + symTex(name) + '}_{' + idxNodes.map(n => texOf(n, scope)).join(',') + '}';
    const tex = lt + ' \\coloneqq ' + texOf(node, work);
    let valTex = null;
    if (sp.show) valTex = valueTex(applyTarget(value, sp.target, scope), sig);
    return { kind: 'def', name, tex, valTex, value, unitVars: [] };
  }

  function evaluateLine(raw, scope, sig, failed) {
    const t0 = String(raw).trim();
    const line = (t0[0] === '"' || t0[0] === '#') ? t0 : normEval(t0);
    if (!line) return { kind: 'empty' };
    if (line[0] === '"' || line[0] === '#') return noteLine(line.slice(1).trim(), scope, sig, failed, line[0]);
    // an empty box (□, kept from the typeset editor): say which one is missing instead of a parser error
    if (line.replace(/"[^"]*"/g, '').indexOf('□') >= 0) {
      const rng = /(^|[^\w$])to\s/.test(line) && /\s(step|in)(\s|$)/.test(line + ' ');
      return { kind: 'error', message: rng ? 'Fill in every box of the range: start to end step s (like 0 to 10 step 0.5), or start to end with n values (like 0 to 10 with 21 values).' : 'Fill in the empty box (□) before the line can be worked out.', short: 'empty box' };
    }
    // y(t) := [differential equation; initial values], solve, y: the formula for y(t)
    const ovm = line.match(ODE_SYM_RE);
    if (ovm && topLevelEqEq(ovm[3]) >= 0) return odeSymbolicLine(ovm, scope, sig, failed);
    const scm = line.match(SYMCALC_RE);
    if (scm) return symCalcLine(scm, scope, sig, failed);
    // f(a) := a == b·x, solve, x: the equation rearranged for x, as a function of a (V_p(Q) := Q == V_p·n·η, solve, V_p).
    // (one plain = is read as the equation's equals here: a function has no value to show)
    const fsv = line.match(/^([A-Za-zÀ-ÖØ-öø-ɏ][\w$À-ÖØ-öø-ɏ]*)\s*\(([^()]*)\)\s*:=\s*(.+),\s*solve\s*,\s*([A-Za-zÀ-ÖØ-öø-ɏ][\w$À-ÖØ-öø-ɏ]*)(?:\s*\([^()]*\))?\s*(?:\??=\s*[^=]*)?$/);
    if (fsv && fsv[2].trim()) {
      let eqs = fsv[3].trim();
      if (topLevelEqEq(eqs) < 0) { const one = /(^|[^:=<>!])=(?!=)/.exec(eqs); if (one) eqs = eqs.slice(0, one.index + one[1].length).trim() + ' == ' + eqs.slice(one.index + one[0].length).trim(); }
      if (topLevelEqEq(eqs) > 0) return solveToFunction(fsv[1], fsv[2], eqs, fsv[4], scope, sig, failed);
    }
    // name := a == b, solve, x  (the usual symbolic solve): the equation rearranged for x
    const sv = line.match(/^(?:([A-Za-zÀ-ÖØ-öø-ɏ][\w$À-ÖØ-öø-ɏ]*)\s*:=\s*)?(.+),\s*solve\s*,\s*([A-Za-zÀ-ÖØ-öø-ɏ][\w$À-ÖØ-öø-ɏ]*)\s*(\??=.*)?$/);
    if (sv && topLevelEqEq(sv[2]) > 0) return solveKeyword(sv[1] || null, sv[2].trim(), sv[3], (sv[4] || '').trim(), scope, sig, failed);
    // …, solve, x without an equation: said what is wrong, with the line as it should be (the app offers to use it)
    if (sv && topLevelEqEq(sv[2]) < 0) {
      const tail = sv[4] ? ' ' + sv[4].trim() : '', body = sv[2].trim();
      const one = /(^|[^:=<>!])=(?!=)/.exec(body);
      let eq = null, why = '';
      if (one) { eq = (sv[1] ? sv[1] + ' := ' : '') + body.slice(0, one.index + one[1].length).trim() + ' == ' + body.slice(one.index + one[0].length).trim(); why = 'A single = shows a value; an equation’s equals is the bold ==.'; }
      else if (sv[1]) { eq = sv[1] + ' == ' + body; why = sv[1] + ' := … would define ' + sv[1] + ', so there would be nothing to solve; an equation’s equals is the bold ==.'; }
      if (!eq) return { kind: 'error', message: 'solve rearranges an equation, written with the bold equals == (type == or Ctrl and =): a == b, solve, x. Here there is no equation.', short: 'no equation to solve' };
      const fix = eq + ', solve, ' + sv[3] + tail;
      return { kind: 'error', message: 'To solve for ' + sv[3] + ', write the equation with == (type == or Ctrl and =): ' + fix + '. ' + why, short: 'use == to solve', fixText: fix, fixLabel: 'Use ==' };
    }
    // a == b: an equation shown with the bold equals sign, never calculated (the usual Ctrl+=)
    const eqAt = topLevelEqEq(line);
    if (eqAt > 0 && line.indexOf(':=') < 0) {
      try { return { kind: 'eq', tex: eqTex(normEval(line), scope) }; }
      catch (e) { return { kind: 'error', message: cleanError(e.message), short: 'can’t be read' }; }
    }
    // What has been worked out so far, so a failure can still be shown as typeset math
    const st = { node: null, prefix: '', show: false, offset: 0 };
    try {
      const di = line.indexOf(':=');
      if (di >= 0) {
        const lhs = line.slice(0, di).trim(), rhsRaw = line.slice(di + 2), rhs = rhsRaw.trim();
        st.offset = di + 2 + (rhsRaw.length - rhsRaw.trimStart().length);
        if (!rhs) throw new Error('Nothing to the right of :=');
        const fm = lhs.match(/^([A-Za-zÀ-ÖØ-öø-ɏ][\w$À-ÖØ-öø-ɏ]*)\s*\(([^)]*)\)$/);
        if (fm) {
          if (findEvalEq(rhs) >= 0) throw new Error('A function has no single value to show. Evaluate it on its own line, like ' + fm[1] + '(3) =');
          const params = new Set(fm[2].split(',').map(s => s.trim()).filter(Boolean));
          fnParams.set(fm[1], [...params]);
          fnDefs.set(fm[1], { params: [...params], body: rhs });
          const body = math.parse(rhs);
          const tex = symTex(fm[1]) + '\\left(' + [...params].map(symTex).join(',') + '\\right) \\coloneqq ' + exprTex(body, scope, params);
          prepare(math.parse(lhs + ' = ' + rhs), scope, params).evaluate(scope);
          return { kind: 'def', name: fm[1], tex };
        }
        const em = lhs.match(/^([A-Za-zÀ-ÖØ-öø-ɏ][\w$À-ÖØ-öø-ɏ]*)\s*\[(.+)\]$/);
        if (em) return elementDef(em[1], em[2], rhs, scope, sig, failed, st);
        if (!/^[A-Za-zÀ-ÖØ-öø-ɏ][\w$À-ÖØ-öø-ɏ]*$/.test(lhs)) throw new Error('“' + lhs + '” is not a valid name. Names start with a letter, like p_g or F_ext.');
        const sp = splitShow(rhs);
        if (!sp.expr) throw new Error('Nothing to the right of :=');
        st.prefix = symTex(lhs) + ' \\coloneqq ';
        st.show = sp.show;
        const node = math.parse(rangeSyntax(sp.expr));
        st.node = node;
        checkFailed(node, scope, failed);
        let tex = st.prefix + texOf(node, scope);
        const unitVars = [...forcedUnits(node, scope).afterStar];
        const ranged = freeRanges(prepare(node, scope), scope).size > 0;
        let value = evalNode(node, scope);
        // A value typed directly, like 10 / min, keeps its units as written when shown with ?=
        if (math.isUnit(value) && !node.filter(n => n.type === 'SymbolNode' && scope.has(n.name)).length) {
          value = value.clone(); value.skipAutomaticSimplification = true;
        }
        scope.set(lhs, value);
        shownOf(scope).delete(lhs);
        defsOf(scope).set(lhs, node);   // its formula, for F ?= further on
        if (failed) failed.delete(lhs);
        let valTex = null, shownVal, substOut = null;
        if (sp.show) {
          const sub = sp.subst && !ranged ? substTex(node, scope, sig) : null;
          if (sub) { tex += ' = ' + sub; substOut = sub; }
          let shown;
          try { shown = applyTarget(value, sp.target, scope); }
          catch (te) {
            if (te.mismatch) return { kind: 'error', soft: true, message: te.message, short: mismatchShort(te), fix: te.mismatch,
              tex: tex + ' = ' + mismatchTex(te, sig), value };
            // The value is fine and stays defined; only showing it in that unit failed
            return { kind: 'error', soft: true, message: te.message, short: shortError(te.message),
              tex: tex + ' = ' + valueTex(value, sig) + '\\;' + ec('\\not\\to\\,\\mathrm{' + sp.target.replace(/[^\w\/^ ().]/g, '') + '}'), value };
          }
          valTex = valueTex(shown, sig);
          shownVal = shown;
          if (math.isUnit(shown)) shownOf(scope).set(lhs, shown); else shownOf(scope).delete(lhs);
        }
        // (a variable named like a unit, F := …: nothing to say where it is defined, only where a number is followed by it)
        const twoPi = sp.show && sp.target ? twoPiNote(value, shownVal) : null;
        let note = varAfterNumber(line, scope) || twoPi;
        if (!note && RESERVED.has(lhs)) note = '“' + lhs + '” replaces a built-in constant from here on.';
        // a name whose subscript was left empty: worked out and defined, but shown as an error until it is filled in
        if (/_$/.test(lhs)) return { kind: 'error', soft: true, name: lhs, message: 'The subscript of ' + lhs.replace(/_+$/, '') + ' is empty (the red box). Type the subscript, or remove the _.', short: 'empty subscript',
          tex: tex + (valTex ? ' = ' + valTex : ''), value, unitVars, shown: shownVal };
        const lone = loneUnits(node, scope);
        return { kind: 'def', name: lhs, tex, valTex, note, twoPi: twoPi || undefined, value, unitVars, shown: shownVal, substTex: substOut, lone: lone.length ? lone : undefined, loneFix: lone.length ? markUnits(line, lone) : undefined };
      }
      const sp = splitShow(line);
      if (!sp.expr) throw new Error('Type an expression before =');
      st.show = true;
      const node = math.parse(rangeSyntax(sp.expr));
      st.node = node;
      checkFailed(node, scope, failed);
      let lhsTex = texOf(node, scope);
      const unitVars = [...forcedUnits(node, scope).afterStar];
      const ranged = freeRanges(prepare(node, scope), scope).size > 0;
      const value = evalNode(node, scope);
      let evalSubst = null;
      // F ?= for a variable F := m·g: its formula and the numbers put in, F = m·g = 10 kg·9.807 m/s² = 98.07 N
      // (only while that formula still gives F's value: never numbers from before a name was defined again)
      const def = sp.subst && !ranged && node.type === 'SymbolNode' ? defsOf(scope).get(node.name) : null;
      if (def && def.type !== 'ConstantNode' && def.filter(n => n.type === 'SymbolNode' && scope.has(n.name)).length) {
        try {
          if (valueTex(evalNode(def, scope), sig) === valueTex(value, sig)) {
            lhsTex += ' = ' + texOf(def, scope);
            const sub = substTex(def, scope, sig);
            if (sub) { lhsTex += ' = ' + sub; evalSubst = sub; }
          }
        } catch (e) { /* shown as before: name = value */ }
      } else if (sp.subst && !ranged) {
        const sub = substTex(node, scope, sig);
        if (sub) { lhsTex += ' = ' + sub; evalSubst = sub; }
      }
      let shown;
      try { shown = applyTarget(value, sp.target, scope); }
      catch (te) {
        if (te.mismatch) return { kind: 'error', soft: true, message: te.message, short: mismatchShort(te), fix: te.mismatch,
          tex: lhsTex + ' = ' + mismatchTex(te, sig), value };
        return { kind: 'error', soft: true, message: te.message, short: shortError(te.message),
          tex: lhsTex + ' = ' + valueTex(value, sig) + '\\;' + ec('\\not\\to\\,\\mathrm{' + sp.target.replace(/[^\w\/^ ().]/g, '') + '}'), value };
      }
      const valTex = valueTex(shown, sig);
      const lone = loneUnits(node, scope);
      const twoPi = sp.target ? twoPiNote(value, shown) : null;
      const vnote = varAfterNumber(line, scope) || twoPi;
      return { kind: 'eval', note: vnote || undefined, twoPi: twoPi || undefined, tex: lhsTex + ' = ' + valTex, lhsTex, valTex, value, unitVars, shown, substTex: evalSubst, lone: lone.length ? lone : undefined, loneFix: lone.length ? markUnits(line, lone) : undefined };
    } catch (e) {
      const dm = line.match(/^([A-Za-zÀ-ÖØ-öø-ɏ][\w$À-ÖØ-öø-ɏ]*)\s*(?:\([^)]*\))?\s*:=/);
      let msg = e.message;
      const um = msg.match(/Undefined symbol ([\w$]+)/);
      if (um && failed && failed.has(um[1])) msg = 'Uses ' + um[1] + ', which has an error above.';
      if (dm && failed) failed.add(dm[1]);
      const out = { kind: 'error', message: cleanError(msg), short: shortError(msg) };
      // αβχλ with α, β, χ and λ each defined: most likely a product. Offered (Use α·β·χ·λ); never changed by itself
      if (um && /^Undefined symbol/.test(msg)) {
        const parts = productParts(um[1], scope);
        if (parts) {
          const re = new RegExp('(^|[^\\w$])' + um[1].replace(/\$/g, '\\$') + '(?![\\w$(])', 'g');
          const fixed = line.replace(re, (w, pre) => pre + parts.join('*'));
          if (fixed !== line) {
            out.message += ' Or did you mean ' + parts.join('·') + ', multiplied?';
            out.fixText = fixed; out.fixLabel = 'Use ' + parts.join('·');
          }
        }
      }
      if (st.node) {
        try { out.tex = st.prefix + highlightTex(st.node, scope, msg) + (st.show ? ' = ' + ec('?') : ''); } catch (err) {}
      } else if (e.char) out.pos = st.offset + e.char - 1;
      return out;
    }
  }

  /* ---------- symbolic integration and differentiation: integrate(f, x), derivative(f, x) ---------- */
  // Split a(b, c), d at its top-level commas
  function topArgs(s) {
    const out = []; let depth = 0, q = false, cur = '';
    for (const ch of s) {
      if (ch === '"') q = !q;
      if (!q && '([{'.includes(ch)) depth++;
      if (!q && ')]}'.includes(ch)) depth--;
      if (!q && ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; } else cur += ch;
    }
    out.push(cur.trim());
    return out;
  }
  // An antiderivative by the usual table rules: linearity, powers, functions of a linear argument,
  // by parts for polynomial × sin/cos/exp/ln, f′/f → ln f, and 1/(x²+a²). null when none is found.
  function antiderivative(node0, X) {
    const N = v => new math.ConstantNode(v), S = n => new math.SymbolNode(n);
    const O = (op, fn, a, b) => new math.OperatorNode(op, fn, b === undefined ? [a] : [a, b]);
    const Fn = (f, ...a) => new math.FunctionNode(f, a);
    const mul = (a, b) => O('*', 'multiply', a, b), div = (a, b) => O('/', 'divide', a, b);
    const add = (a, b) => O('+', 'add', a, b), sub = (a, b) => O('-', 'subtract', a, b), neg = a => O('-', 'unaryMinus', a), pow = (a, b) => O('^', 'pow', a, b);
    const strip = n => { while (n.type === 'ParenthesisNode') n = n.content; return n; };
    const dep = n => n.filter(s => s.type === 'SymbolNode' && s.name === X).length > 0;
    const isX = n => { n = strip(n); return n.type === 'SymbolNode' && n.name === X; };
    const num = n => { n = strip(n); if (dep(n)) return null; try { const v = n.evaluate({}); return typeof v === 'number' ? v : null; } catch (e) { return null; } };
    const simp = n => { try { return math.simplify(n); } catch (e) { return n; } };
    // u = a·x + b: a (a node without x), else null
    const slope = u => { if (!dep(u)) return null; try { const d = simp(math.derivative(u, X)); return dep(d) ? null : d; } catch (e) { return null; } };
    const fname = n => n.type === 'FunctionNode' ? (n.fn.name === 'log' && n.args.length === 1 ? 'ln' : n.fn.name) : null;
    const factors = n => { n = strip(n); return n.type === 'OperatorNode' && n.fn === 'multiply' ? factors(n.args[0]).concat(factors(n.args[1])) : [n]; };
    const prod = fs => fs.reduce((a, b) => a ? mul(a, b) : b, null);
    // x^k with a constant k: k, else null
    const powOfX = n => { n = strip(n); if (isX(n)) return 1; if (n.type === 'OperatorNode' && n.fn === 'pow' && isX(n.args[0])) return num(n.args[1]); return null; };
    let depth = 0;
    function I(n) {
      if (++depth > 60) throw new Error('deep');
      try { return I1(strip(n)); } finally { depth--; }
    }
    function I1(n) {
      if (!dep(n)) return mul(n, S(X));
      if (isX(n)) return div(pow(S(X), N(2)), N(2));
      if (n.type === 'OperatorNode') {
        const [a, b] = n.args;
        if (n.fn === 'unaryMinus') { const r = I(a); return r && neg(r); }
        if (n.fn === 'unaryPlus') return I(a);
        if (n.fn === 'add' || n.fn === 'subtract') { const r = I(a), s = I(b); return r && s && (n.fn === 'add' ? add(r, s) : sub(r, s)); }
        if (n.fn === 'multiply') {
          const fs = factors(n), c = fs.filter(f => !dep(f)), v = fs.filter(dep);
          if (c.length) { const r = I(prod(v)); return r && mul(prod(c), r); }
          // powers of x together: x·x² = x³
          const ks = v.map(powOfX);
          if (ks.every(k => k !== null)) return I(pow(S(X), N(ks.reduce((p, q) => p + q, 0))));
          // a sum among the factors: multiply out
          const si = v.findIndex(f => { f = strip(f); return f.type === 'OperatorNode' && (f.fn === 'add' || f.fn === 'subtract'); });
          if (si >= 0) {
            const s = strip(v[si]), rest = prod(v.filter((f, i) => i !== si));
            const r1 = I(mul(s.args[0], rest)), r2 = I(mul(s.args[1], rest));
            return r1 && r2 && (s.fn === 'add' ? add(r1, r2) : sub(r1, r2));
          }
          if (v.length === 2) {
            for (const [p, g] of [[v[0], v[1]], [v[1], v[0]]]) {
              const k = powOfX(p);
              if (k === null) continue;
              // ln: ∫ xᵏ ln u = xᵏ⁺¹/(k+1)·ln u − ∫ xᵏ⁺¹/(k+1)·u′/u
              if (fname(strip(g)) === 'ln' && k !== -1) {
                const u = strip(g).args[0], P = div(pow(S(X), N(k + 1)), N(k + 1));
                const r = I(simp(div(mul(P, math.derivative(u, X)), u)));
                return r && sub(mul(P, Fn('ln', u)), r);
              }
              // by parts with a whole power of x, which goes down to 1
              if (Number.isInteger(k) && k >= 1 && k <= 10) {
                const G = I(g);
                if (!G) continue;
                const r = I(mul(k === 1 ? N(1) : mul(N(k), k === 2 ? S(X) : pow(S(X), N(k - 1))), G));
                return r && sub(mul(p, G), r);
              }
            }
          }
          return logDeriv(n) || null;
        }
        if (n.fn === 'divide') {
          if (!dep(b)) { const r = I(a); return r && div(r, b); }
          const k = powOfX(b);
          if (k !== null) return I(mul(a, pow(S(X), N(-k))));
          const fromLog = logDeriv(n);
          if (fromLog) return fromLog;
          if (!dep(a)) {
            const bb = strip(b);
            const sl = slope(bb);
            if (sl) return mul(a, div(Fn('ln', Fn('abs', bb)), sl));
            // c / (x² + q): atan
            if (bb.type === 'OperatorNode' && bb.fn === 'add') {
              const [p, q] = bb.args.map(strip);
              const sq = [[p, q], [q, p]].find(([s, t]) => powOfX(s) === 2 && !dep(t));
              if (sq) { const r = Fn('sqrt', sq[1]); return mul(a, div(Fn('atan', div(S(X), r)), r)); }
            }
            // c / (lin)ᵏ
            if (bb.type === 'OperatorNode' && bb.fn === 'pow' && !dep(bb.args[1])) return I(mul(a, pow(bb.args[0], neg(bb.args[1]))));
            if (fname(bb) === 'sqrt') return I(mul(a, pow(bb.args[0], N(-0.5))));
          }
          const sum = strip(a);
          if (sum.type === 'OperatorNode' && (sum.fn === 'add' || sum.fn === 'subtract')) {
            const r1 = I(div(sum.args[0], b)), r2 = I(div(sum.args[1], b));
            return r1 && r2 && (sum.fn === 'add' ? add(r1, r2) : sub(r1, r2));
          }
          return null;
        }
        if (n.fn === 'pow') {
          const B = strip(a), E = strip(b);
          if (!dep(E)) {
            const k = num(E);
            if (isX(B)) return k === -1 ? Fn('ln', Fn('abs', S(X))) : div(pow(S(X), simp(add(E, N(1)))), simp(add(E, N(1))));
            const sl = slope(B);
            if (sl) return k === -1 ? div(Fn('ln', Fn('abs', B)), sl) : div(pow(B, simp(add(E, N(1)))), mul(simp(add(E, N(1))), sl));
            // (q − x²)^(−1/2): asin;  (x² + q)^(−1): atan
            if (k === -0.5 && B.type === 'OperatorNode' && B.fn === 'subtract' && !dep(B.args[0]) && powOfX(B.args[1]) === 2) return Fn('asin', div(S(X), Fn('sqrt', B.args[0])));
            if (k === -1) return I(div(N(1), B));
            // a whole positive power: multiply out
            if (Number.isInteger(k) && k >= 2 && k <= 6) { try { const ex = math.rationalize(n, {}, false); if (ex.toString() !== n.toString()) return I(ex); } catch (e) {} }
            return logDeriv(n) || null;
          }
          if (!dep(B)) {
            const sl = slope(E);
            if (!sl) return null;
            if (B.type === 'SymbolNode' && B.name === 'e') return div(pow(S('e'), E), sl);
            return div(n, mul(sl, Fn('ln', B)));
          }
          return null;
        }
        return null;
      }
      if (n.type === 'FunctionNode') {
        const f = fname(n), u = n.args[0];
        if (n.args.length !== 1) return null;
        const sl = slope(u);
        if (sl) {
          const T = {
            sin: () => neg(Fn('cos', u)), cos: () => Fn('sin', u), tan: () => neg(Fn('ln', Fn('abs', Fn('cos', u)))),
            exp: () => Fn('exp', u), ln: () => sub(mul(u, Fn('ln', u)), u), sinh: () => Fn('cosh', u), cosh: () => Fn('sinh', u),
            tanh: () => Fn('ln', Fn('cosh', u)), sqrt: () => div(mul(N(2), pow(u, div(N(3), N(2)))), N(3)), cbrt: () => div(mul(N(3), pow(u, div(N(4), N(3)))), N(4)),
            atan: () => sub(mul(u, Fn('atan', u)), div(Fn('ln', add(N(1), pow(u, N(2)))), N(2))),
            asin: () => add(mul(u, Fn('asin', u)), Fn('sqrt', sub(N(1), pow(u, N(2))))),
            acos: () => sub(mul(u, Fn('acos', u)), Fn('sqrt', sub(N(1), pow(u, N(2)))))
          }[f];
          if (T) { const r = T(); return num(sl) === 1 ? r : div(r, sl); }
        }
        if (f === 'sqrt') return I(pow(u, div(N(1), N(2))));
        return null;
      }
      return null;
    }
    // c·u′/u → c·ln|u| and c·u′·uⁿ → c·uⁿ⁺¹/(n+1): the substitution that covers x/(x²+1) and sin(x)·cos(x)
    function logDeriv(n) {
      const cands = [];
      n.traverse(m => { m = strip(m); if (m !== n && dep(m) && !isX(m) && !cands.some(c => c.equals(m))) cands.push(m); });
      for (const u of cands) {
        let du; try { du = math.derivative(u, X); } catch (e) { continue; }
        try { const q = simp(div(mul(n, u), du)); if (!dep(q)) return mul(q, Fn('ln', Fn('abs', u))); } catch (e) {}
        for (const k of [0, 1, 2, 3, 0.5, -0.5, -2, -3]) {
          try {
            const q = simp(div(n, k === 0 ? du : mul(du, pow(u, N(k)))));
            if (!dep(q)) return mul(q, div(pow(u, N(k + 1)), N(k + 1)));
          } catch (e) {}
        }
      }
      return null;
    }
    try { return I(node0); } catch (e) { return null; }
  }
  // Numbers instead of every name: the antiderivative's slope must give the integrand back
  function checkAntiderivative(f, F, X) {
    const ln2log = n => n.transform(m => m.type === 'FunctionNode' && m.fn.name === 'ln' ? new math.FunctionNode('log', m.args) : m);
    const fc = ln2log(f).compile(), Fc = ln2log(F).compile();
    const names = new Set(); [f, F].forEach(n => n.traverse((m, path, parent) => { if (m.type === 'SymbolNode' && !(parent && parent.type === 'FunctionNode' && path === 'fn') && !['e', 'pi', 'i'].includes(m.name)) names.add(m.name); }));
    let ok = 0;
    for (let t = 0; t < 6; t++) {
      const sc = {}; names.forEach(nm => { sc[nm] = 0.35 + Math.random() * 0.9; });
      const x0 = sc[X] || 0.7, h = 1e-5 * Math.max(1, Math.abs(x0));
      const at = x => { const s = Object.assign({}, sc, { [X]: x }); return Fc.evaluate(s); };
      const want = fc.evaluate(sc), got = (at(x0 + h) - at(x0 - h)) / (2 * h);
      if (typeof want !== 'number' || typeof got !== 'number' || !isFinite(want) || !isFinite(got)) continue;
      if (Math.abs(want - got) > 1e-4 * Math.max(1, Math.abs(want))) return false;
      ok++;
    }
    return ok >= 3;
  }
  // The formula of a line: functions defined on the sheet are put in with their formulas, so ∫ f(x) dx works
  function inlineFns(node) {
    let n = node;
    for (let pass = 0; pass < 4; pass++) {
      n = n.transform(m => {
        if (m.type !== 'FunctionNode' || !fnDefs.has(m.fn.name)) return m;
        const d = fnDefs.get(m.fn.name);
        if (d.params.length !== m.args.length) return m;
        const map = new Map(d.params.map((p, i) => [p, m.args[i]]));
        return new math.ParenthesisNode(math.parse(d.body).transform(s => s.type === 'SymbolNode' && map.has(s.name) ? new math.ParenthesisNode(map.get(s.name)) : s));
      });
    }
    return n;
  }
  // a + -b → a − b, a·2 → 2·a, -1/4 → −(1/4), x^(3/2)·2/3 → 2/3·x^(3/2): how a person would write it
  function tidySigns(node) {
    const neg = n => (n.type === 'ConstantNode' && typeof n.value === 'number' && n.value < 0) || (n.type === 'OperatorNode' && n.fn === 'unaryMinus')
      || (n.type === 'OperatorNode' && n.fn === 'divide' && neg(n.args[0])) || (n.type === 'OperatorNode' && n.fn === 'multiply' && neg(n.args[0]));
    const flip = n => n.type === 'ConstantNode' ? new math.ConstantNode(-n.value) : n.fn === 'unaryMinus' ? n.args[0] : new math.OperatorNode(n.op, n.fn, [flip(n.args[0]), n.args[1]]);
    const isC = n => n.type === 'ConstantNode';
    return node.transform(function t(n) {
      if (n.type !== 'OperatorNode') return n;
      let [a, b] = n.args.map(c => c.transform(t));
      if (n.fn === 'add' && neg(b)) return new math.OperatorNode('-', 'subtract', [a, flip(b)]);
      if (n.fn === 'subtract' && neg(b)) return new math.OperatorNode('+', 'add', [a, flip(b)]);
      if (n.fn === 'multiply' && isC(b) && !isC(a)) return new math.OperatorNode('*', 'multiply', [b, a]);
      if (n.fn === 'divide' && isC(b) && a.type === 'OperatorNode' && a.fn === 'multiply' && isC(a.args[0]) && !isC(a.args[1]))
        return new math.OperatorNode('*', 'multiply', [new math.OperatorNode('/', 'divide', [a.args[0], b]), a.args[1]]);
      return n.args.length === 2 ? new math.OperatorNode(n.op, n.fn, [a, b], n.implicit) : new math.OperatorNode(n.op, n.fn, [a]);
    });
  }
  const tidyLn = n => n.transform(m => m.type === 'FunctionNode' && m.fn.name === 'log' && m.args.length === 1 ? new math.FunctionNode('ln', m.args) : m);
  // F(x) := integrate(f, x),  integrate(f, x) =,  and the same with derivative(f, x)
  const SYMCALC_RE = /^(?:([A-Za-zÀ-ÖØ-öø-ɏ][\w$À-ÖØ-öø-ɏ]*)\s*(?:\(\s*([A-Za-zÀ-ÖØ-öø-ɏ][\w$À-ÖØ-öø-ɏ]*)\s*\))?\s*:=\s*)?(integrate|derivative)\s*\((.*)\)\s*(?:=|→|->)?\s*$/;
  function symCalcLine(m, scope, sig, failed) {
    const [, name, param, kind, inside] = m;
    let tex = '';
    try {
      const args = topArgs(inside);
      if (args.length < 2 || args.length > 3 || !/^[A-Za-zÀ-ÖØ-öø-ɏ][\w$À-ÖØ-öø-ɏ]*$/.test(args[1]))
        throw new Error(kind === 'integrate' ? 'integrate(f, x) gives the formula of ∫ f dx, like integrate(x^2 * sin(x), x). For a value from a to b use integral(f, x, a, b).' : 'derivative(f, x) gives the formula of df/dx, like derivative(x^2 * sin(x), x); derivative(f, x, 2) the second.');
      const X = args[1];
      if (param && param !== X) throw new Error('Use the same variable on both sides, like ' + name + '(' + X + ') := ' + kind + '(…, ' + X + ').');
      const f0 = math.parse(args[0]), f = inlineFns(f0);
      const params = new Set([X]);
      const fT = exprTex(f0, scope, params);
      let res;
      if (kind === 'integrate') {
        if (args.length === 3) throw new Error('integrate(f, x) has no limits; for a value from a to b use integral(f, x, a, b).');
        tex = '\\int ' + fT + '\\,\\mathrm{d}' + symTex(X) + ' \\;\\rightarrow\\;';
        const ln = f.transform(q => q.type === 'FunctionNode' && q.fn.name === 'ln' ? new math.FunctionNode('log', q.args) : q);
        let F = antiderivative(ln, X);
        if (F) {
          let s = F; try { s = math.simplify(F); } catch (e) {}
          const ok = [s, F].map(tidySigns).filter(c => checkAntiderivative(ln, c, X));
          F = ok.length ? ok.reduce((a, b) => b.toString().length < a.toString().length ? b : a) : null;
        }
        if (!F) { const e = new Error('No formula found for this integral. integral(f, ' + X + ', a, b) still gives its value between two limits.'); e.solveShort = 'no formula found'; throw e; }
        res = tidyLn(F);
      } else {
        const order = args[2] ? +args[2] : 1;
        if (!(order >= 1 && order <= 5 && Number.isInteger(order))) throw new Error('derivative(f, x, n): n is 1 to 5.');
        tex = (order === 1 ? '\\frac{\\mathrm{d}}{\\mathrm{d}' + symTex(X) + '}' : '\\frac{\\mathrm{d}^{' + order + '}}{\\mathrm{d}' + symTex(X) + '^{' + order + '}}') + '\\left(' + fT + '\\right) \\;\\rightarrow\\;';
        let d = f.transform(q => q.type === 'FunctionNode' && q.fn.name === 'ln' ? new math.FunctionNode('log', q.args) : q);
        for (let k = 0; k < order; k++) d = math.derivative(d, X);
        res = tidyLn(d);
      }
      const rT = exprTex(res, scope, params);
      const plus = kind === 'integrate' ? ' + C' : '';
      const symRes = { resTex: rT + plus, resText: plainFormula(res.toString()) + plus };
      if (!name) return Object.assign({ kind: 'eq', tex: tex + ' ' + rT + plus, headTex: tex }, symRes);
      // a function of x with that formula: worked out like any F(x) := …
      const r = evaluateLine(name + '(' + X + ') := ' + res.toString(), scope, sig, failed);
      if (r.kind === 'error') return r;
      const headTex = symTex(name) + '\\left(' + symTex(X) + '\\right) \\coloneqq ' + tex;
      return Object.assign({}, r, { tex: headTex + ' ' + rT, headTex, resTex: rT, resText: plainFormula(res.toString()) });
    } catch (e) {
      if (name && failed) failed.add(name);
      return { kind: 'error', message: cleanError(e.message), short: e.solveShort || shortError(e.message), tex: tex ? tex + ' ' + ec('?') : undefined };
    }
  }

  // A result formula as it would be typed on the sheet: what “Copy result” puts on the clipboard
  function plainFormula(str) {
    try {
      const n = math.parse(String(str)).transform(m => m.type === 'FunctionNode' && m.fn.name === 'log' && m.args.length === 1 ? new math.FunctionNode('ln', m.args) : m);
      return n.toString({ implicit: 'show', parenthesis: 'auto' }).replace(/\$(?=[A-Za-z])/g, '').replace(/ \^ /g, '^');
    } catch (e) { return String(str); }
  }
  function solveToFunction(fname, paramStr, eqStr, x, scope, sig, failed) {
    const params = paramStr.split(',').map(t => t.trim()).filter(Boolean);
    const head = symTex(fname) + '\\left(' + params.map(symTex).join(',') + '\\right) \\coloneqq ';
    let tex = '';
    try {
      if (params.includes(x)) throw Object.assign(new Error('Solve for something other than the function’s own argument ' + x + ': f(' + x + ') := … == …, solve, y.'), { solveShort: 'solve for another name' });
      const at = topLevelEqEq(eqStr);
      const L = eqStr.slice(0, at).trim(), R = eqStr.slice(at + 2).trim();
      const sc = new Map(scope); sc.delete(x); sc.delete(fname); params.forEach(p => sc.delete(p));
      tex = head + eqTex(eqStr, sc) + ' \\quad \\mathrm{solve},\\, ' + symTex(x) + ' \\;\\rightarrow\\;';
      let res;
      try { res = rearrangeEq(L, R, x); }
      catch (r0) {
        const inl = q => inlineFns(math.parse(q)).toString({ parenthesis: 'auto', implicit: 'show' });
        const L2 = inl(L), R2 = inl(R);
        if (L2 === L && R2 === R) throw r0;
        res = rearrangeEq(L2, R2, x);
      }
      // then defined as any function is
      const r = evaluateLine(fname + '(' + params.join(', ') + ') := ' + res.expr, scope, sig, failed);
      if (r.kind === 'error') return Object.assign({}, r, { tex: tex + ' ' + ec('?') });
      const exprT = exprTex(math.parse(res.expr), sc, new Set(params));
      return { kind: 'def', name: fname, tex: tex + ' ' + exprT, headTex: tex, resTex: exprT, resText: plainFormula(res.expr),
        note: res.notes.length ? 'Uses the ' + res.notes.join(', ') + '.' : null };
    } catch (e) {
      if (failed) failed.add(fname);
      return { kind: 'error', message: cleanError(e.message), short: e.solveShort || shortError(e.message), tex: tex ? tex + ' ' + ec('?') : undefined };
    }
  }
  function solveKeyword(name, eqStr, x, show, scope, sig, failed) {
    let tex = '';
    try {
      const at = topLevelEqEq(eqStr);
      const L = eqStr.slice(0, at).trim(), R = eqStr.slice(at + 2).trim();
      const head = (name ? symTex(name) + ' \\coloneqq ' : '') + eqTex(eqStr, scope) + ' \\quad \\mathrm{solve},\\, ' + symTex(x) + ' \\;\\rightarrow\\;';
      tex = head;
      let symRes = null;
      let value, exprT = null, how = '';
      try {
        // the quantity being defined can appear in its own equation: there it's just the unknown
        const sc = new Map(scope); if (name) sc.delete(name); sc.delete(x);
        let res;
        try { res = rearrangeEq(L, R, x); }
        catch (r0) {
          // y(t) == …, solve, t with y a function on the sheet: put in its formula and try again
          const inl = s => inlineFns(math.parse(s)).toString({ parenthesis: 'auto', implicit: 'show' });
          const L2 = inl(L), R2 = inl(R);
          if (L2 === L && R2 === R) throw r0;
          try { res = rearrangeEq(L2, R2, x); } catch (r1) { throw r0; }
        }
        const node = math.parse(res.expr);
        exprT = exprTex(node, sc);
        tex = head + ' ' + exprT;
        symRes = { headTex: head, resTex: exprT, resText: plainFormula(res.expr) };
        try { value = absTemp(prepare(node, sc).evaluate(sc)); }
        catch (ev) {
          const um = ev.message.match(/Undefined symbol (\w+)/);
          if (!um) throw ev;
          if (name && failed) failed.add(name);
          return Object.assign({ kind: 'def', name: name || undefined, tex, note: 'Not calculated yet: ' + um[1] + ' isn’t defined above.' }, symRes);
        }
        if (res.notes.length) how = 'Uses the ' + res.notes.join(', ') + '.';
      } catch (re) {
        if (re.message && /Undefined symbol|Units do not match/.test(re.message)) throw re;
        // can't be rearranged: solve numerically, starting from the value x already has
        if (!scope.has(x) || typeof scope.get(x) === 'function') throw new Error(re.message + ' Give ' + x + ' a guess value above (like ' + x + ' := 1) and it’s solved numerically instead.');
        value = solveSystem([eqStr], [x], scope).values[0];
        how = 'Solved numerically, starting from ' + x + ' as defined above.';
      }
      if (name) { scope.set(name, value); if (failed) failed.delete(name); }
      let valTex = null;
      const sp = splitShow('0 ' + show);
      if (show || !exprT) {
        let shown = value;
        try { shown = applyTarget(value, sp.target, scope); } catch (te) {}
        valTex = valueTex(shown, sig);
      }
      if (name) return Object.assign({ kind: 'def', name, tex, valTex, value, note: how || null }, symRes);
      return valTex ? Object.assign({ kind: 'eval', tex: tex + ' = ' + valTex, lhsTex: tex, valTex, value, note: how || null }, symRes) : Object.assign({ kind: 'eq', tex, value }, symRes);
    } catch (e) {
      if (name && failed) failed.add(name);
      return { kind: 'error', message: cleanError(e.message), short: e.solveShort || shortError(e.message), tex: tex ? tex + ' ' + ec('?') : undefined };
    }
  }

  // 3 m where m is a variable: 3 times the variable, not 3 metres. Said in a note on that line (only there)
  function varAfterNumber(line, scope) {
    if (!line || !scope || typeof scope.has !== 'function') return null;
    const re = /(^|[^\w$.])(\d+(?:\.\d+)?(?:[eE][-+]?\d+)?)\s*([A-Za-z]\w*)(?![\w$(])/g;
    let m;
    while ((m = re.exec(line))) {
      const nm = m[3];
      if (/^[eE]\d*$/.test(nm)) continue;
      let isVar = false; try { isVar = scope.has(nm) && typeof scope.get(nm) !== 'function'; } catch (e) { isVar = false; }
      if (isVar && isUnitName(nm))
        return m[2] + ' ' + nm + ' here is ' + m[2] + ' times your variable ' + nm + ', not ' + m[2] + ' of the unit ' + nm + '. For the unit, write ' + m[2] + ' $' + nm + ' (Ctrl+Shift+U).';
    }
    return null;
  }
  // a name that isn't defined but is made of names that are (αβχλ → α, β, χ, λ; Fs → F, s): its parts, or null
  function productParts(name, scope) {
    if (!name || /_/.test(name) || !scope || typeof scope.has !== 'function') return null;
    const has = n => { try { return scope.has(n) && typeof scope.get(n) !== 'function'; } catch (e) { return false; } };
    const out = [];
    for (const piece of name.split('$').filter(Boolean)) {
      if (GREEK_SET.has(piece)) { if (!has(piece)) return null; out.push(piece); continue; }
      // Latin letters: split into names that are defined, the longest first (DP over the piece)
      const n = piece.length, best = new Array(n + 1).fill(null); best[0] = [];
      for (let i = 0; i < n; i++) {
        if (!best[i]) continue;
        for (let j = n; j > i; j--) {
          const w = piece.slice(i, j);
          if (/^\d/.test(w)) continue;
          if (has(w) && (!best[j] || best[j].length > best[i].length + 1)) best[j] = best[i].concat(w);
        }
      }
      if (!best[n]) return null;
      out.push(...best[n]);
    }
    return out.length >= 2 ? out : null;
  }
  function cleanError(msg) {
    let m = msg.match(/Dimension mismatch in multiplication\. Matrix A columns \((\d+)\) must match Matrix B rows \((\d+)\)/);
    if (m) return 'These can’t be multiplied: the first has ' + m[1] + ' column' + (m[1] === '1' ? '' : 's') + ' and the second ' + m[2] + ' row' + (m[2] === '1' ? '' : 's') + '. [1, 2] is a row vector; a column is written [1; 2] (or transposed, v\').';
    m = msg.match(/Undefined symbol ([\w$]+)/);
    if (m) return '“' + m[1] + '” isn’t defined above or to the left of this. Define it first with ' + m[1] + ' := …';
    m = msg.match(/Units do not match/);
    if (m) return 'Units don’t match. You can only add or compare quantities of the same kind.';
    m = msg.match(/Unexpected type of argument in function (\w+)/);
    if (m) { const op = m[1].replace(/Scalar$/, ''); return 'These can’t be combined with ' + ({ add: '+', subtract: '−', unequal: '≠', equal: '=', smaller: '<', larger: '>' }[op] || op + '()') + ': one side has a unit and the other is a plain number.'; }
    m = msg.match(/Too (few|many) arguments in function (\w+) \(expected: (\d+)/);
    if (m) return m[2] + '() takes ' + m[3] + ' value' + (m[3] === '1' ? '' : 's') + ' here.';
    if (/Invalid left hand side/.test(msg)) return 'Use := to define and = to show a result, one of each per line at most.';
    if (/Unexpected end of expression/.test(msg)) return 'The expression is incomplete.';
    if (/Value expected/.test(msg)) return 'A value is missing here, for example between two commas or after an operator.';
    return msg.replace(/\s*\(char \d+\)/, '');
  }

  // off[i] true: the line is shown, worked out on a copy, and has no effect on the rest of the sheet
  // off[i]: a group id for lines whose calculation is switched off. Each group works on its own copy
  // of the sheet so far: its lines can use each other, but nothing after the group sees them.
  // A temperature in °C or °F is absolute in calculations: 20 °C is kept as 293.15 K
  function absTemp(v) {
    try {
      if (math.isUnit(v) && v.value !== null) {
        const d = v.dimensions;
        // purely a temperature: kept in kelvin, which also avoids math.js labelling a mixed result in °C unconverted
        if (d[4] === 1 && d.every((x, i) => i === 4 || Math.abs(x) < 1e-12)) {
          if (v.units.length === 1 && v.units[0].unit.name === 'K' && v.units[0].prefix.value === 1) return v;
          return v.to('K');
        }
      }
    } catch (e) {}
    return v;
  }
  // A time limit for one line: work that runs on (a solve, an integral of an integral, a long sum, an ODE) is stopped
  // after LINE_LIMIT ms, so the page never freezes; the line shows why, and the lines after it are worked out as usual.
  // tick() is called wherever such work repeats; once the time is up it throws on every call, so a step that catches
  // one error still can't go on.
  const LINE_LIMIT = 5000;
  let lineDeadline = Infinity, timedOut = false, tickN = 0;
  function tick() {
    if (timedOut || ((++tickN & 127) === 0 && Date.now() > lineDeadline)) {
      timedOut = true;
      const e = new Error('This took longer than ' + (LINE_LIMIT / 1000) + ' s and was stopped. Make the work smaller: a shorter range, fewer steps or a better guess value.');
      e.solveShort = 'took too long'; e.timeUp = true;
      throw e;
    }
  }
  // Parameter names of user functions, for typesetting integrals: p_3b4 -> V
  const fnParams = new Map();
  // integral(f, a, b): the definite integral of a function from a to b, worked out numerically
  // (Simpson's rule on 400 intervals); units are kept, so bar · cm³ comes out as an energy
  function integral(f, a, b) {
    if (typeof f !== 'function') throw new Error('integral needs a function to integrate, like integral(p_12, V_1, V_2), where p_12(V) is defined above.');
    const n = 400;
    const h = math.divide(math.subtract(b, a), n);
    let sum = null;
    const add = (acc, v) => acc === null ? v : math.add(acc, v);
    for (let i = 0; i <= n; i++) {
      tick();
      const x = math.add(a, math.multiply(h, i));
      const w = i === 0 || i === n ? 1 : i % 2 ? 4 : 2;
      sum = add(sum, math.multiply(f(x), w));
    }
    return math.multiply(math.divide(h, 3), sum);
  }
  // A formula with its own variable's ∫ … dx, d/dx, Σ and Π: integral(x^2, x, 0, 3).
  // The variable is the formula's own (a variable of that name on the sheet doesn't change it).
  function bound(exprNode, name, scope) {
    const code = exprNode.compile(), local = new Map(), sc = layered(scope, local);
    return t => { tick(); local.set(name, t); return code.evaluate(sc); };
  }
  const ev = (node, scope) => node.compile().evaluate(scope);
  const boundName = (node, fn) => {
    if (!node || node.type !== 'SymbolNode') throw new Error(fn + ' needs the variable after the formula, like ' + (fn === 'integral' ? 'integral(x^2, x, 0, 3)' : fn === 'diff' ? 'diff(x^3, x)' : fn + '(i^2, i, 1, 10)') + '.');
    return node.name;
  };
  // integral(f, a, b) with a function defined on the sheet, or integral(formula, x, a, b)
  function integralRaw(args, m, scope) {
    if (args.length === 4) { const v = boundName(args[1], 'integral'); return integral(bound(args[0], v, scope), ev(args[2], scope), ev(args[3], scope)); }
    if (args.length !== 3) throw new Error('integral(f, a, b) integrates a function f from a to b; integral(x^2, x, 0, 3) a formula in x.');
    return integral(ev(args[0], scope), ev(args[1], scope), ev(args[2], scope));
  }
  integralRaw.rawArgs = true;
  // diff(formula, x) and diff(formula, x, 2): the derivative at the value x has on the sheet's d/dx
  function diff(args, m, scope) {
    const v = boundName(args[1], 'diff');
    const order = args[2] ? Math.round(+ev(args[2], scope)) : 1;
    if (!(order >= 1 && order <= 5)) throw new Error('diff(formula, x, n) works out the 1st to 5th derivative.');
    if (!scope.has(v)) throw new Error('diff works out the derivative at the value of ' + v + ': define ' + v + ' above (like ' + v + ' := 2), or use a function, f(' + v + ') := …, and f′(' + v + ').');
    const x0 = scope.get(v);
    const def = { params: [v], body: args[0].toString({ implicit: 'show' }) };
    return derivAt(bound(args[0], v, scope), def, order, [x0], scope);
  }
  diff.rawArgs = true;
  // Sum(formula, i, a, b) = Σ and Prod(formula, i, a, b) = Π over i = a, a + 1, … b
  function overIndex(kind) {
    const f = function (args, m, scope) {
      if (args.length !== 4) throw new Error(kind + '(formula, i, a, b): the formula for i from a to b, like ' + kind + '(i^2, i, 1, 10).');
      const v = boundName(args[1], kind), a = +ev(args[2], scope), b = +ev(args[3], scope);
      if (!Number.isInteger(a) || !Number.isInteger(b)) throw new Error(kind + ' counts in whole steps: a and b must be whole numbers.');
      if (b - a > 1e6) throw new Error(kind + ' over more than a million steps is too much.');
      const g = bound(args[0], v, scope);
      let acc = kind === 'Sum' ? 0 : 1;
      for (let i = a; i <= b; i++) { const t = g(i); acc = kind === 'Sum' ? (i === a ? t : math.add(acc, t)) : (i === a ? t : math.multiply(acc, t)); }
      return acc;
    };
    f.rawArgs = true;
    return f;
  }
  // root(formula, x): where the formula is 0, starting from the value x has (the usual root);
  // root(formula, x, a, b): between a and b, where it changes sign
  function root(args, m, scope) {
    const v = boundName(args[1], 'root');
    const g = bound(args[0], v, scope);
    const num = r => { if (math.isUnit(r)) return r.value; if (typeof r === 'number') return r; throw new Error('root needs a formula that gives a number or a quantity.'); };
    const pick = x => math.isUnit(x) ? x.formatUnits() : null;
    let unit, lo, hi;
    if (args.length === 4) {
      const A = ev(args[2], scope), B = ev(args[3], scope);
      unit = pick(A);
      lo = unit ? A.toNumber(unit) : +A; hi = unit ? B.toNumber(unit) : +B;
    } else if (args.length === 2) {
      if (!scope.has(v)) throw new Error('root(formula, ' + v + ') starts from the value of ' + v + ': give ' + v + ' a guess value above, like ' + v + ' := 1, or give a range: root(formula, ' + v + ', a, b).');
      const X = scope.get(v); unit = pick(X);
      lo = unit ? X.toNumber(unit) : +X;
    } else throw new Error('root(formula, x) or root(formula, x, a, b).');
    const at = t => num(g(unit ? math.unit(t, unit) : t));
    const out = t => unit ? math.unit(t, unit) : t;
    if (args.length === 4) {
      let fa = at(lo), fb = at(hi);
      if (fa === 0) return out(lo); if (fb === 0) return out(hi);
      if (fa * fb > 0) throw new Error('root: the formula has the same sign at both ends, so there may be no root between them. Pick a and b on either side of it.');
      for (let k = 0; k < 200 && Math.abs(hi - lo) > 1e-14 * Math.max(1, Math.abs(lo)); k++) {
        // a secant step when it stays inside, else halving
        let t = hi - fb * (hi - lo) / (fb - fa);
        if (!(t > Math.min(lo, hi) && t < Math.max(lo, hi))) t = (lo + hi) / 2;
        const ft = at(t);
        if (ft === 0) return out(t);
        if (fa * ft < 0) { hi = t; fb = ft; } else { lo = t; fa = ft; }
        if (k % 3 === 2) { const mid = (lo + hi) / 2, fm = at(mid); if (fa * fm < 0) { hi = mid; fb = fm; } else { lo = mid; fa = fm; } }
      }
      return out((lo + hi) / 2);
    }
    let x0 = lo, x1 = lo === 0 ? 1e-4 : lo * (1 + 1e-4), f0 = at(x0), f1 = at(x1);
    for (let k = 0; k < 100; k++) {
      if (f1 === f0) break;
      const x2 = x1 - f1 * (x1 - x0) / (f1 - f0);
      if (!isFinite(x2)) break;
      x0 = x1; f0 = f1; x1 = x2; f1 = at(x1);
      if (Math.abs(x1 - x0) <= 1e-12 * Math.max(1, Math.abs(x1))) return out(x1);
    }
    if (Math.abs(f1) < 1e-9 * Math.max(1, Math.abs(f0))) return out(x1);
    throw new Error('root didn’t find where the formula is 0 starting from ' + v + ' = ' + lo + (unit ? ' ' + unit : '') + '. Try another guess value, or root(formula, ' + v + ', a, b) between two values.');
  }
  root.rawArgs = true;
  // linterp(vx, vy, x): straight-line interpolation in a table (vx increasing)'s linterp
  function linterp(vx, vy, x) {
    const arr = v => (math.isMatrix(v) ? v.toArray() : v).flat();
    const X = arr(vx), Y = arr(vy);
    if (X.length !== Y.length || X.length < 2) throw new Error('linterp(vx, vy, x) needs two vectors of the same length (at least 2 values).');
    let i = 0;
    while (i < X.length - 2 && math.larger(x, X[i + 1])) i++;
    const t = math.divide(math.subtract(x, X[i]), math.subtract(X[i + 1], X[i]));
    return math.add(Y[i], math.multiply(math.subtract(Y[i + 1], Y[i]), t));
  }
  // Data tables imported from CSV or Excel files: kept here as ready values; a line p := tbl__("id", 0) gives a column
  // as a vector (with its unit), tbl__("id", -1) the whole table as a matrix
  const TABLES = new Map();
  function setTable(id, t) {
    if (!t) { TABLES.delete(id); return; }
    const key = JSON.stringify([t.cols, t.rows.length, t.rows[0], t.rows[t.rows.length - 1]]);
    const old = TABLES.get(id);
    if (old && old.key === key && old.ref === t) return;
    const cols = t.cols.map((c, j) => {
      const raw = t.rows.map(r => r[j]);
      const isNum = raw.every(v => v === null || v === '' || typeof v === 'number');
      if (!isNum) return { vals: raw.map(v => v === null ? '' : String(v)) };
      let unit = (c.unit || '').trim(), err = null;
      if (unit) { try { math.unit(1, normalizeTypography(unit).replace(/µ|μ/g, 'u')); unit = normalizeTypography(unit).replace(/µ|μ/g, 'u'); } catch (e) { err = '“' + c.unit + '” (column ' + (c.name || j + 1) + ') isn’t a unit.'; } }
      const vals = raw.map(v => v === null || v === '' ? NaN : v);
      return { vals: unit && !err ? vals.map(v => math.unit(v, unit)) : vals, err };
    });
    TABLES.set(id, { key, ref: t, cols });
  }
  function tbl__(id, col) {
    const T = TABLES.get(id);
    if (!T) throw new Error('This data table is missing.');
    if (col >= 0) {
      const c = T.cols[col];
      if (!c) throw new Error('The data table has no column ' + (col + 1) + '.');
      if (c.err) throw new Error(c.err);
      return math.matrix(c.vals.map(v => [v]));
    }
    const bad = T.cols.find(c => c.err); if (bad) throw new Error(bad.err);
    const n = T.cols[0] ? T.cols[0].vals.length : 0;
    const M = math.matrix(Array.from({ length: n }, (_, i) => T.cols.map(c => c.vals[i])));
    M._cgTab = id;     // so names find rows and columns: M["S355", "fy"], lookup, interp
    return M;
  }
  // Rows and columns of a data table by name
  const tabOf = m => m && m._cgTab && TABLES.get(m._cgTab) || null;
  const keyNorm = v => String(v).normalize('NFC').trim().toLowerCase().replace(/[\s_]+/g, ' ');
  const sameKey = (a, b) => keyNorm(a) === keyNorm(b);
  function tabCol(T, c, o) {
    const cols = T.ref.cols, n = cols.length;
    if (typeof c === 'number') {
      if (!Number.isInteger(c) || c < o || c > o + n - 1) throw new Error('Column ' + c + ' isn’t in the table, which has columns ' + o + ' to ' + (o + n - 1) + '.');
      return c - o;
    }
    if (typeof c !== 'string') throw new Error('A column is given by its name in quotes, like "fy", or its number.');
    let j = cols.findIndex(x => sameKey(x.name || '', c));
    if (j < 0) j = cols.findIndex(x => sameKey((x.name || '') + ' ' + (x.unit || ''), c));
    if (j < 0) throw new Error('The table has no column “' + c + '”. Its columns: ' + cols.map((x, k) => x.name || ('col ' + (k + o))).join(', ') + '.');
    return j;
  }
  function tabRow(T, r, o) {
    const n = T.cols[0] ? T.cols[0].vals.length : 0;
    if (typeof r === 'number') {
      if (!Number.isInteger(r) || r < o || r > o + n - 1) throw new Error('Row ' + r + ' isn’t in the table, which has rows ' + o + ' to ' + (o + n - 1) + '.');
      return r - o;
    }
    if (typeof r !== 'string') throw new Error('A row is given by the name in its first column, in quotes, like "S355", or by its number.');
    const first = T.ref.rows.map(x => x[0]);
    const i = first.findIndex(v => v !== null && v !== undefined && sameKey(v, r));
    if (i < 0) throw new Error('No row of the table starts with “' + r + '”.' + (n <= 12 ? ' Its rows: ' + first.filter(v => v !== null).join(', ') + '.' : ''));
    return i;
  }
  function tabCell(T, i, j) {
    const c = T.cols[j];
    if (c.err) throw new Error(c.err);
    const v = c.vals[i];
    if (v === '' || (typeof v === 'number' && isNaN(v)) || (math.isUnit(v) && isNaN(v.value))) throw new Error('That cell of the table is empty (row ' + (i + 1) + ', column ' + (T.ref.cols[j].name || j + 1) + ').');
    return v;
  }
  const tabArg = (m, fn) => {
    const T = tabOf(m);
    if (!T) throw new Error(fn + ' looks in a data table: ' + fn + '(steel, "t", 40 mm, "fy"). Load the table with Data → From file, and give it a name.');
    return T;
  };
  const cmpKey = (a, b) => {
    if (typeof a === 'string' || typeof b === 'string') return sameKey(a, b) ? 0 : NaN;
    try { return math.compare(a, b); } catch (e) { throw new Error('The value and the column don’t fit together (' + e.message + ').'); }
  };
  // lookup(T, "t", 40 mm, "fy"): the first row whose t is at least 40 mm, its fy. A last word chooses how:
  // ">=" (the first row at or above, the default), "<=" (the last row at or below), "exact", "nearest"
  // more pairs after the way, column and value, keep only the rows that have that value: lookup(steel, "t_max", 30 mm,
  // "fy", ">=", "grade", "S355")
  function rowFilter(T, pairs, fn) {
    if (pairs.length % 2) throw new Error(fn + ': after the way to look, give pairs of a column and its value, like "grade", "S355".');
    const fs = [];
    for (let k = 0; k < pairs.length; k += 2) fs.push([tabCol(T, pairs[k], 0), pairs[k + 1]]);
    return i => fs.every(([c, v]) => cmpKey(T.cols[c].vals[i], v) === 0);
  }
  function lookup(m, keyCol, value, outCol, how, ...pairs) {
    const T = tabArg(m, 'lookup');
    const kc = tabCol(T, keyCol, 0), oc = outCol === undefined ? null : tabCol(T, outCol, 0);
    const mode = String(how || (typeof value === 'string' ? 'exact' : '>=')).trim().toLowerCase().replace('≥', '>=').replace('≤', '<=');
    const keep = rowFilter(T, pairs, 'lookup');
    const col = T.cols[kc].vals.map((v, i) => keep(i) ? v : undefined), n = col.length;
    let hit = -1;
    if (mode === 'exact' || mode === '=' || mode === '==') hit = col.findIndex(v => v !== undefined && cmpKey(v, value) === 0);
    else if (mode === '>=' || mode === 'up' || mode === 'above') hit = col.findIndex(v => v !== undefined && cmpKey(v, value) >= 0);
    else if (mode === '<=' || mode === 'down' || mode === 'below') { for (let i = 0; i < n; i++) if (col[i] !== undefined && cmpKey(col[i], value) <= 0) hit = i; }
    else if (mode === 'nearest') {
      let best = Infinity;
      col.forEach((v, i) => { if (v === undefined || typeof v === 'string' || typeof value === 'string') return; let d; try { d = Math.abs(math.number(math.subtract(v, value), math.isUnit(v) ? v.formatUnits() || undefined : undefined)); } catch (e) { d = Math.abs(math.subtract(v, value)); } if (typeof d === 'number' && d < best) { best = d; hit = i; } });
    } else throw new Error('lookup’s last word is ">=", "<=", "exact" or "nearest".');
    if (hit < 0) throw new Error('No row of the table has ' + (T.ref.cols[kc].name || 'that column') + ' ' + (mode === 'exact' ? 'equal to' : mode === '<=' ? 'at or below' : 'at or above') + ' the value looked for.');
    return oc === null ? hit : tabCell(T, hit, oc);
  }
  // interp(T, "x", x0, "y"): y at x0, straight lines between the table's rows (x sorted on the way)
  function interp(m, xCol, x, yCol, ...pairs) {
    const T = tabArg(m, 'interp');
    const xc = tabCol(T, xCol, 0), yc = tabCol(T, yCol, 0), keep = rowFilter(T, pairs, 'interp');
    const pts = T.cols[xc].vals.map((v, i) => [v, T.cols[yc].vals[i], i]).filter(p => keep(p[2])).filter(p => typeof p[0] !== 'string' && typeof p[1] !== 'string' && !(math.isUnit(p[0]) ? isNaN(p[0].value) : isNaN(p[0])) && !(math.isUnit(p[1]) ? isNaN(p[1].value) : isNaN(p[1])));
    if (pts.length < 2) throw new Error('interp needs at least two rows with numbers in both columns.');
    pts.sort((a, b) => cmpKey(a[0], b[0]));
    if (cmpKey(x, pts[0][0]) < 0 || cmpKey(x, pts[pts.length - 1][0]) > 0) {
      const f = v => math.isUnit(v) ? v.toString() : String(v);
      throw new Error('The value is outside the table: ' + (T.ref.cols[xc].name || 'x') + ' runs from ' + f(pts[0][0]) + ' to ' + f(pts[pts.length - 1][0]) + '.');
    }
    let i = 0;
    while (i < pts.length - 2 && cmpKey(x, pts[i + 1][0]) > 0) i++;
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    const t = math.divide(math.subtract(x, x0), math.subtract(x1, x0));
    return math.add(y0, math.multiply(math.subtract(y1, y0), t));
  }
  try { math.import({ integral: integralRaw, diff, Sum: overIndex('Sum'), Prod: overIndex('Prod'), root, linterp, tbl__, lookup, interp }, { override: true }); } catch (e) {}

  // Derivatives, f′(x) (deriv__(f, order, x) inside). The formula of a function defined on the sheet is
  // differentiated exactly with respect to its first parameter; units come along, so a position in m
  // against a time in s gives a speed in m/s. Where that isn't possible (CoolProp, a function inside a
  // function, if-else), the derivative is worked out numerically with central differences instead.
  const fnDefs = new Map();          // name -> { params, body } of the functions defined on the sheet
  const derivCache = new Map();
  // A scope with the function's parameters on top of the sheet's values
  const layered = (base, local) => ({
    get: k => local.has(k) ? local.get(k) : base.get(k),
    has: k => local.has(k) || base.has(k),
    set: (k, v) => local.set(k, v),
    delete: k => local.delete(k),
    clear: () => local.clear(),
    keys: () => new Set([...base.keys(), ...local.keys()]).values(),
    forEach: cb => { base.forEach((v, k) => { if (!local.has(k)) cb(v, k); }); local.forEach(cb); }
  });
  function symbolicDeriv(def, order, scope) {
    const params = new Set(def.params);
    let base = derivCache.get(def.body);
    if (!base) {
      // names in the formula that are unit names: they're the unit unless the sheet has a variable of that name
      const node = math.parse(def.body);
      const cand = [];
      node.traverse((n, path, parent) => { if (n.type === 'SymbolNode' && !params.has(n.name) && !(parent && parent.type === 'FunctionNode' && path === 'fn') && isUnitName(n.name) && !cand.includes(n.name)) cand.push(n.name); });
      base = { node, cand, d: new Map() };
      if (derivCache.size > 300) derivCache.clear();
      derivCache.set(def.body, base);
    }
    const key = order + '|' + def.params.join(',') + '|' + base.cand.filter(c => scope.has(c)).join(',');
    if (base.d.has(key)) return base.d.get(key);
    let out = null;
    try {
      const forced = forcedUnits(base.node, scope, params);
      let node = base.node.transform((n, path, parent) => {
        if (n.type === 'FunctionNode' && n.fn.name === 'ln') return new math.FunctionNode('log', n.args);
        if (n.type === 'FunctionNode' && n.fn.name === 'absbar__') return new math.FunctionNode('abs', n.args);
        if (n.type === 'FunctionNode' && n.fn.name === 'timesum__') return n.args.reduce((x, y) => new math.OperatorNode('+', 'add', [x, y]));
        if (n.type === 'SymbolNode' && !params.has(n.name) && !(parent && parent.type === 'FunctionNode' && path === 'fn') && isUnitName(n.name) && (forced.has(n) || !scope.has(n.name)))
          return new math.SymbolNode('$' + n.name);
        return n;
      });
      for (let k = 0; k < order; k++) node = math.derivative(node, def.params[0]);
      out = node;
    } catch (e) { out = null; }
    base.d.set(key, out);
    return out;
  }
  // Central differences of any order, with a step suited to it; units are kept
  function numericDeriv(f, vals, order) {
    const x0 = vals[0], rest = vals.slice(1);
    const unit = math.isUnit(x0) ? x0.formatUnits() : null;
    const xn = unit ? x0.toNumber(unit) : x0;
    if (typeof xn !== 'number' || !isFinite(xn)) throw new Error('A derivative needs a number or a quantity to work it out at.');
    const h = Math.pow(2.2e-16, 1 / (order + 2)) * Math.max(Math.abs(xn), 1);
    const at = t => unit ? math.unit(xn + t * h, unit) : xn + t * h;
    let sum = null, binom = 1;
    for (let k = 0; k <= order; k++) {
      const term = math.multiply(f(at(order / 2 - k), ...rest), (k % 2 ? -1 : 1) * binom);
      sum = sum === null ? term : math.add(sum, term);
      binom = binom * (order - k) / (k + 1);
    }
    return math.divide(sum, math.pow(unit ? math.unit(h, unit) : h, order));
  }
  function deriv__(args, m, scope) {
    const name = args[0] && args[0].type === 'SymbolNode' ? args[0].name : null;
    const order = args[1] && args[1].type === 'ConstantNode' ? +args[1].value : 1;
    if (!name) throw new Error('A derivative is written after the name of a function: f′(x), or f\'(x) as typed.');
    if (args.length < 3) throw new Error('Say where to work out the derivative: ' + name + '′(x), with a value or a variable in the brackets.');
    const vals = args.slice(2).map(a => a.compile().evaluate(scope));
    const { f, def } = derivSource(name, scope, vals.length);
    return derivAt(f, def, order, vals, scope);
  }
  deriv__.rawArgs = true;
  // The function a prime belongs to: one defined on the sheet (with its formula), or a built-in one such as sin
  function derivSource(name, scope, nargs) {
    const own = scope.has(name) ? scope.get(name) : undefined;
    if (typeof own === 'function') return { f: own, def: fnDefs.get(name) || null };
    if (own === undefined && typeof math[name] === 'function' && nargs <= 1) return { f: math[name], def: { params: ['x__'], body: (name === 'ln' ? 'log' : name) + '(x__)' } };
    if (own !== undefined) throw new Error(name + '′ is a derivative, but ' + name + ' is a value here, not a function. Define ' + name + ' as a function above, like ' + name + '(t) := …, and write ' + name + '′(t).');
    throw new Error(name + '′ needs a function ' + name + ' defined above, like ' + name + '(x) := x^2.');
  }
  function derivAt(f, def, order, vals, scope) {
    // a solution from odesolve knows its own derivatives
    if (typeof f.__deriv === 'function' && vals.length === 1) return f.__deriv(order, vals[0]);
    if (def && def.params.length === vals.length) {
      const d = symbolicDeriv(def, order, scope);
      if (d) {
        const local = new Map(def.params.map((p, i) => [p, vals[i]]));
        const sc = layered(scope, local);
        try { return mergeUnits(absTemp(prepare(d, sc, new Set(def.params)).evaluate(sc))); } catch (e) { /* numerically instead */ }
      }
    }
    return mergeUnits(absTemp(numericDeriv(f, vals, order)));
  }
  // f′ without brackets (derivfn__(f, order)): the derivative as a function of its own's
  // v := s′. For a matrix, A′ is still the transpose.
  function derivfn__(args, m, scope) {
    const name = args[0] && args[0].type === 'SymbolNode' ? args[0].name : null;
    const order = args[1] && args[1].type === 'ConstantNode' ? +args[1].value : 1;
    if (!name) throw new Error('A prime goes right after a name, like f′ or A′.');
    if (!scope.has(name) && typeof math[name] !== 'function') throw new Error(name + '′ needs a function ' + name + ' defined above, like ' + name + '(t) := …');
    const v = scope.has(name) ? scope.get(name) : null;
    // a matrix or vector: A' is its transpose, as it always was (Aᵀ, Ctrl+1, is the usual way)
    if (v !== null && (math.isMatrix(v) || Array.isArray(v))) return order % 2 ? math.transpose(v) : v;
    if (v !== null && typeof v !== 'function') throw new Error(name + '′ is a derivative, but ' + name + ' is a value here, not a function. Define ' + name + ' as a function above, like ' + name + '(t) := …, and write ' + name + '′(t). To transpose a matrix, use ᵀ (Ctrl+1).');
    const { f, def } = derivSource(name, scope, 1);
    return (...xs) => derivAt(f, def, order, xs, scope);
  }
  derivfn__.rawArgs = true;
  // 15% is 0.15 (pct__(15) inside)
  const pct__ = x => math.multiply(x, 0.01);
  try { math.import({ deriv__, derivfn__, pct__ }, { override: true }); } catch (e) {}

  // Constants every sheet starts with (a sheet can redefine them)
  const PREDEFINED = () => new Map([['g', math.unit(9.80665, 'm/s^2')]]);
  // fmt[i], when given: { sig, dec } for line i only (a region with its own number format)
  function evaluateSheet(lines, sig, off, fmt) {
    const scope = PREDEFINED(), failed = new Set();
    let box = null, boxId = null;
    // A solve block: guess values, then "Given", the equations written with ==, then find(…)
    let block = null;
    // names defined by earlier lines, to mark a second definition (often a mistake); find(…) results are meant to redefine
    const definedAt = new Map(), clearedNames = new Set();
    return lines.map((l, i) => {
      const g = off && off[i];
      if (!g) { box = null; boxId = null; }
      else if (g !== boxId) { box = { scope: new Map(scope), failed: new Set(failed) }; boxId = g; }
      const sc = g ? box.scope : scope, fl = g ? box.failed : failed;
      const known = [...sc.entries()];
      const t = String(l || '').trim(), isNote = t[0] === '"' || t[0] === '#';
      const tn = isNote ? t : normEval(t);
      const own = fmt && fmt[i], decWas = DEC, sigWas = sig, notWas = NOTATION;
      if (own) { if (own.dec !== undefined) DEC = own.dec; if (own.sig) sig = own.sig; if (own.notation) NOTATION = own.notation; }
      let r;
      lineDeadline = Date.now() + LINE_LIMIT; timedOut = false;
      try {
      if (!isNote && /^given:?$/i.test(t)) { block = { cons: [], n: 0 }; r = { kind: 'text', given: true, text: 'Given' }; }
      // clear(x, y): x and y are undefined from here down; clear() or clear all: every name defined above
      else if (!isNote && CLEAR_RE.test(t)) { const had = [...sc.keys()]; r = clearLine(t, sc, fl, definedAt); had.forEach(n => { if (!sc.has(n)) clearedNames.add(n); }); }
      else if (!isNote && /(^|[^\w$])odesolve\s*\(/.test(tn)) { r = odeLine(tn, sc, sig, block, fl); block = null; }
      else if (!isNote && /(^|[^\w$])(find|minerr)\s*\(/.test(tn)) { r = solveLine(tn, sc, sig, block, fl); block = null; }
      else if (!isNote && block && isIneqLine(tn)) {
        // x > 0 after Given: a constraint, kept by find and minerr
        let tx;
        try { tx = texOf(math.parse(tn), sc); } catch (e) { tx = null; }
        if (tx) { block.cons.push(tn); r = { kind: 'eq', tex: tx, constraint: ++block.n, ineq: true }; }
        else r = { kind: 'error', message: 'This constraint can’t be read. Write it like x > 0 or p_1 <= 10 bar.', short: 'can’t be read' };
      }
      else {
        r = evaluateLine(l, sc, sig, fl);
        if (block && !isNote && r.kind === 'eq') { block.cons.push(tn); r.constraint = ++block.n; }
      }
      } catch (e) {
        if (!e || !e.timeUp) throw e;
        r = { kind: 'error', message: e.message, short: 'took too long' };
        const dm = tn.match(/^([\w\s,]+?)\s*(?:\([^)]*\))?\s*:=/);
        if (dm) dm[1].split(',').map(x => x.trim()).filter(Boolean).forEach(n => fl.add(n));
      } finally { if (own) { DEC = decWas; sig = sigWas; NOTATION = notWas; } lineDeadline = Infinity; }
      // the time ran out somewhere inside (and another error was shown for it): say what really happened
      if (timedOut && r && r.kind === 'error') { r.message = 'This took longer than ' + (LINE_LIMIT / 1000) + ' s and was stopped. Make the work smaller: a shorter range, fewer steps or a better guess value.'; r.short = 'took too long'; }
      timedOut = false;
      // a name used after clear(…) took it away: said so
      if (r.kind === 'error' && clearedNames.size) {
        const um = /^(\S+) isn’t defined yet/.exec(r.short || '');
        if (um && clearedNames.has(um[1])) { r.message = um[1] + ' was cleared by clear(…) above this line. Define it again below the clear, or move the clear.'; r.short = um[1] + ' was cleared'; }
      }
      if (r.kind === 'def') (r.names || [r.name]).forEach(n => clearedNames.delete(n));
      if (r.kind === 'def' && r.name && !r.names) {
        if (definedAt.has(r.name)) r.redef = definedAt.get(r.name);
        definedAt.set(r.name, i);
      } else if (r.names) r.names.forEach(n => definedAt.set(n, i));
      if (g) r.off = true;
      r.known = known;
      return r;
    });
  }

  const CLEAR_RE = /^clear\s*(\(.*\)|\s+all)\s*$/i;
  function clearLine(t, scope, failed, definedAt) {
    const inner = (t.match(/^clear\s*\((.*)\)\s*$/i) || [])[1];
    const all = inner === undefined || !inner.trim() || /^\s*all\s*$/i.test(inner);
    if (all) {
      const base = PREDEFINED();
      [...scope.keys()].forEach(n => { if (base.has(n)) scope.set(n, base.get(n)); else scope.delete(n); });
      if (failed) failed.clear(); definedAt.clear();
      return { kind: 'eq', tex: '\\operatorname{clear}\\left(\\mathrm{all}\\right)', cleared: 'all' };
    }
    const names = inner.split(',').map(x => normEval(x.trim())).filter(Boolean);
    const bad = names.find(n => !NAME_RE.test(n));
    if (bad) return { kind: 'error', message: '“' + bad + '” is not a name. Write the names to clear, like clear(x, F_1), or clear() for all of them.', short: 'not a name' };
    const base = PREDEFINED(), gone = [];
    names.forEach(n => {
      if (scope.has(n) || (failed && failed.has(n))) gone.push(n);
      if (base.has(n)) scope.set(n, base.get(n)); else scope.delete(n);
      if (failed) failed.delete(n); definedAt.delete(n);
    });
    const tex = '\\operatorname{clear}\\left(' + names.map(symTex).join(',\\,') + '\\right)';
    const not = names.filter(n => !gone.includes(n));
    return not.length
      ? { kind: 'error', tex, message: not.join(', ') + (not.length > 1 ? ' aren’t' : ' isn’t') + ' defined above, so there is nothing to clear.', short: 'nothing to clear' }
      : { kind: 'eq', tex, cleared: names };
  }

  /* ---------- Solve blocks: find(x, y) solves the equations since "Given" for the unknowns ---------- */
  const NAME_RE = /^[A-Za-zÀ-ÖØ-öø-ɏ][\w$À-ÖØ-öø-ɏ]*$/;
  const pmatrix = a => a.length === 1 ? a[0] : '\\begin{pmatrix}' + a.join('\\\\') + '\\end{pmatrix}';
  function solveLine(line, scope, sig, block, failed) {
    const mm = line.match(/^(?:(.+?)\s*:=\s*)?(find|minerr)\s*\(([^)]*)\)\s*(.*)$/);
    const m = mm ? [mm[0], mm[1], mm[3], mm[4]] : null, fnName = mm ? mm[2] : 'find';
    const lhs = m && m[1] ? m[1].split(',').map(x => x.trim()) : null;
    let tex = '';
    try {
      if (!m) throw new Error('Write find on its own, like x, y := find(x, y), or find(x) = to show the answer.');
      const names = m[2].split(',').map(x => x.trim()).filter(Boolean);
      if (!names.length) throw new Error('Put the unknowns in the brackets: find(x) or find(x, y).');
      names.concat(lhs || []).forEach(n => { if (!NAME_RE.test(n)) throw new Error('“' + n + '” is not a valid name.'); });
      const rest = m[3].trim();
      if (rest && !/^\??=/.test(rest)) throw new Error('Only = and a unit can follow find(…), like find(x) = mm.');
      const show = !lhs || !!rest, target = rest.replace(/^\??=/, '').trim();
      const findTex = '\\operatorname{' + fnName + '}\\left(' + names.map(symTex).join(',\\,') + '\\right)';
      if (lhs && lhs.length !== names.length) throw new Error('Put as many names before := as unknowns in find: ' + names.join(', ') + ' := find(' + names.join(', ') + ').');
      tex = (lhs ? pmatrix(lhs.map(symTex)) + ' \\coloneqq ' : '') + findTex;
      if (!block) throw new Error(fnName + ' needs a line with Given above it, then the equations written with == (Ctrl and +), like x^2 + y == 10.');
      if (!block.cons.length) throw new Error('There are no equations between Given and find. Write them with the bold equals: a == b.');
      const missing = names.filter(n => !scope.has(n));
      if (missing.length) throw new Error('Give ' + missing.join(' and ') + ' a guess value above Given, like ' + missing[0] + ' := 1' + (missing.length > 1 ? ' (one for each unknown)' : '') + '.');
      const sol = solveSystem(block.cons, names, scope, { minerr: fnName === 'minerr' });
      const vals = sol.values;
      if (lhs) lhs.forEach((n, k) => { scope.set(n, vals[k]); if (failed) failed.delete(n); });
      let valTex = null;
      if (show) valTex = pmatrix(vals.map(v => { try { return valueTex(target ? applyTarget(v, target, scope) : v, sig); } catch (e) { return valueTex(v, sig); } }));
      const note = sol.info || null;
      if (lhs) return { kind: 'def', name: lhs[0], names: lhs, tex, valTex, value: vals[0], values: vals, note };
      return { kind: 'eval', tex: tex + ' = ' + valTex, lhsTex: tex, valTex, value: vals[0], values: vals, note };
    } catch (e) {
      if (lhs && failed) lhs.forEach(n => failed.add(n));
      const msg = cleanError(e.message);
      const out = { kind: 'error', message: msg, short: e.solveShort || shortError(e.message) };
      if (tex) out.tex = tex + ' = ' + ec('?');
      return out;
    }
  }
  const toNum = v => {
    if (typeof v === 'number') return v;
    if (math.isUnit(v)) return v.value === null ? NaN : v.value;
    if (math.isComplex(v)) return Math.abs(v.im) <= 1e-12 * Math.max(1, Math.abs(v.re)) ? v.re : NaN;
    if (math.isBigNumber(v) || math.isFraction(v)) return Number(v);
    return NaN;
  };
  // An inequality at the top level of a line (not inside brackets): x > 0, p_1 <= 10 bar, 0 < x (for solve blocks)
  function topLevelIneq(line) {
    let d = 0;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '(' || c === '[') d++;
      else if (c === ')' || c === ']') d--;
      else if (d === 0 && (c === '<' || c === '>')) {
        const op = line[i + 1] === '=' ? c + '=' : c;
        if (line[i - 1] === '=' || line[i - 1] === '-' && c === '>') continue;
        return { at: i, op, len: op.length };
      }
    }
    return null;
  }
  const isIneqLine = t => !/:=|==/.test(t) && !!topLevelIneq(t) && !/(^|[^\w$])(find|minerr|odesolve)\s*\(/.test(t);
  // Levenberg–Marquardt on the equations scaled by their size, with the unknowns scaled by their guesses.
  // Inequalities after Given (x > 0, a + b <= 10 m) keep the answer on their side: a bound on an unknown keeps every step
  // inside it, any other inequality adds to the error while it doesn't hold; several starting points are tried before giving up.
  // opts.minerr: the usual minerr, the closest the equations can come (no error when they can't all hold exactly).
  function solveSystem(cons, names, scope, opts) {
    opts = opts || {};
    const guesses = names.map(n => scope.get(n));
    guesses.forEach((g, k) => { if (!(typeof g === 'number' || math.isUnit(g))) throw new Error('The guess for ' + names[k] + ' must be a number or a quantity, like ' + names[k] + ' := 1 m.'); });
    const eqs = [], ineqs = [];
    cons.forEach((c, i) => {
      const at = topLevelEqEq(c);
      if (at >= 0) {
        const L = c.slice(0, at).trim(), R = c.slice(at + 2).trim();
        const Ln = math.parse(L), Rn = math.parse(R);
        eqs.push({ L: prepare(Ln, scope).compile(), R: prepare(Rn, scope).compile(), i, zL: isZeroLit(Ln), zR: isZeroLit(Rn) });
        return;
      }
      const q = topLevelIneq(c);
      if (!q) return;
      const L = c.slice(0, q.at).trim(), R = c.slice(q.at + q.len).trim();
      if (!L || !R) throw new Error('Constraint ' + (i + 1) + ' after Given needs something on both sides, like x > 0.');
      const Ln = math.parse(L), Rn = math.parse(R);
      // a >= b (or a > b) is kept as a − b ≥ 0; a < b as b − a > 0
      const ge = q.op[0] === '>';
      ineqs.push({ L: prepare(Ln, scope).compile(), R: prepare(Rn, scope).compile(), ge, strict: q.len === 1, i, Ln, Rn, text: c });
    });
    if (!eqs.length) { const x = new Error('A solve block needs at least one equation written with the bold equals (==); the inequalities only say on which side the answer must be.'); x.solveShort = 'no equation'; throw x; }
    const xs = guesses.map(g => Math.abs(toNum(g)) || 1);
    const make = (k, u) => { const g = guesses[k], v = u * xs[k]; if (typeof g === 'number') return v; const c = g.clone(); c.value = v; return c; };
    // bounds on single unknowns (x > 0, x <= 5 m, 2 < x), in the solver's scaled values
    const lo = names.map(() => -Infinity), hi = names.map(() => Infinity), loS = names.map(() => false), hiS = names.map(() => false);
    const usesUnknown = n => n.filter(z => z.type === 'SymbolNode' && names.includes(z.name)).length > 0;
    ineqs.forEach(q => {
      let v = null, k = -1, lower;
      if (q.Ln.type === 'SymbolNode' && names.includes(q.Ln.name) && !usesUnknown(q.Rn)) { k = names.indexOf(q.Ln.name); v = q.R; lower = q.ge; }
      else if (q.Rn.type === 'SymbolNode' && names.includes(q.Rn.name) && !usesUnknown(q.Ln)) { k = names.indexOf(q.Rn.name); v = q.L; lower = !q.ge; }
      if (k < 0) return;
      let b;
      try { const val = v.evaluate(scope); b = toNum(math.isUnit(val) ? val : val); if (math.isUnit(guesses[k]) !== math.isUnit(val)) b = NaN; else if (math.isUnit(val) && !val.equalBase(guesses[k])) b = NaN; } catch (e) { b = NaN; }
      if (!isFinite(b)) { const x = new Error('Constraint ' + (q.i + 1) + ' after Given (' + q.text + ') must compare ' + names[k] + ' with a value of the same kind, like ' + names[k] + ' > 0' + (math.isUnit(guesses[k]) ? ' ' + guesses[k].formatUnits() : '') + '.'); x.solveShort = 'constraint ' + (q.i + 1) + ' doesn’t fit'; throw x; }
      b /= xs[k]; q.bound = true;
      if (lower) { if (b > lo[k] || (b === lo[k] && q.strict)) { lo[k] = b; loS[k] = q.strict; } }
      else if (b < hi[k] || (b === hi[k] && q.strict)) { hi[k] = b; hiS[k] = q.strict; }
    });
    names.forEach((n, k) => { if (lo[k] > hi[k] || (lo[k] === hi[k] && (loS[k] || hiS[k]))) { const x = new Error('The constraints on ' + n + ' leave no room for it: nothing is both above ' + make(k, lo[k]) + ' and below ' + make(k, hi[k]) + '.'); x.solveShort = 'constraints contradict'; throw x; } });
    const margin = (b, strict) => strict ? 1e-9 * Math.max(1, Math.abs(b)) : 0;
    const project = u => u.map((x, k) => {
      let y = x;
      if (y < lo[k] + margin(lo[k], loS[k])) y = lo[k] + margin(lo[k], loS[k]);
      if (y > hi[k] - margin(hi[k], hiS[k])) y = hi[k] - margin(hi[k], hiS[k]);
      return y;
    });
    const work = new Map(scope);
    const setU = u => names.forEach((n, k) => work.set(n, make(k, u[k])));
    const eqSides = u => {
      tick();
      setU(u);
      return eqs.map(e => {
        let a = e.zL ? null : e.L.evaluate(work), b = e.zR ? null : e.R.evaluate(work);
        if (e.zL) a = zeroLike(math, b); if (e.zR) b = zeroLike(math, a);
        let d;
        try { d = math.subtract(a, b); }
        catch (err) {
          const x = new Error('Equation ' + (e.i + 1) + ' after Given has different units on its two sides, so it can never hold. ' + cleanError(err.message));
          x.solveShort = 'units differ in equation ' + (e.i + 1); throw x;
        }
        return [toNum(a), toNum(b), toNum(d)];
      });
    };
    // how far each inequality is from holding (0 when it holds), in the size of its sides
    const ineqGaps = (u, scI) => {
      setU(u);
      return ineqs.map((q, j) => {
        const a = q.L.evaluate(work), b = q.R.evaluate(work);
        let d;
        try { d = toNum(math.subtract(a, b)); }
        catch (err) { const x = new Error('Constraint ' + (q.i + 1) + ' after Given compares two different kinds of quantity. ' + cleanError(err.message)); x.solveShort = 'units differ in constraint ' + (q.i + 1); throw x; }
        const s = scI ? scI[j] : Math.max(Math.abs(toNum(a)), Math.abs(toNum(b))) || 1;
        const off = q.ge ? -d : d;
        return off > 0 ? off / s : 0;
      });
    };
    const n = names.length;
    const norm2 = r => r.reduce((t, x) => t + x * x, 0);
    const ok = r => r.every(Number.isFinite);
    const u0 = guesses.map((g, k) => toNum(g) / xs[k]);
    let s0;
    try { s0 = eqSides(project(u0)); } catch (e) { if (e.solveShort) throw e; s0 = null; }
    let sc = (s0 || eqs.map(() => [1, 1])).map(([a, b]) => Math.max(Math.abs(a), Math.abs(b)) || 1);
    // minerr: every equation counts the same (least squares), not in proportion to its size at the guesses
    if (opts.minerr) { const m = Math.max(...sc); sc = sc.map(() => m); }
    let scI = ineqs.map(() => 1);
    try { setU(project(u0)); scI = ineqs.map(q => Math.max(Math.abs(toNum(q.L.evaluate(work))), Math.abs(toNum(q.R.evaluate(work)))) || 1); } catch (e) {}
    const F = u => {
      try {
        const r = eqSides(u).map(([, , d], i) => d / sc[i]);
        // inequalities that are bounds are kept by the steps themselves; the others count as error while they don't hold
        return ineqs.length ? r.concat(ineqGaps(u, scI).map((g, j) => ineqs[j].bound ? 0 : g)) : r;
      } catch (e) { if (e.solveShort) throw e; return new Array(eqs.length + ineqs.length).fill(NaN); }
    };
    const mEq = eqs.length + ineqs.length;
    function attempt(start) {
      let u = project(start), r = F(u);
      if (!ok(r)) return null;
      let cost = norm2(r), lam = 1e-3;
      for (let it = 0; it < 300 && Math.max(...r.map(Math.abs)) > 1e-13; it++) {
        const J = r.map(() => new Array(n).fill(0));
        for (let k = 0; k < n; k++) {
          let h = 1e-7 * Math.max(Math.abs(u[k]), 1), up = u.slice(); up[k] += h;
          if (up[k] > hi[k]) { h = -h; up[k] = u[k] + h; }      // at an upper bound: the other way
          const rk = F(up);
          for (let i = 0; i < mEq; i++) J[i][k] = (rk[i] - r[i]) / h;
        }
        const A = [], gv = [];
        for (let a2 = 0; a2 < n; a2++) {
          A.push([]); let t = 0;
          for (let i = 0; i < mEq; i++) t += J[i][a2] * r[i];
          gv.push(t);
          for (let b2 = 0; b2 < n; b2++) { let v = 0; for (let i = 0; i < mEq; i++) v += J[i][a2] * J[i][b2]; A[a2].push(v); }
        }
        let accepted = false, step = null;
        for (let tries = 0; tries < 30 && !accepted; tries++) {
          const M = A.map((row, a2) => row.map((v, b2) => a2 === b2 ? v + lam * Math.max(v, 1e-12) : v));
          step = linSolve(M, gv.map(x => -x));
          if (step) {
            const un = project(u.map((x, k) => x + step[k])), rn = F(un);
            if (ok(rn) && norm2(rn) < cost) { step = un.map((x, k) => x - u[k]); u = un; r = rn; cost = norm2(rn); lam = Math.max(lam / 4, 1e-15); accepted = true; break; }
          }
          lam *= 6;
        }
        if (!accepted || Math.max(...step.map(Math.abs)) < 1e-15 * (1 + Math.max(...u.map(Math.abs)))) break;
      }
      const worst = Math.max(0, ...r.slice(0, eqs.length).map(Math.abs));
      const gaps = ineqs.length ? ineqGaps(u, scI) : [];
      const viol = Math.max(0, ...gaps);
      return { u, r, cost, worst, viol };
    }
    // starting points: the guesses (moved inside the bounds, mirrored at a bound they are outside of), then others around them
    const mirror = u => u.map((x, k) => x < lo[k] ? lo[k] + Math.max(lo[k] - x, 1e-3 * Math.max(1, Math.abs(lo[k]))) : x > hi[k] ? hi[k] - Math.max(x - hi[k], 1e-3 * Math.max(1, Math.abs(hi[k]))) : x);
    const starts = [mirror(u0)];
    if (ineqs.length || opts.minerr) {
      [-1, 2, 0.5, 10, 0.1, -2, -0.5].forEach(f => starts.push(mirror(u0.map(x => (x || 1) * f))));
      names.forEach((nm, k) => { if (isFinite(lo[k]) && isFinite(hi[k])) starts.push(u0.map((x, j) => j === k ? (lo[k] + hi[k]) / 2 : x)); });
    }
    const tolEq = 1e-6, tolIn = 1e-9;
    let best = null, bestOk = null;
    for (const st of starts) {
      const res = attempt(st);
      if (!res) continue;
      const good = res.worst < tolEq && res.viol < tolIn;
      if (good) { bestOk = res; break; }
      if (!best || res.worst + res.viol < best.worst + best.viol) best = res;
      if (!ineqs.length && !opts.minerr) break;     // as before: one start from the guesses
    }
    const out = bestOk || (opts.minerr ? best : null);
    if (!out) {
      if (best && best.worst < tolEq && best.viol >= tolIn) {
        const x = new Error('The equations can be solved, but not with ' + (ineqs.length > 1 ? 'all the constraints holding' : 'the constraint holding') + ' (' + ineqs.filter((q, j) => true).map(q => q.text).join(', ') + '). Try other guess values, or check the constraints.');
        x.solveShort = 'no solution that keeps the constraints'; throw x;
      }
      const worst = best ? best.worst : Infinity;
      if (ineqs.length && isFinite(worst)) {
        const x = new Error('No solution was found that keeps ' + (ineqs.length > 1 ? 'the constraints' : 'the constraint') + ' (' + ineqs.map(q => q.text).join(', ') + '). Check that the equations can hold on that side, try other guess values, or use minerr(…) for the closest answer.');
        x.solveShort = 'no solution that keeps the constraints'; throw x;
      }
      const x = new Error(isFinite(worst)
        ? 'No solution was found from these guess values (the equations are off by ' + +(worst * 100).toPrecision(2) + ' % at best). Try other guess values, check that the equations can all be true at once, or use minerr(…) for the closest answer.'
        : 'The equations can’t be worked out at the guess values. Try other guesses.');
      x.solveShort = 'no solution found'; throw x;
    }
    let info = eqs.length < n ? 'Fewer equations than unknowns: this is one of many solutions, the one nearest the guesses.' : null;
    if (opts.minerr) {
      const offBy = Math.max(out.worst, out.viol);
      info = offBy < tolEq ? 'minerr: the equations hold here exactly' + (ineqs.length ? ', with the constraints.' : '.')
        : 'minerr: the closest the equations come — they are off by ' + +(offBy * 100).toPrecision(2) + ' % here' + (out.viol >= tolIn ? ', and a constraint doesn’t quite hold' : '') + '.';
    }
    return { values: out.u.map((x, k) => absTemp(make(k, x))), info, offBy: Math.max(out.worst, out.viol) };
  }
  // Gaussian elimination with partial pivoting; null when the system is singular
  function linSolve(A, b) {
    const n = b.length, M = A.map((row, i) => row.concat([b[i]]));
    for (let c = 0; c < n; c++) {
      let p = c; for (let i = c + 1; i < n; i++) if (Math.abs(M[i][c]) > Math.abs(M[p][c])) p = i;
      if (!(Math.abs(M[p][c]) > 1e-300)) return null;
      [M[c], M[p]] = [M[p], M[c]];
      for (let i = c + 1; i < n; i++) { const f = M[i][c] / M[c][c]; for (let j = c; j <= n; j++) M[i][j] -= f * M[c][j]; }
    }
    const x = new Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) { let t = M[i][n]; for (let j = i + 1; j < n; j++) t -= M[i][j] * x[j]; x[i] = t / M[i][i]; }
    return x.every(Number.isFinite) ? x : null;
  }


  /* ---------- odesolve: a differential equation and its initial values after Given ---------- */
  // Given
  //   m*y''(t) + c*y'(t) + k*y(t) == F(t)
  //   y(0 s) == -20 cm
  //   y'(0 s) == 0 m/s
  //   y_s := odesolve(y(t), 100 s)
  // y_s is then a function: y_s(10 s) =, y_s'(10 s) =, and it can be plotted. The equation is solved numerically
  // (Dormand–Prince 5(4) with an adaptive step) in SI units; between steps, values come from Hermite interpolation.
  const odeCache = new Map();
  const isUse = (n, fname) => (n.type === 'FunctionNode' && n.fn.name === fname && n.args.length === 1)
    || (n.type === 'FunctionNode' && n.fn.name === 'deriv__' && n.args.length === 3 && n.args[0].type === 'SymbolNode' && n.args[0].name === fname);
  const useOrder = n => n.fn.name === 'deriv__' ? +n.args[1].value : 0;
  const useArg = n => n.fn.name === 'deriv__' ? n.args[2] : n.args[0];
  // What a calculation depends on, as text: the values of the names it uses, and the formulas of functions it calls
  function depKey(nodes, scope, seen, depth) {
    const out = [];
    nodes.forEach(node => node.traverse(n => {
      if (n.type !== 'SymbolNode' || seen.has(n.name)) return;
      seen.add(n.name);
      if (!scope.has(n.name)) return;
      const v = scope.get(n.name);
      if (typeof v === 'function') {
        const d = fnDefs.get(n.name);
        if (v.__key) out.push(n.name + '=' + v.__key);
        else if (d && depth < 6) { out.push(n.name + '(' + d.params + ')=' + d.body); try { out.push(depKey([math.parse(d.body)], scope, seen, depth + 1)); } catch (e) {} }
        else out.push(n.name + '=?' + Math.random());   // unknown function: don't reuse an earlier solution
      } else { try { out.push(n.name + '=' + math.format(v, { precision: 15 })); } catch (e) { out.push(n.name + '=' + String(v)); } }
    }));
    return out.join(';');
  }
  // A fast stand-in for an expression: plain numbers in SI units instead of quantities, for the many evaluations a
  // solver makes. Throws FAST_BAIL for anything it can't do (the slower calculation with units is used then).
  const FAST_BAIL = new Error('fast path not possible');
  const FAST_OPS = { add: (a, b) => a + b, subtract: (a, b) => a - b, multiply: (a, b) => a * b, divide: (a, b) => a / b, pow: Math.pow };
  const FAST_FNS = { sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, atan2: Math.atan2, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
    exp: Math.exp, log: Math.log, ln: Math.log, log10: Math.log10, sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, absbar__: Math.abs, timesum__: (...a) => a.reduce((x, y) => x + y), sign: Math.sign, min: Math.min, max: Math.max };
  function siNum(v) {
    if (typeof v === 'number') return v;
    if (!math.isUnit(v)) return null;
    if (v.value !== null) return v.value;
    return v.units.reduce((f, u) => f * Math.pow(u.unit.value * u.prefix.value, u.power), 1);
  }
  function fastCompile(node, scope, vars, depth) {
    const c = n => {
      switch (n.type) {
        case 'ParenthesisNode': return c(n.content);
        case 'ConstantNode': { const x = siNum(n.value); if (typeof x !== 'number') throw FAST_BAIL; return () => x; }
        case 'SymbolNode': {
          if (vars.has(n.name)) return vars.get(n.name);
          if (!scope.has(n.name)) { if (n.name === 'pi') return () => Math.PI; if (n.name === 'e') return () => Math.E; throw FAST_BAIL; }
          const x = siNum(scope.get(n.name)); if (typeof x !== 'number') throw FAST_BAIL; return () => x;
        }
        case 'OperatorNode': {
          const a = n.args.map(c);
          if (n.fn === 'unaryMinus') { const p = a[0]; return env => -p(env); }
          if (n.fn === 'unaryPlus') return a[0];
          const op = FAST_OPS[n.fn]; if (!op || a.length !== 2) throw FAST_BAIL;
          const p = a[0], q = a[1]; return env => op(p(env), q(env));
        }
        case 'FunctionNode': {
          const name = n.fn.name, args = n.args.map(c);
          if (name === 'pct__' && args.length === 1) { const p = args[0]; return env => p(env) * 0.01; }
          if (scope.has(name) && typeof scope.get(name) === 'function') {
            // a function defined on the sheet: its formula, with the arguments put in
            const d = fnDefs.get(name);
            if (!d || d.params.length !== args.length || depth > 8) throw FAST_BAIL;
            return fastCompile(prepare(math.parse(d.body), scope, new Set(d.params)), scope, new Map(d.params.map((p, i) => [p, args[i]])), depth + 1);
          }
          const mf = FAST_FNS[name];
          if (!mf || (name === 'log' && args.length !== 1)) throw FAST_BAIL;
          if (args.length === 1) { const p = args[0]; return env => mf(p(env)); }
          if (args.length === 2) { const p = args[0], q = args[1]; return env => mf(p(env), q(env)); }
          return env => mf(...args.map(p => p(env)));
        }
      }
      throw FAST_BAIL;
    };
    return c(node);
  }
  // One equation or a system: x_s, y_s := odesolve([x, y], t, 10 s) (or [x(t), y(t)], 10 s) solves as many differential
  // equations after Given as there are unknown functions; each function has its own order, initial values and unit,
  // and the equations may mix the functions and their derivatives, as in m_1*x''(t) == -k*(x(t) - y(t)).
  function odeLine(line, scope, sig, block, failed) {
    const NM = '[A-Za-zÀ-ÖØ-öø-ɏ][\\w$À-ÖØ-öø-ɏ]*';
    const m = line.match(new RegExp('^(?:(\\[?\\s*' + NM + '(?:\\s*[,;]\\s*' + NM + ')*\\s*\\]?)\\s*:=\\s*)?(odesolve\\s*\\(.*\\))\\s*$'));
    const lhs = m && m[1] ? m[1].replace(/^\s*\[|\]\s*$/g, '').split(/[,;]/).map(s => s.trim()) : null;
    let tex = '';
    const fail = (msg, short) => { const x = new Error(msg); x.solveShort = short; return x; };
    try {
      if (!m) throw fail('Write it as y_s := odesolve(y(t), 100 s), or x_s, y_s := odesolve([x, y], t, 100 s) for several functions. The solutions are then functions: y_s(5 s) =.', 'write name := odesolve(y(t), end)');
      const call = math.parse(m[2]);
      if (call.type !== 'FunctionNode' || call.args.length < 2 || call.args.length > 3) throw fail('odesolve takes the unknown function and where to stop, like odesolve(y(t), 100 s), or the functions, the variable and where to stop, like odesolve([x, y], t, 100 s).', 'wrong number of values in odesolve');
      // the unknown functions and the variable
      const flat = n => n.type === 'ArrayNode' ? n.items.reduce((o, it) => o.concat(it.type === 'ArrayNode' ? it.items : [it]), []) : [n];
      let fnames = null, tname = null;
      const takeFns = list => list.map(it => {
        if (it.type === 'FunctionNode' && it.args.length === 1 && it.args[0].type === 'SymbolNode') {
          if (tname && tname !== it.args[0].name) throw fail('All the unknown functions must have the same variable, like [x(t), y(t)].', 'different variables');
          tname = it.args[0].name; return it.fn.name;
        }
        if (it.type === 'SymbolNode') return it.name;
        throw fail('The unknown functions are written as names, like [x, y], or with their variable, like [x(t), y(t)].', 'write the unknowns as [x, y]');
      });
      if (call.args.length === 3) {
        if (call.args[1].type !== 'SymbolNode') throw fail('The second value of odesolve([x, y], t, end) is the variable, like t.', 'the variable is missing');
        tname = call.args[1].name;
        fnames = takeFns(flat(call.args[0]));
      } else if (call.args[0].type === 'SymbolNode') tname = call.args[0].name;   // odesolve(t, end): the unknowns come from the equations
      else {
        fnames = takeFns(flat(call.args[0]));
        if (!tname) throw fail('Give the variable: odesolve([x, y], t, 10 s), or odesolve([x(t), y(t)], 10 s).', 'the variable is missing');
      }
      const endNode = call.args[call.args.length - 1];
      // the variable and the unknowns are names here, even when they're also units (t is a tonne)
      const vn = new Set([tname].concat(fnames || []).filter(Boolean));
      tex = (lhs ? (lhs.length > 1 ? pmatrix(lhs.map(symTex)) : symTex(lhs[0])) + ' \\coloneqq ' : '') + '\\operatorname{odesolve}\\left(' +
        call.args.map(a => a.type === 'ArrayNode' ? pmatrix(flat(a).map(x => exprTex(x, scope, vn))) : exprTex(a, scope, a === endNode ? null : vn)).join(',\\, ') + '\\right)';
      if (!lhs) throw fail('Give the solution a name: y_s := odesolve(y(t), 100 s), or x_s, y_s := odesolve([x, y], t, 100 s). The solutions are functions, used as y_s(5 s) =.', 'give the solution a name');
      if (!block) throw fail('odesolve needs a line with Given above it, then the differential equations and their initial values written with == (Ctrl and +), like m*y\'\'(t) + k*y(t) == 0, y(0 s) == 1 cm and y\'(0 s) == 0 m/s.', 'needs Given above');
      if (!block.cons.length) throw fail('There are no equations between Given and odesolve. Write the differential equations and their initial values with the bold equals: a == b.', 'no equations after Given');
      const eqs = block.cons.map((c, i) => { const at = topLevelEqEq(c); return { L: math.parse(c.slice(0, at)), R: math.parse(c.slice(at + 2)), i }; });
      // the unknowns, when only the variable was given: every undefined function used with it, in order
      if (!fnames) {
        fnames = [];
        eqs.forEach(e => [e.L, e.R].forEach(s => s.traverse(n => {
          if (n.type !== 'FunctionNode') return;
          const nm = n.fn.name === 'deriv__' ? (n.args[0] && n.args[0].name) : n.fn.name;
          const arg = n.fn.name === 'deriv__' ? n.args[2] : n.args[0];
          if (nm && arg && arg.type === 'SymbolNode' && arg.name === tname && typeof scope.get(nm) !== 'function' && typeof math[nm] !== 'function' && !fnames.includes(nm)) fnames.push(nm);
        })));
        if (!fnames.length) throw fail('None of the equations after Given has an unknown function of ' + tname + ', like y(' + tname + ') or y\'\'(' + tname + ').', 'no unknown function');
      }
      if (new Set(fnames).size !== fnames.length) throw fail('An unknown function is listed twice in odesolve.', 'a function listed twice');
      const nf = fnames.length, list = fnames.join(', ');
      if (lhs.length !== nf) throw fail(nf > 1 ? 'Give one name for each of the ' + nf + ' unknown functions (' + list + '): ' + fnames.map(f => f + '_s').join(', ') + ' := odesolve([' + list + '], ' + tname + ', …).' : 'odesolve finds one function here (' + fnames[0] + '), so give it one name: ' + fnames[0] + '_s := odesolve(…).', 'one name per function');
      const which = n => { if (n.type !== 'FunctionNode') return -1; for (let i = 0; i < nf; i++) if (isUse(n, fnames[i])) return i; return -1; };
      const hasT = node => { let h = false; node.traverse(n => { if (n.type === 'SymbolNode' && n.name === tname) h = true; }); return h; };
      // sort the equations: differential equations, and initial values x(t0) == …, x'(t0) == …
      const odes = [], init = [];
      eqs.forEach(e => {
        const uses = [];
        [e.L, e.R].forEach(s => s.traverse(n => { if (which(n) >= 0) uses.push(n); }));
        if (!uses.length) throw fail('Equation ' + (e.i + 1) + ' after Given doesn’t use ' + (nf > 1 ? 'any of ' + list : fnames[0]) + '. Only the differential equations and their initial values go between Given and odesolve.', 'equation ' + (e.i + 1) + ' doesn’t use ' + (nf > 1 ? 'the unknowns' : fnames[0]));
        if (uses.some(u => hasT(useArg(u)))) { odes.push(e); return; }
        const lone = [e.L, e.R].findIndex(s => which(s) >= 0);
        if (uses.length !== 1 || lone < 0) throw fail('Equation ' + (e.i + 1) + ' after Given should be an initial value, like ' + fnames[0] + '(0 s) == 2 cm or ' + fnames[0] + '\'(0 s) == 0 m/s.', 'equation ' + (e.i + 1) + ' isn’t an initial value');
        const u = lone === 0 ? e.L : e.R, other = lone === 0 ? e.R : e.L;
        init.push({ f: which(u), k: useOrder(u), at: absTemp(prepare(useArg(u), scope).evaluate(scope)), val: absTemp(prepare(other, scope).evaluate(scope)), i: e.i });
      });
      if (!odes.length) throw fail('The differential equation' + (nf > 1 ? 's are' : ' is') + ' missing after Given: an equation with ' + fnames[0] + '(' + tname + ') or its derivatives, like ' + fnames[0] + '\'\'(' + tname + ') + ' + fnames[0] + '(' + tname + ') == 0.', 'no differential equation');
      if (odes.length !== nf) throw fail(nf === 1 ? 'There is more than one differential equation after Given for one unknown function. For a system, list all the unknowns: odesolve([x, y], ' + tname + ', …).'
        : 'There are ' + nf + ' unknown functions (' + list + ') but ' + odes.length + ' differential equation' + (odes.length === 1 ? '' : 's') + '. Give one equation for each unknown.', nf === 1 ? 'more than one differential equation' : odes.length + ' equations for ' + nf + ' unknowns');
      // each function's order: the highest derivative of it in the equations
      const ord = fnames.map(() => 0);
      odes.forEach(e => [e.L, e.R].forEach(s => s.traverse(x => { const i = which(x); if (i >= 0) ord[i] = Math.max(ord[i], useOrder(x)); })));
      const noDer = fnames.filter((f, i) => !ord[i]);
      if (noDer.length) throw fail(nf > 1 ? noDer.join(' and ') + ' appear' + (noDer.length === 1 ? 's' : '') + ' without a derivative in the equations; odesolve needs a derivative of each unknown function, like ' + noDer[0] + '\'(' + tname + ').'
        : 'The equation with ' + fnames[0] + '(' + tname + ') has no derivative of ' + fnames[0] + ', so it isn’t a differential equation. Write a derivative with a prime: ' + fnames[0] + '\'(' + tname + ').', nf > 1 ? 'no derivative of ' + noDer[0] : 'no derivative in the equation');
      // one initial value for each function and each order below its highest, all at the same point
      const byK = fnames.map(() => []);
      init.forEach(c => {
        if (c.k >= ord[c.f]) throw fail('The initial value in equation ' + (c.i + 1) + ' is for ' + fnames[c.f] + '\''.repeat(c.k) + ', but only ' + fnames[c.f] + (ord[c.f] > 1 ? ' up to its ' + (ord[c.f] - 1) + '. derivative' : '') + ' can be given, since ' + fnames[c.f] + ' appears up to its ' + ord[c.f] + '. derivative.', 'too many initial values');
        byK[c.f][c.k] = c;
      });
      const missing = []; fnames.forEach((f, i) => { for (let k = 0; k < ord[i]; k++) if (!byK[i][k]) missing.push(f + '\''.repeat(k) + '(…)'); });
      const need = ord.reduce((a, b) => a + b, 0);
      if (missing.length) throw fail((nf > 1 ? 'These equations need ' : 'An equation of order ' + ord[0] + ' needs ') + need + ' initial value' + (need > 1 ? 's' : '') + '. Missing: ' + missing.join(', ') + ', like ' + missing[0].replace('…', '0 s') + ' == ….', 'missing initial value' + (missing.length > 1 ? 's' : ''));
      const tEnd = absTemp(prepare(endNode, scope).evaluate(scope));
      const t0 = byK[0][0].at;
      byK.forEach(row => row.forEach(c => { try { if (!math.equal(c.at, t0)) throw 0; } catch (e) { throw fail('All the initial values must be at the same ' + tname + ', like ' + fnames[0] + '(0 s) and ' + fnames[0] + '\'(0 s).', 'initial values at different points'); } }));
      // units: SI numbers inside; tU is the SI unit of the variable, yU[i] that of function i
      const siU = v => math.isUnit(v) ? v.toSI().formatUnits() : '';
      const si = v => math.isUnit(v) ? v.toSI().toNumber() : v;
      const tU = siU(tEnd) || siU(t0);
      if (siU(t0) && siU(tEnd) && !math.unit(1, siU(t0)).equalBase(math.unit(1, siU(tEnd)))) throw fail('The start ' + math.format(t0) + ' and the end ' + math.format(tEnd) + ' are different kinds of quantity.', 'start and end don’t match');
      const U = fnames.map((f, i) => {
        const yU = siU(byK[i][0].val), out = [];
        for (let k = 0; k <= ord[i]; k++) { const a = yU ? math.unit(1, yU) : 1, b = tU ? math.pow(math.unit(1, tU), k) : 1; out.push(k ? math.divide(a, b) : a); }
        return out;
      });
      const asQ = (i, x, k) => (math.isUnit(U[i][k]) ? math.multiply(x, U[i][k]) : x);
      const toNum = (v, u) => {
        if (math.isUnit(v)) { if (!math.isUnit(u) || !v.equalBase(u)) throw 0; return v.toSI().toNumber(); }
        if (math.isUnit(u) && !(typeof v === 'number' && v === 0)) throw 0;
        return typeof v === 'number' ? v : NaN;
      };
      // the state: every function and its derivatives below the highest, one after the other
      const off = []; let N = 0; ord.forEach((n, i) => { off.push(N); N += n; });
      const Y0 = [];
      fnames.forEach((f, i) => { for (let k = 0; k < ord[i]; k++) {
        try { Y0.push(toNum(byK[i][k].val, U[i][k])); }
        catch (e) { throw fail('The initial value ' + f + '\''.repeat(k) + '(' + math.format(t0) + ') should be ' + quantityName(matDims(U[i][k])) + (math.isUnit(U[i][k]) ? ' (' + unitPretty(unitFromDims(matDims(U[i][k]))) + ')' : '') + ', to fit ' + f + '(' + tname + ') and ' + tname + '.', 'initial value has the wrong unit'); }
      } });
      const tn0 = si(t0), tn1 = si(tEnd);
      if (!(isFinite(tn0) && isFinite(tn1)) || tn0 === tn1) throw fail('odesolve needs an end point different from the start, ' + math.format(t0) + '.', 'end equals start');
      // the cached solution, if nothing it depends on has changed
      const key = line + '|' + block.cons.join('|') + '|' + depKey(odes.reduce((o, e) => o.concat([e.L, e.R]), [endNode]), scope, new Set(fnames.concat(tname)), 0) + '|' + Y0 + '|' + tn0;
      let sol = odeCache.get(key);
      if (!sol) {
        // each equation as L − R, with x(t), x′(t) … as the stand-ins ode__0__0, ode__0__1 …
        const nm = (i, k) => 'ode__' + i + '__' + k;
        const names = []; fnames.forEach((f, i) => { for (let k = 0; k <= ord[i]; k++) names.push(nm(i, k)); });
        // (a side that is just 0 is 0 in the other side's unit: the equation is the other side alone)
        const resids = odes.map(e => (isZeroLit(e.R) ? new math.ParenthesisNode(e.L) : isZeroLit(e.L) ? new math.ParenthesisNode(e.R)
          : new math.OperatorNode('-', 'subtract', [new math.ParenthesisNode(e.L), new math.ParenthesisNode(e.R)])).transform(x => {
          const i = which(x);
          if (i < 0) return x;
          if (useArg(x).type === 'SymbolNode' && useArg(x).name === tname) return new math.SymbolNode(nm(i, useOrder(x)));
          throw fail('In the differential equations, ' + fnames[i] + ' and its derivatives must be used at ' + tname + ' itself, like ' + fnames[i] + '(' + tname + ').', 'use ' + fnames[i] + '(' + tname + ')');
        }));
        const local = new Map(), sc = layered(scope, local), params = new Set(names.concat(tname));
        const setAt = (t, Y, z) => {
          local.set(tname, tU ? math.unit(t, tU) : t);
          fnames.forEach((f, i) => { for (let k = 0; k < ord[i]; k++) local.set(nm(i, k), asQ(i, Y[off[i] + k], k)); local.set(nm(i, ord[i]), asQ(i, z[i], ord[i])); });
        };
        const zero = fnames.map(() => 0);
        setAt(tn0, Y0, zero);
        const codes = resids.map(r => prepare(r, sc, params).compile());
        let fast = null;
        // env: the variable, then for each function its values from order 0 to its highest
        const envOf = (t, Y, z) => { const env = [t]; fnames.forEach((f, i) => { for (let k = 0; k < ord[i]; k++) env.push(Y[off[i] + k]); env.push(z[i]); }); return env; };
        const R = (t, Y, z) => {
          if (fast) { const env = envOf(t, Y, z); return fast.map(f => f(env)); }
          setAt(t, Y, z);
          return codes.map((code, j) => {
            let r;
            try { r = code.evaluate(sc); }
            catch (e) { throw /Units do not match|Unexpected type of argument/.test(e.message) ? fail('The two sides of ' + (nf > 1 ? 'differential equation ' + (odes[j].i + 1) : 'the differential equation') + ' have different units, so it can never hold. ' + cleanError(e.message), 'units differ in ' + (nf > 1 ? 'equation ' + (odes[j].i + 1) : 'the equation')) : e; }
            if (math.isUnit(r)) return r.toSI().toNumber();
            return typeof r === 'number' ? r : NaN;
          });
        };
        const span0 = Math.max(Math.abs(tn1 - tn0), 1e-12);
        const zScale = fnames.map((f, i) => Math.max(1e-12, ...Y0.slice(off[i], off[i] + ord[i]).map(Math.abs)) / Math.pow(span0, ord[i]));
        // the same equations in plain SI numbers, used when they give the same values as the calculation with units
        try {
          const vars = new Map([[tname, env => env[0]]].concat(names.map((n, q) => [n, env => env[q + 1]])));
          const fcs = resids.map(r => fastCompile(prepare(r, sc, params), sc, vars, 0));
          const tm = (tn0 + tn1) / 2, Ym = Y0.map((y, q) => y * 1.3 + 1e-3 * (q + 1)), close = (a, b) => Math.abs(a - b) <= 1e-9 * (Math.abs(a) + Math.abs(b)) + 1e-300;
          const pts = [[tn0, Y0, zero], [tn0, Y0, zScale], [tm, Ym, zScale.map(z => -0.7 * z)]];
          if (pts.every(([t, Y, z]) => { const env = envOf(t, Y, z), want = R(t, Y, z); return fcs.every((f, j) => close(f(env), want[j])); })) fast = fcs;
        } catch (e) { if (e !== FAST_BAIL && e.solveShort) throw e; }
        // the highest derivatives from the equations: Newton's method with a finite-difference Jacobian. The equations
        // are usually linear in them, so one step does; that is checked until it has held a few times
        let linear = 0, zPrev = zero.slice();
        const hs = zScale.slice();
        const fname = fnames[0];
        const highest = (t, Y) => {
          let z = zPrev.slice(), r = R(t, Y, z);
          if (!r.every(isFinite)) throw fail('The differential equation' + (nf > 1 ? 's' : '') + ' can’t be worked out at ' + tname + ' = ' + +t.toPrecision(4) + (tU ? ' ' + tU : '') + '.', 'equation fails at ' + tname + ' = ' + +t.toPrecision(3));
          for (let it = 0; it < 30; it++) {
            let J, dz;
            for (let rep = 0; rep < 3; rep++) {
              const h = hs.map((x, c) => Math.max(x, Math.abs(z[c])));
              J = r.map(() => new Array(nf).fill(0));
              for (let c = 0; c < nf; c++) { const zc = z.slice(); zc[c] += h[c]; const rc = R(t, Y, zc); for (let j = 0; j < nf; j++) J[j][c] = (rc[j] - r[j]) / h[c]; }
              dz = linSolve(J, r.map(x => -x));
              if (!dz) throw fail(nf > 1 ? 'The differential equations can’t be solved for the highest derivatives of ' + list + ' together; check that each unknown’s highest derivative appears in them.' : 'The differential equation doesn’t depend on ' + fname + '\''.repeat(ord[0]) + '(' + tname + '), so it can’t be solved for it.', nf > 1 ? 'can’t be solved for the derivatives' : 'can’t be solved for ' + fname + '\''.repeat(ord[0]));
              // the step for the Jacobian follows the size of the answer, so it keeps its precision from a start at rest
              let again = false;
              dz.forEach((d, c) => { const zt = Math.abs(z[c] + d); if (zt > 1e3 * h[c] && isFinite(zt)) { hs[c] = zt; again = true; } });
              if (!again) break;
            }
            const scaleR = r.map((x, j) => Math.abs(x) + J[j].reduce((s, a, c) => s + Math.abs(a * (z[c] + dz[c])), 0) + 1e-300);
            z = z.map((x, c) => x + dz[c]);
            if (linear > 5) { zPrev = z; return z; }
            r = R(t, Y, z);
            if (r.every((x, j) => Math.abs(x) <= 1e-10 * scaleR[j])) { if (it === 0) linear++; else linear = -1e9; zPrev = z; return z; }
            linear = -1e9;
            if (!z.every(isFinite)) break;
          }
          throw fail('The differential equation' + (nf > 1 ? 's' : '') + ' can’t be solved for the highest derivative' + (nf > 1 ? 's' : '') + ' at ' + tname + ' = ' + +t.toPrecision(4) + '.', 'can’t be solved at ' + tname + ' = ' + +t.toPrecision(3));
        };
        const F = (t, Y) => {
          const z = highest(t, Y), d = new Array(N);
          fnames.forEach((f, i) => { for (let k = 0; k < ord[i]; k++) d[off[i] + k] = k + 1 < ord[i] ? Y[off[i] + k + 1] : z[i]; });
          return { d, z };
        };
        // Dormand–Prince 5(4)
        const A = [[], [1 / 5], [3 / 40, 9 / 40], [44 / 45, -56 / 15, 32 / 9], [19372 / 6561, -25360 / 2187, 64448 / 6561, -212 / 729],
          [9017 / 3168, -355 / 33, 46732 / 5247, 49 / 176, -5103 / 18656], [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84]];
        const Cn = [0, 1 / 5, 3 / 10, 4 / 5, 8 / 9, 1, 1];
        const B5 = [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84, 0];
        const B4 = [5179 / 57600, 0, 7571 / 16695, 393 / 640, -92097 / 339200, 187 / 2100, 1 / 40];
        const dir = Math.sign(tn1 - tn0), span = Math.abs(tn1 - tn0), hmax = span / 50, rtol = 1e-9;
        const T = [tn0], Ys = [Y0.slice()];
        let f0 = F(tn0, Y0);
        const Zs = [f0.z];
        const big = Y0.map(Math.abs);
        let t = tn0, Y = Y0.slice(), h = span / 1000, steps = 0;
        while (dir * (tn1 - t) > span * 1e-12) {
          tick();
          if (++steps > 200000) throw fail('The solution needs too many steps; the equations may be stiff or blow up. Try a shorter range.', 'too many steps');
          h = Math.min(h, hmax, Math.abs(tn1 - t));
          const K = [f0.d];
          for (let s = 1; s < 7; s++) {
            const Yi = Y.map((y, j) => y + dir * h * A[s].reduce((acc, a, q) => acc + a * K[q][j], 0));
            K.push(s === 6 ? (f0.next = F(t + dir * h, Yi)).d : F(t + dir * h * Cn[s], Yi).d);
          }
          const Y5 = Y.map((y, j) => y + dir * h * B5.reduce((acc, b, q) => acc + b * K[q][j], 0));
          const Y4 = Y.map((y, j) => y + dir * h * B4.reduce((acc, b, q) => acc + b * K[q][j], 0));
          let err = 0;
          Y5.forEach((y, j) => { big[j] = Math.max(big[j], Math.abs(y)); const tol = rtol * Math.max(big[j], 1e-300) + 1e-300; err = Math.max(err, Math.abs(y - Y4[j]) / tol); });
          if (err <= 1 || h <= span * 1e-12) {
            t += dir * h; Y = Y5; f0 = f0.next;
            T.push(t); Ys.push(Y.slice()); Zs.push(f0.z);
          }
          h *= Math.min(5, Math.max(0.2, 0.9 * Math.pow(err || 1e-10, -1 / 5)));
          if (!Y.every(isFinite)) throw fail('The solution grows without bound before ' + tname + ' = ' + +tn1.toPrecision(4) + (tU ? ' ' + tU : '') + '.', 'solution blows up');
        }
        sol = { T, Ys, Zs, dir, highest };
        if (odeCache.size > 30) odeCache.clear();
        odeCache.set(key, sol);
      }
      // each solution as a function, with its derivatives: Hermite interpolation of each order and the next
      const { T, Ys, Zs, dir } = sol;
      const lo = Math.min(T[0], T[T.length - 1]), hi = Math.max(T[0], T[T.length - 1]);
      const valOf = (idx, i, k) => k < ord[i] ? Ys[idx][off[i] + k] : Zs[idx][i];
      const interp = (tq, i, k, nameI) => {
        if (!(tq >= lo - 1e-9 * (hi - lo) && tq <= hi + 1e-9 * (hi - lo))) throw new Error(nameI + ' is worked out from ' + tname + ' = ' + math.format(t0, { precision: 4 }) + ' to ' + math.format(tEnd, { precision: 4 }) + ' only.');
        let a = 0, b = T.length - 1;
        while (b - a > 1) { const mid = (a + b) >> 1; if (dir * (T[mid] - tq) <= 0) a = mid; else b = mid; }
        const h = T[b] - T[a]; if (!h) return valOf(a, i, k);
        const s = (tq - T[a]) / h, y0 = valOf(a, i, k), y1 = valOf(b, i, k);
        if (k >= ord[i]) {
          // the highest derivative straight from the equations, at the interpolated values of the lower ones
          if (sol.highest) { try { const Yq = new Array(N); fnames.forEach((f, j) => { for (let q = 0; q < ord[j]; q++) Yq[off[j] + q] = interp(tq, j, q, nameI); }); return sol.highest(tq, Yq)[i]; } catch (e) { /* in between instead */ } }
          return y0 + s * (y1 - y0);
        }
        const d0 = valOf(a, i, k + 1) * h, d1 = valOf(b, i, k + 1) * h, s2 = s * s, s3 = s2 * s;
        return (2 * s3 - 3 * s2 + 1) * y0 + (s3 - 2 * s2 + s) * d0 + (-2 * s3 + 3 * s2) * y1 + (s3 - s2) * d1;
      };
      const fns = lhs.map((name, i) => {
        const tNum = x => {
          if (math.isUnit(x)) { if (!tU || !x.equalBase(math.unit(1, tU))) throw new Error(name + ' takes ' + quantityName(tU ? math.unit(1, tU).dimensions : []) + ', like ' + name + '(1 ' + (tU || '') + ').'); return x.toSI().toNumber(); }
          if (typeof x !== 'number') throw new Error(name + ' takes a single value.');
          if (tU && x !== 0) throw new Error(name + ' takes ' + quantityName(math.unit(1, tU).dimensions) + ', like ' + name + '(1 ' + tU + ').');
          return x;
        };
        const fn = function (x) {
          if (arguments.length !== 1) throw new Error(name + ' takes one value, like ' + name + '(1' + (tU ? ' ' + tU : '') + ').');
          if (math.isMatrix(x) || Array.isArray(x)) return math.map(x, v => fn(v));
          return asQ(i, interp(tNum(x), i, 0, name), 0);
        };
        fn.__deriv = (k, x) => {
          if (math.isMatrix(x) || Array.isArray(x)) return math.map(x, v => fn.__deriv(k, v));
          if (k <= ord[i]) return asQ(i, interp(tNum(x), i, k, name), k);
          return numericDeriv(v => fn.__deriv(ord[i], v), [x], k - ord[i]);
        };
        fn.__key = key + '#' + i;
        scope.set(name, fn);
        if (failed) failed.delete(name);
        return fn;
      });
      const note = 'Solved numerically from ' + tname + ' = ' + math.format(t0, { precision: 4 }) + ' to ' + math.format(tEnd, { precision: 4 }) + ' in ' + (T.length - 1) + ' steps. Use ' + (nf > 1 ? 'them as ' + lhs.map(n => n + '(' + tname + ')').join(', ') + ', with a prime for a derivative.' : 'it as ' + lhs[0] + '(' + tname + '), and ' + lhs[0] + '\'(' + tname + ') for its derivative.');
      if (nf > 1) return { kind: 'def', name: lhs[0], names: lhs, tex, value: fns[0], values: fns, note };
      return { kind: 'def', name: lhs[0], tex, value: fns[0], note };
    } catch (e) {
      if (lhs && failed) lhs.forEach(n => failed.add(n));
      const out = { kind: 'error', message: cleanError(e.message), short: e.solveShort || shortError(e.message) };
      if (tex) out.tex = tex + ' ' + ec('?');
      return out;
    }
  }

  /* ---------- solve for a differential equation's symbolic solve ---------- */
  // y(t) := [y''(t) + 4*y(t) == 0; y(0) == -0.1; y'(0) == 0], solve, y   gives   y(t) = -0.1·cos(2·t)
  // For linear equations with constant coefficients (order 1 to 3), without units, whose right-hand side is zero, a
  // constant, or sines and cosines of t (resonance included). The formula found is then an ordinary function y(t).
  const ODE_SYM_RE = /^(?:([A-Za-zÀ-ÖØ-öø-ɏ][\w$À-ÖØ-öø-ɏ]*)\s*(?:\(\s*([A-Za-zÀ-ÖØ-öø-ɏ][\w$À-ÖØ-öø-ɏ]*)\s*\))?\s*:=\s*)?\[(.*)\]\s*,\s*solve\s*,\s*([A-Za-zÀ-ÖØ-öø-ɏ][\w$À-ÖØ-öø-ɏ]*)\s*$/;
  const odeSymCache = new Map();
  // complex numbers as [re, im]
  const cx = { add: (a, b) => [a[0] + b[0], a[1] + b[1]], mul: (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]],
    div: (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; }, abs: a => Math.hypot(a[0], a[1]) };
  // the k-th derivative of the polynomial with coefficients a (a[j] for r^j), at the complex point s
  const polyDer = (a, k, s) => { let out = [0, 0], pw = [1, 0]; for (let j = k; j < a.length; j++) { let f = 1; for (let q = 0; q < k; q++) f *= j - q; out = cx.add(out, cx.mul([a[j] * f, 0], pw)); pw = cx.mul(pw, s); } return out; };
  function polyRoots(a) {
    const n = a.length - 1;
    if (n === 1) return [[-a[0] / a[1], 0]];
    if (n === 2) {
      const [c, b, A] = a, D = b * b - 4 * A * c;
      if (D >= 0) { const s = Math.sqrt(D); return [[(-b + s) / (2 * A), 0], [(-b - s) / (2 * A), 0]]; }
      const s = Math.sqrt(-D) / (2 * A); return [[-b / (2 * A), s], [-b / (2 * A), -s]];
    }
    return math.polynomialRoot(...a).map(r => typeof r === 'number' ? [r, 0] : [r.re, r.im]);
  }
  const nfmt = x => { const v = +x.toPrecision(10); return Object.is(v, -0) ? '0' : String(v).replace(/e\+?/, ' * 10^'); };
  // a factor times the variable: 2 * t, but t and -t for 1 and -1
  const ktv = (x, tv) => { const s = nfmt(x); return s === '1' ? tv : s === '-1' ? '-' + tv : s + ' * ' + tv; };
  function solveOdeSymbolic(name, tvar, inner, fname, scope) {
    const fail = (msg, short) => { const x = new Error(msg); x.solveShort = short; return x; };
    // the rows of the vector: equations a == b, separated by ; (or , at the top level)
    const rows = []; let depth = 0, cur = '';
    for (const ch of inner) { if ('([{'.includes(ch)) depth++; if (')]}'.includes(ch)) depth--; if ((ch === ';' || ch === ',') && !depth) { rows.push(cur); cur = ''; } else cur += ch; }
    rows.push(cur);
    const eqs = rows.map(s => s.trim()).filter(Boolean).map((c, i) => {
      const at = topLevelEqEq(c);
      if (at <= 0) throw fail('Each row in the brackets is an equation with the bold equals ==, like ' + fname + '(0) == 1. Row ' + (i + 1) + ' isn’t one.', 'row ' + (i + 1) + ' isn’t an equation');
      return { L: math.parse(c.slice(0, at)), R: math.parse(c.slice(at + 2)), i, src: c.trim() };
    });
    // the variable: from the name in front, y(t), or from how the equation uses the function
    let tv = tvar;
    if (!tv) eqs.forEach(e => [e.L, e.R].forEach(s => s.traverse(n => { if (!tv && isUse(n, fname) && useArg(n).type === 'SymbolNode') tv = useArg(n).name; })));
    if (!tv) throw fail('Write the function with its variable in an equation, like ' + fname + '\'\'(t) + ' + fname + '(t) == 0.', 'no ' + fname + '(t) in the equations');
    const hasT = node => { let h = false; node.traverse(n => { if (n.type === 'SymbolNode' && n.name === tv) h = true; }); return h; };
    let ode = null; const init = [];
    eqs.forEach(e => {
      const uses = []; [e.L, e.R].forEach(s => s.traverse(n => { if (isUse(n, fname)) uses.push(n); }));
      if (!uses.length) throw fail('Row ' + (e.i + 1) + ' doesn’t use ' + fname + '.', 'row ' + (e.i + 1) + ' doesn’t use ' + fname);
      if (uses.some(u => hasT(useArg(u)))) { if (ode) throw fail('There is more than one differential equation in the brackets; solve finds one function.', 'more than one differential equation'); ode = e; return; }
      const lone = [e.L, e.R].findIndex(s => isUse(s, fname));
      if (uses.length !== 1 || lone < 0) throw fail('Row ' + (e.i + 1) + ' should be an initial value, like ' + fname + '(0) == 1 or ' + fname + '\'(0) == 0.', 'row ' + (e.i + 1) + ' isn’t an initial value');
      const u = lone === 0 ? e.L : e.R, other = lone === 0 ? e.R : e.L;
      init.push({ k: useOrder(u), at: prepare(useArg(u), scope).evaluate(scope), val: prepare(other, scope).evaluate(scope), i: e.i });
    });
    if (!ode) throw fail('The differential equation is missing from the brackets: a row with ' + fname + '(' + tv + ') and its derivatives.', 'no differential equation');
    let n = 0; [ode.L, ode.R].forEach(s => s.traverse(x => { if (isUse(x, fname)) n = Math.max(n, useOrder(x)); }));
    if (n < 1) throw fail('The equation has no derivative of ' + fname + ', so it isn’t a differential equation.', 'no derivative');
    if (n > 3) throw fail('solve finds formulas for equations up to the third order. For higher orders use Given … odesolve.', 'order above 3');
    const byK = []; init.forEach(c => { if (c.k >= n) throw fail('An equation of order ' + n + ' takes initial values for ' + fname + (n > 1 ? ' up to ' + fname + '\''.repeat(n - 1) : '') + ' only.', 'too many initial values'); byK[c.k] = c; });
    const missing = []; for (let k = 0; k < n; k++) if (!byK[k]) missing.push(fname + '\''.repeat(k) + '(…)');
    if (missing.length) throw fail('An equation of order ' + n + ' needs ' + n + ' initial value' + (n > 1 ? 's' : '') + '. Missing: ' + missing.join(', ') + '.', 'missing initial value' + (missing.length > 1 ? 's' : ''));
    const plain = v => typeof v === 'number' && isFinite(v);
    // With units: t is counted in the unit of the starting point (0 min → min) and y in the unit of its
    // starting value (0.3 gm → gm); the equation is solved in those plain numbers and the units are put back after.
    const unitName = u => { try { const v = u.simplify ? u.simplify() : u; return v.formatUnits().trim(); } catch (e) { return ''; } };
    const anyUnit = byK.some(c => math.isUnit(c.at) || math.isUnit(c.val));
    let Ut = '', Uy = '';
    if (anyUnit) {
      if (!math.isUnit(byK[0].at)) throw fail('Give the starting point of ' + tv + ' its unit, like ' + fname + '(0 s) == …, so solve knows what ' + tv + ' is measured in.', 'starting point needs a unit');
      Ut = unitName(byK[0].at);
      if (math.isUnit(byK[0].val)) Uy = unitName(byK[0].val);
      if (!Ut || (math.isUnit(byK[0].val) && !Uy)) throw fail('solve couldn’t read the units of the initial values.', 'units unclear');
      const UtN = math.unit(1, Ut), UyN = Uy ? math.unit(1, Uy) : 1;
      const num = (v, U, what) => { const r = math.divide(v, U); if (!math.isUnit(r)) return r; if (r.dimensions.every(d => Math.abs(d) < 1e-12)) return r.value; throw fail('The units of ' + what + ' don’t fit: it should be measured in ' + (math.isUnit(U) ? unitName(U) : 'plain numbers') + '.', 'units don’t fit'); };
      byK.forEach((c, k) => {
        c.at = num(c.at, UtN, 'the starting point');
        c.val = num(c.val, k ? math.divide(UyN, math.pow(UtN, k)) : UyN, fname + '\''.repeat(k) + '(' + tv + ')');
      });
    }
    const t0 = byK[0].at;
    if (!byK.every(c => plain(c.at) && plain(c.val))) throw fail('The initial values should be numbers, with or without units.', 'initial values aren’t numbers');
    if (!byK.every(c => Math.abs(c.at - t0) <= 1e-12 * Math.max(1, Math.abs(t0)))) throw fail('All the initial values must be at the same ' + tv + '.', 'initial values at different points');
    // the equation as L − R with f(t), f′(t) … as stand-ins, evaluated in plain numbers
    const names = []; for (let k = 0; k <= n; k++) names.push('ode__' + k);
    const uNode = u => math.parse('(1 ' + u + ')');
    const withUnit = (sym, u, k) => !u ? sym : new math.ParenthesisNode(new math.OperatorNode('*', 'multiply', [sym, k ? new math.OperatorNode('/', 'divide', [uNode(u), new math.OperatorNode('^', 'pow', [uNode(Ut), new math.ConstantNode(k)])]) : uNode(u)]));
    const isZero = nd => { const u = nd.type === 'ParenthesisNode' ? nd.content : nd; return u.type === 'ConstantNode' && u.value === 0; };   // … == 0 holds whatever the unit
    const resid = (isZero(ode.R) ? new math.ParenthesisNode(ode.L) : isZero(ode.L) ? new math.OperatorNode('-', 'unaryMinus', [new math.ParenthesisNode(ode.R)]) : new math.OperatorNode('-', 'subtract', [new math.ParenthesisNode(ode.L), new math.ParenthesisNode(ode.R)])).transform((x, path, parent) =>
      isUse(x, fname) ? (useArg(x).type === 'SymbolNode' && useArg(x).name === tv ? (anyUnit ? (Uy ? withUnit(new math.SymbolNode(names[useOrder(x)]), Uy, useOrder(x)) : (useOrder(x) ? new math.ParenthesisNode(new math.OperatorNode('/', 'divide', [new math.SymbolNode(names[useOrder(x)]), new math.OperatorNode('^', 'pow', [uNode(Ut), new math.ConstantNode(useOrder(x))])])) : new math.SymbolNode(names[0]))) : new math.SymbolNode(names[useOrder(x)])) : (() => { throw fail('In the differential equation, use ' + fname + ' at ' + tv + ' itself, like ' + fname + '(' + tv + ').', 'use ' + fname + '(' + tv + ')'); })())
      : (anyUnit && x.type === 'SymbolNode' && x.name === tv && !(parent && parent.type === 'FunctionNode' && path === 'fn')) ? withUnit(x, Ut, 0) : x);
    const local = new Map(), sc = layered(scope, local);
    const set = (t, Y) => { local.set(tv, t); names.forEach((nm, k) => local.set(nm, Y[k] || 0)); };
    set(0, []);
    const code = prepare(resid, sc, new Set(names.concat(tv))).compile();
    let rBase = null;
    const R = (t, Y) => {
      set(t, Y); let r = code.evaluate(sc);
      if (math.isUnit(r)) {
        if (!rBase) rBase = r; else if (!r.equalBase(rBase)) throw fail('The two sides of the differential equation have different units.', 'units don’t match');
        r = r.value;
      } else if (rBase) throw fail('The two sides of the differential equation have different units.', 'units don’t match');
      if (!plain(r)) throw fail(anyUnit || !math.isUnit(r) ? 'The equation doesn’t give a number.' : 'Give the initial values their units too, like ' + fname + '(0 s) == 2 m, so solve can work with the units.', anyUnit ? 'not a number' : 'initial values need units');
      return r;
    };
    const unitY = k => names.map((_, j) => j === k ? 1 : 0);
    const coef = t => names.map((_, k) => R(t, unitY(k)) - R(t, []));
    const a = coef(0.37), a2 = coef(1.91);
    const scaleA = Math.max(...a.map(Math.abs));
    if (!(scaleA > 0) || Math.abs(a[n]) < 1e-12 * scaleA) throw fail('The equation can’t be solved for ' + fname + '\''.repeat(n) + '(' + tv + ').', 'can’t be solved');
    const close = (x, y, s) => Math.abs(x - y) <= 1e-9 * (s || Math.max(Math.abs(x), Math.abs(y), 1));
    if (!a.every((x, k) => close(x, a2[k], scaleA))) throw fail('solve finds formulas when the factors in front of ' + fname + ' and its derivatives are constants. Here they change with ' + tv + '; use Given … odesolve instead.', 'not constant coefficients');
    const probe = [0.7, -1.3, 0.4, 2.1].slice(0, n + 1);
    if (!close(R(0.83, probe) - R(0.83, []), probe.reduce((s, v, k) => s + a[k] * v, 0), scaleA * 3)) throw fail('solve finds formulas for linear equations, where ' + fname + ' and its derivatives appear only to the first power. Use Given … odesolve for this one.', 'not linear: use odesolve');
    // the right-hand side g(t), fitted to a constant and the sines and cosines in the equation
    const g = t => -R(t, []);
    const oms = [];
    resid.traverse(x => {
      if (x.type !== 'FunctionNode' || !/^(sin|cos)$/.test(x.fn.name) || x.args.length !== 1 || !hasT(x.args[0])) return;
      try {
        const ac = prepare(x.args[0], sc, new Set(names.concat(tv))).compile(), at = t => { set(t, []); const v = ac.evaluate(sc); return math.isUnit(v) ? v.toNumber('rad') : v; };
        const w = at(1) - at(0);
        if (plain(w) && close(at(2) - at(0), 2 * w) && Math.abs(w) > 1e-12 && !oms.some(o => close(o, Math.abs(w)))) oms.push(Math.abs(w));
      } catch (e) {}
    });
    const basis = [() => 1].concat(...oms.map(w => [t => Math.cos(w * t), t => Math.sin(w * t)]));
    const ts = []; for (let j = 0; j < basis.length * 2 + 3; j++) ts.push(0.173 + 0.731 * j);
    const G = ts.map(g);
    const M = basis.map(f => basis.map(h => ts.reduce((s, t) => s + f(t) * h(t), 0))), rhs = basis.map(f => ts.reduce((s, t, j) => s + f(t) * G[j], 0));
    const fit = linSolve(M, rhs);
    const scaleG = Math.max(1e-300, ...G.map(Math.abs));
    const fitted = t => basis.reduce((s, f, j) => s + fit[j] * f(t), 0);
    if (!fit || ![0.05, 1.37, 2.71, 4.4].every(t => Math.abs(fitted(t) - g(t)) <= 1e-8 * Math.max(scaleG, scaleA))) throw fail('solve finds formulas when the right-hand side is zero, a constant, or sines and cosines of ' + tv + '. Use Given … odesolve for this one.', 'right-hand side too complex: use odesolve');
    // homogeneous part: one term per root of the characteristic polynomial, repeated roots times t, t²
    const roots = polyRoots(a), sR = Math.max(1, ...roots.map(cx.abs)), tol = 1e-7 * sR;
    roots.forEach(r => { if (Math.abs(r[1]) < tol) r[1] = 0; });
    const groups = [];
    roots.forEach(r => { const gr = groups.find(q => cx.abs([q.r[0] - r[0], q.r[1] - r[1]]) < tol); if (gr) gr.m++; else groups.push({ r: r.slice(), m: 1 }); });
    const T = (j, e) => (j ? (j === 1 ? tv : tv + '^' + j) + (e ? ' * ' : '') : '') + (e || '');
    const terms = [];   // homogeneous basis functions, as text
    groups.forEach(({ r, m }) => {
      if (r[1] < 0) return;   // the conjugate of a pair already taken
      const ex = Math.abs(r[0]) < tol ? '' : 'exp(' + ktv(r[0], tv) + ')';
      for (let j = 0; j < m; j++) {
        if (r[1] === 0) terms.push(T(j, ex) || '1');
        else { const b = ktv(r[1], tv); terms.push(T(j, (ex ? ex + ' * ' : '') + 'cos(' + b + ')')); terms.push(T(j, (ex ? ex + ' * ' : '') + 'sin(' + b + ')')); }
      }
    });
    // particular part: for a forcing e^(s t) at a root of multiplicity m, t^m e^(s t) / p^(m)(s)
    const mult = s => { const gr = groups.find(q => cx.abs([q.r[0] - s[0], q.r[1] - Math.abs(s[1])]) < tol); return gr ? gr.m : 0; };
    const part = [];   // [coefficient, text]
    if (Math.abs(fit[0]) > 1e-12 * scaleG) { const m = mult([0, 0]); part.push([fit[0] / polyDer(a, m, [0, 0])[0], T(m, '') || '1']); }
    oms.forEach((w, q) => {
      const P = fit[1 + 2 * q], Q = fit[2 + 2 * q];
      if (Math.abs(P) + Math.abs(Q) <= 1e-12 * scaleG) return;
      const m = mult([0, w]), z = cx.div([P, -Q], polyDer(a, m, [0, w]));
      part.push([z[0], T(m, 'cos(' + ktv(w, tv) + ')')], [-z[1], T(m, 'sin(' + ktv(w, tv) + ')')]);
    });
    // constants from the initial values: the k-th derivative of every term at t0
    const dAt = (txt, k) => { let nd = math.parse(txt); for (let q = 0; q < k; q++) nd = math.derivative(nd, tv); return nd.evaluate({ [tv]: t0 }); };
    const yp = k => part.reduce((s, [c, txt]) => s + c * dAt(txt, k), 0);
    const C = linSolve(byK.map((c, k) => terms.map(txt => dAt(txt, k))), byK.map((c, k) => c.val - yp(k)));
    if (!C) throw fail('The initial values don’t pin down a single solution.', 'no single solution');
    const all = terms.map((txt, j) => [C[j], txt]).concat(part);
    const big = Math.max(1e-300, ...all.map(([c]) => Math.abs(c)));
    const kept = all.filter(([c]) => Math.abs(c) > 1e-10 * big);
    // with units: t counted in Ut becomes t/Ut, and each term gets the unit of y
    const tUnit = txt => !anyUnit ? txt : math.parse(txt).transform((x, path, parent) => (x.type === 'SymbolNode' && x.name === tv && !(parent && parent.type === 'FunctionNode' && path === 'fn'))
      ? new math.OperatorNode('/', 'divide', [x, /^[A-Za-zΩµ°]+$/.test(Ut) ? new math.SymbolNode(Ut) : uNode(Ut)]) : x).toString();
    const yu = Uy ? ' ' + (/^[A-Za-zΩµ°]+$/.test(Uy) ? Uy : '(' + Uy + ')') : '';
    const expr = kept.length ? kept.map(([c, txt], j) => {
      const s = nfmt(Math.abs(c)) + yu, one = !yu && s === '1' && txt !== '1';
      return (c < 0 ? (j ? ' - ' : '-') : (j ? ' + ' : '')) + (txt === '1' ? s : (one ? '' : s + ' * ') + tUnit(txt));
    }).join('') : (yu ? '0' + yu : '0');
    return { expr, tv, eqs, roots: groups };
  }
  function odeSymbolicLine(m, scope, sig, failed) {
    const [, name0, tvar, inner, fname] = m;
    const name = name0 || null;
    let tex = '';
    try {
      if (name && name !== fname) throw Object.assign(new Error('The name in front should be the function being solved for: ' + fname + '(t) := […], solve, ' + fname + '.'), { solveShort: 'name ≠ ' + fname });
      const key = m[0] + '|' + depKey([math.parse('[' + inner.replace(/==/g, '+') + ']')], scope, new Set([fname, tvar || 't']), 0);
      let res = odeSymCache.get(key);
      if (!res) { res = solveOdeSymbolic(name, tvar, inner, fname, scope); if (odeSymCache.size > 50) odeSymCache.clear(); odeSymCache.set(key, res); }
      const tv = res.tv, params = new Set([tv]);
      const rowsTex = res.eqs.map(e => { try { return eqTex(e.src, scope); } catch (er) { return '\\text{?}'; } });
      const resTex = exprTex(math.parse(res.expr), new Map(), params);
      const headTex = (name ? symTex(name) + '\\left(' + symTex(tv) + '\\right) \\coloneqq ' : '') + '\\begin{bmatrix}' + rowsTex.join('\\\\') + '\\end{bmatrix}\\;\\xrightarrow{\\mathrm{solve},\\,' + symTex(fname) + '}\\;';
      tex = headTex + resTex;
      const symRes = { headTex, resTex, resText: plainFormula(res.expr) };
      if (!name) return Object.assign({ kind: 'eq', tex }, symRes);
      fnParams.set(name, [tv]);
      fnDefs.set(name, { params: [tv], body: res.expr });
      prepare(math.parse(name + '(' + tv + ') = ' + res.expr), scope, params).evaluate(scope);
      if (failed) failed.delete(name);
      return Object.assign({ kind: 'def', name, tex, note: 'Found the formula for ' + fname + '(' + tv + '). Use it like any function: ' + fname + '(1) =, ' + fname + '\'(1) =, or plot it.' }, symRes);
    } catch (e) {
      if (name && failed) failed.add(name);
      return { kind: 'error', message: cleanError(e.message), short: e.solveShort || shortError(e.message), tex: tex || undefined };
    }
  }

  /* ---------- Rearranging: solve  result = expr  for one symbol ---------- */
  function countSym(node, x) {
    let n = 0;
    node.traverse((c, path, parent) => {
      if (c.type === 'SymbolNode' && c.name === x && !(parent && parent.type === 'FunctionNode' && path === 'fn')) n++;
    });
    return n;
  }
  const has = (node, x) => countSym(node, x) > 0;
  const Op = (op, fn, a, b) => new math.OperatorNode(op, fn, b === undefined ? [a] : [a, b]);
  const Num = v => new math.ConstantNode(v);
  const Fn = (name, arg) => new math.FunctionNode(new math.SymbolNode(name), [arg]);
  const isConst = (node, v) => {
    const n = node.type === 'ParenthesisNode' ? node.content : node;
    return n.type === 'ConstantNode' && n.value === v;
  };

  function rearrange(resultSymbol, exprStr, target) {
    if (!/^[A-Za-zÀ-ÖØ-öø-ɏ][\w$À-ÖØ-öø-ɏ]*$/.test(target)) throw new Error('“' + target + '” isn’t a variable name.');
    let E = math.parse(exprStr);
    const count = countSym(E, target);
    if (count === 0) throw new Error(target + ' doesn’t appear in this formula.');
    if (count > 1) throw new Error(target + ' appears ' + count + ' times in this formula, so it can’t be broken out automatically.');
    if (has(E, resultSymbol)) throw new Error('The formula uses its own result, so it can’t be rearranged.');
    let L = new math.SymbolNode(resultSymbol);
    let notes = [];
    for (let guard = 0; guard < 200; guard++) {
      if (E.type === 'SymbolNode' && E.name === target) break;
      if (E.type === 'ParenthesisNode') { E = E.content; continue; }
      if (E.type === 'OperatorNode') {
        const [a, b] = E.args;
        const inA = has(a, target) && (E.args.length === 1 || !has(b, target));
        switch (E.fn) {
          case 'unaryPlus': E = a; continue;
          case 'unaryMinus': L = Op('-', 'unaryMinus', L); E = a; continue;
          case 'add': if (inA) { L = Op('-', 'subtract', L, b); E = a; } else { L = Op('-', 'subtract', L, a); E = b; } continue;
          case 'subtract': if (inA) { L = Op('+', 'add', L, b); E = a; } else { L = Op('-', 'subtract', a, L); E = b; } continue;
          case 'multiply': if (inA) { L = Op('/', 'divide', L, b); E = a; } else { L = Op('/', 'divide', L, a); E = b; } continue;
          case 'divide': if (inA) { L = Op('*', 'multiply', L, b); E = a; } else { L = Op('/', 'divide', a, L); E = b; } continue;
          case 'pow':
            if (inA) {
              if (isConst(b, 2)) { L = Fn('sqrt', L); notes.push('positive root'); }
              else if (isConst(b, 3)) L = Fn('cbrt', L);
              else if (isConst(b, 0.5)) L = Op('^', 'pow', L, Num(2));
              else { L = Op('^', 'pow', L, Op('/', 'divide', Num(1), b)); }
              E = a;
            } else {
              L = (a.type === 'SymbolNode' && a.name === 'e') ? Fn('ln', L) : Op('/', 'divide', Fn('ln', L), Fn('ln', a));
              E = b;
            }
            continue;
        }
        throw new Error('The operator “' + E.op + '” can’t be reversed automatically.');
      }
      if (E.type === 'FunctionNode' && E.args.length === 1) {
        const inv = { sqrt: l => Op('^', 'pow', l, Num(2)), cbrt: l => Op('^', 'pow', l, Num(3)), exp: l => Fn('ln', l), log: l => Fn('exp', l), ln: l => Fn('exp', l),
          log10: l => Op('^', 'pow', Num(10), l), sin: l => Fn('asin', l), cos: l => Fn('acos', l), tan: l => Fn('atan', l),
          asin: l => Fn('sin', l), acos: l => Fn('cos', l), atan: l => Fn('tan', l), abs: l => l }[E.fn.name];
        if (!inv) throw new Error('The function ' + E.fn.name + '() can’t be reversed automatically.');
        if (E.fn.name === 'abs') notes.push('assumes a positive value');
        if (['sin', 'cos', 'tan'].includes(E.fn.name)) notes.push('principal angle');
        L = inv(L); E = E.args[0];
        continue;
      }
      throw new Error(target + ' is inside something that can’t be reversed automatically.');
    }
    // (a / b) / c reads better as a / (b · c)
    for (let k = 0; k < 8; k++) {
      L = L.transform(n => {
        const un = x => x.type === 'ParenthesisNode' ? un(x.content) : x;
        if (n.type === 'OperatorNode' && n.fn === 'divide') {
          const a = un(n.args[0]);
          if (a.type === 'OperatorNode' && a.fn === 'divide') return Op('/', 'divide', a.args[0], Op('*', 'multiply', n.args[1], a.args[1]));
        }
        return n;
      });
    }
    return { expr: L.toString({ parenthesis: 'auto', implicit: 'show' }), notes };
  }

  // An equation L == R solved for target. A lone name on one side becomes the input (from);
  // otherwise L − R = 0 is rearranged and tidied
  function rearrangeEq(L, R, target) {
    const isName = s => /^[A-Za-zÀ-ÖØ-öø-ɏ][\w$À-ÖØ-öø-ɏ]*$/.test(s.trim());
    const nL = countSym(math.parse(L), target), nR = countSym(math.parse(R), target);
    if (nL + nR === 0) throw new Error(target + ' doesn’t appear in this equation.');
    if (nL + nR > 1) throw new Error(target + ' appears ' + (nL + nR) + ' times in this equation, so it can’t be broken out automatically.');
    if (isName(L) && L.trim() === target) return { expr: R, notes: [], from: null };
    if (isName(R) && R.trim() === target) return { expr: L, notes: [], from: null };
    if (isName(L) && nR) return Object.assign(rearrange(L.trim(), R, target), { from: L.trim() });
    if (isName(R) && nL) return Object.assign(rearrange(R.trim(), L, target), { from: R.trim() });
    const Z = 'ZERO__';
    const res = rearrange(Z, '(' + L + ') - (' + R + ')', target);
    const zero = n => n.type === 'SymbolNode' && n.name === Z;
    let node = math.parse(res.expr);
    for (let k = 0; k < 6; k++) {
      node = node.transform(n => {
        if (n.type === 'ParenthesisNode' && (n.content.type === 'SymbolNode' || n.content.type === 'ConstantNode')) return n.content;
        if (n.type !== 'OperatorNode' || n.args.length !== 2) return n;
        const [a, b] = n.args;
        if (n.fn === 'add' && zero(a)) return b;
        if (n.fn === 'add' && zero(b)) return a;
        if (n.fn === 'subtract' && zero(b)) return a;
        if (n.fn === 'subtract' && zero(a)) return new math.OperatorNode('-', 'unaryMinus', [b]);
        return n;
      });
    }
    if (has(node, Z)) throw new Error(target + ' can’t be broken out of this equation automatically.');
    return { expr: node.toString({ parenthesis: 'auto', implicit: 'show' }), notes: res.notes, from: null };
  }

  function formulaTex(f) {
    const params = new Set(f.variables.map(v => v.symbol));
    return symTex(f.result.symbol) + ' = ' + exprTex(math.parse(f.expression), new Map(), params);
  }

  function quantity(value, unit) {
    if (!unit) return String(value);
    if (/^1\s*\//.test(unit)) return value + ' / ' + unit.replace(/^1\s*\/\s*/, '');
    return value + ' ' + unit;
  }

  /* ---------- Fast re-runs for graphs: the sheet's definitions, with one variable swept ---------- */
  // Compiles each definition once; run(overrides, extra) recomputes every value with some variables replaced
  function makeRunner(lines) {
    const steps = lines.map(raw => {
      const t0 = String(raw).trim();
      if (!t0 || t0[0] === '"' || t0[0] === '#') return null;
      const line = normEval(t0);
      // solve blocks: Given, the equations after it, then find(…) or odesolve(…)
      if (/^given:?$/i.test(line)) return { given: true };
      if (/(^|[^\w$])odesolve\s*\(/.test(line)) return { ode: line };
      if (/(^|[^\w$])(find|minerr)\s*\(/.test(line)) return { find: line };
      if (isIneqLine(line)) return { con: line };
      if (ODE_SYM_RE.test(line)) return { sym: line };
      if (topLevelEqEq(line) > 0 && line.indexOf(':=') < 0) return { con: line };
      const di = line.indexOf(':=');
      if (di < 0) return null;
      const lhs = line.slice(0, di).trim(), rhs = line.slice(di + 2);
      const fm = lhs.match(/^([A-Za-zÀ-ÖØ-öø-ɏ][\w$À-ÖØ-öø-ɏ]*)\s*\(([^)]*)\)$/);
      if (fm) {
        const params = fm[2].split(',').map(x => x.trim()).filter(Boolean);
        fnDefs.set(fm[1], { params, body: rhs.trim() });
        return { fn: true, name: fm[1], src: lhs + ' = ' + rhs.trim(), params: new Set(params) };
      }
      // v[i] := …: worked out as on the sheet
      if (/^[A-Za-zÀ-ÖØ-öø-ɏ][\w$À-ÖØ-öø-ɏ]*\s*\[.+\]$/.test(lhs)) return { sym: line };
      const sp = splitShow(rhs);
      return { name: lhs, expr: sp.expr };
    });
    return function run(overrides, extra) {
      const scope = PREDEFINED();
      let block = null;
      for (const st of steps) {
        if (!st) continue;
        try {
          if (st.given) { block = { cons: [], n: 0 }; continue; }
          if (st.con) { if (block) block.cons.push(st.con); continue; }
          if (st.sym) { evaluateLine(st.sym, scope, 4, null); continue; }
          if (st.ode || st.find) { const b = block; block = null; st.ode ? odeLine(st.ode, scope, 4, b, null) : solveLine(st.find, scope, 4, b, null); continue; }
          if (st.fn) {
            if (!st.c) st.c = prepare(math.parse(st.src), scope, st.params).compile();
            st.c.evaluate(scope);
          } else if (overrides && overrides.has(st.name)) {
            scope.set(st.name, overrides.get(st.name));
          } else {
            // ranges (0 to 10 step 2) and formulas using them are worked out value by value, as on the sheet
            if (!st.node) { st.node = math.parse(rangeSyntax(st.expr)); st.ranged = /rangeTo__|rangeIn__|rangeNext__|rangeOne__|rangeMul__|\b(range|linspace)\s*\(/.test(st.node.toString()) || freeRanges(prepare(st.node, scope), scope).size > 0; }
            if (st.ranged) scope.set(st.name, evalNode(st.node, scope));
            else {
              if (!st.c) st.c = prepare(st.node, scope).compile();
              scope.set(st.name, absTemp(st.c.evaluate(scope)));
            }
          }
        } catch (e) { /* a definition that fails is skipped, as on the sheet */ }
      }
      if (extra) extra.forEach((v, k) => { if (!scope.has(k) || (overrides && overrides.has(k))) scope.set(k, v); });
      return scope;
    };
  }
  // An expression compiled for repeated evaluation in different scopes
  function compileExpr(expr, scope) {
    const node = math.parse(normEval(String(expr)));
    return prepare(node, scope).compile();
  }

  const hasDefault = v => v.default !== undefined && v.default !== null && String(v.default).trim() !== '';
  const inputLine = v => v.symbol + ' := ' + quantity(v.default, v.unit);
  // ?= shows the numbers put in; for fluid properties that's just the long call again, so = instead
  // = shows the result; ?= (subst) also shows the numbers put in, except for fluid properties, where that's just the long call again
  const resultLine = (f, subst) => f.result.symbol + ' := ' + f.expression + (subst && !/\b(HA)?Props(1)?SI\s*\(/.test(f.expression) ? ' ?=' : ' =') + (f.result.unit ? ' ' + f.result.unit : '');
  // Heading, every input that has a value, and the formula itself
  function formulaLines(f) {
    const out = ['" ' + f.name];
    for (const v of f.variables) if (hasDefault(v)) out.push(inputLine(v));
    out.push(resultLine(f));
    return out;
  }

  return { loneUnits, unitWord, setNotation, setTable, asciiNames, UNIT_COLOR, ERR_COLOR, CONST_COLOR, unitFromDims, quantityName, makeRunner, compileExpr, hasDefault, inputLine, resultLine, powerUnit, fixPowers, normalizeTypography, rearrange, rearrangeEq, setDecimals, shortTex, evaluateSheet, evaluateLine, setPreferredUnits, kindOf, tidyUnit, symTex, unitWordTex, unitStrTex, valueTex, splitShow, formulaTex, formulaLines, isUnitName };
}
if (typeof module !== 'undefined') module.exports = { createEngine };

// CoolProp functions for the formula engine: unit-aware inputs and outputs.
function createCoolPropBridge(math, getCP) {
  const J = 'J/kg', JK = 'J/(kg K)';
  const PURE = {
    T: 'K', Tmin: 'K', Tmax: 'K', Tcrit: 'K', T_critical: 'K', Ttriple: 'K', T_triple: 'K', T_reducing: 'K',
    P: 'Pa', pcrit: 'Pa', p_critical: 'Pa', P_critical: 'Pa', ptriple: 'Pa', p_triple: 'Pa', pmax: 'Pa', pmin: 'Pa', P_max: 'Pa', P_min: 'Pa',
    D: 'kg/m^3', Dmass: 'kg/m^3', rhomass_critical: 'kg/m^3', rhocrit: 'kg/m^3',
    H: J, Hmass: J, U: J, Umass: J, G: J, Gmass: J, S: JK, Smass: JK,
    C: JK, Cpmass: JK, CPMASS: JK, O: JK, Cvmass: JK, CVMASS: JK, Cp0mass: JK, CP0MASS: JK,
    A: 'm/s', speed_of_sound: 'm/s', V: 'Pa s', viscosity: 'Pa s', L: 'W/(m K)', conductivity: 'W/(m K)',
    I: 'N/m', surface_tension: 'N/m', M: 'kg/mol', molar_mass: 'kg/mol', molarmass: 'kg/mol', molemass: 'kg/mol',
    Dmolar: 'mol/m^3', Hmolar: 'J/mol', Smolar: 'J/(mol K)', Umolar: 'J/mol', Gmolar: 'J/mol', Cpmolar: 'J/(mol K)', Cvmolar: 'J/(mol K)',
    isobaric_expansion_coefficient: '1/K', isothermal_compressibility: '1/Pa', gas_constant: 'J/(mol K)'
  };
  const HUMID = {
    T: 'K', Tdb: 'K', T_db: 'K', Twb: 'K', T_wb: 'K', WetBulb: 'K', Tdp: 'K', T_dp: 'K', DewPoint: 'K',
    P: 'Pa', P_w: 'Pa', H: J, Hda: J, Hha: J, S: JK, Sda: JK, Sha: JK, V: 'm^3/kg', Vda: 'm^3/kg', Vha: 'm^3/kg',
    C: JK, cp: JK, Cha: JK, CV: JK, CVha: JK, M: 'Pa s', Visc: 'Pa s', mu: 'Pa s', K: 'W/(m K)', k: 'W/(m K)', Conductivity: 'W/(m K)',
    W: 'kg/kg', Omega: 'kg/kg', HumRat: 'kg/kg'
  };
  const unitFor = (map, key) => map[key] || null;
  const asUnitStr = u => u.replace(/^1\//, '1 / ');

  function toSI(map, key, v, fn) {
    if (typeof v === 'string') throw new Error(fn + ': the value for "' + key + '" must be a number or quantity, not text.');
    if (math.isUnit(v)) {
      const u = unitFor(map, key);
      if (u) {
        try { return v.toNumber(asUnitStr(u)); }
        catch (e) { throw new Error(fn + ': "' + key + '" needs a value in units like ' + u + ', not ' + v.formatUnits() + '.'); }
      }
      if (map === HUMID && /^(R|RH|RelHum)$/.test(key) && v.equalBase(math.unit('1 %'))) return v.toNumber('');
      return v.toSI().toNumber();
    }
    if (typeof v === 'number') return v;
    if (v && typeof v.toNumber === 'function') return v.toNumber();
    throw new Error(fn + ': "' + key + '" needs a number.');
  }
  function withUnit(map, key, x) {
    const u = unitFor(map, key);
    return u ? math.unit(x, asUnitStr(u)) : x;
  }
  function check(cp, x, call) {
    if (typeof x === 'number' && isFinite(x)) return x;
    let why = '';
    try { why = cp.get_global_param_string('errstring') || ''; } catch (e) {}
    why = why.replace(/\s*:\s*(HA)?PropsSI\(.*$/, '').replace(/^Initialize failed for backend:.*?error:\s*/, '');
    const m = why.match(/key \[([^\]]+)\] was not found/);
    if (m) why = '“' + m[1] + '” isn’t a CoolProp fluid or property name.';
    throw new Error(call + ' failed' + (why ? ': ' + why : '.'));
  }
  const str = (v, what, fn) => {
    if (typeof v !== 'string') throw new Error(fn + ': ' + what + ' must be text in quotes, like "' + (what === 'the fluid' ? 'Water' : 'T') + '".');
    return v;
  };

  function PropsSI(out, k1, v1, k2, v2, fluid) {
    if (arguments.length !== 6) throw new Error('PropsSI takes 6 values: PropsSI("D", "T", T, "P", p, "Water").');
    const cp = getCP();
    str(out, 'the output', 'PropsSI'); str(k1, 'the first input name', 'PropsSI'); str(k2, 'the second input name', 'PropsSI'); str(fluid, 'the fluid', 'PropsSI');
    const x = cp.PropsSI(out, k1, toSI(PURE, k1, v1, 'PropsSI'), k2, toSI(PURE, k2, v2, 'PropsSI'), fluid);
    return withUnit(PURE, out, check(cp, x, 'PropsSI'));
  }
  function Props1SI(fluid, out) {
    if (arguments.length !== 2) throw new Error('Props1SI takes 2 values: Props1SI("Water", "Tcrit").');
    const cp = getCP();
    str(fluid, 'the fluid', 'Props1SI'); str(out, 'the output', 'Props1SI');
    return withUnit(PURE, out, check(cp, cp.Props1SI(fluid, out), 'Props1SI'));
  }
  function HAPropsSI(out, k1, v1, k2, v2, k3, v3) {
    if (arguments.length !== 7) throw new Error('HAPropsSI takes 7 values: HAPropsSI("W", "T", T, "P", p, "R", RH).');
    const cp = getCP();
    [out, k1, k2, k3].forEach((k, i) => str(k, i ? 'each input name' : 'the output', 'HAPropsSI'));
    const x = cp.HAPropsSI(out, k1, toSI(HUMID, k1, v1, 'HAPropsSI'), k2, toSI(HUMID, k2, v2, 'HAPropsSI'), k3, toSI(HUMID, k3, v3, 'HAPropsSI'));
    return withUnit(HUMID, out, check(cp, x, 'HAPropsSI'));
  }
  return { PropsSI, Props1SI, HAPropsSI };
}
if (typeof module !== 'undefined') module.exports = { createCoolPropBridge };

