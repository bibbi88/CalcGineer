/* CalcGineer module: SimuMath, block diagrams simulated over time (the engine, SM, is in simumath-engine.js, before this).
   Runs as function (CG) { … }: CG.functions adds simu__ and simo__ for the formulas, CG.region the SimuMath region.

   A region's data: { title, blocks: [{ id, t, x, y, n: name, f: turned round, p: { param: text } }], wires: [{ a, b, i, m }],
     T, solver, h, hmax, rtol, N, out: 'fun' | 'vec' | 'tab', tn: name of the time vector, tab: name of the table,
     show: 'diagram' | 'scopes' | 'both' | 'small' }
   The lines it gives the sheet:
     smf__<id>_<k>(t) := …            the formulas in Function of time and Formula blocks
     sm__<id> := simu__("<id>", …)    runs the simulation (again only when something in it changed); its number
     x(t) := simo__(sm__<id>, "x", t) and so on: the results                                                            */
if (!CG.edit) throw new Error('SimuMath needs a newer version of CalcGineer.');
const math = CG.math, esc = CG.esc;
const MODEL = new Map(), RUNS = new Map(), LAST = new Map(), ERRS = new Map();
let runNo = 0;
const cleanId = id => String(id).replace(/\W/g, '');
const INF = /^\s*([-−+]?)\s*(inf|infinity|∞)\s*$/i;
const litOf = s => { const x = String(s == null ? '' : s).trim(), m = INF.exec(x); if (m) return /[-−]/.test(m[1]) ? -Infinity : Infinity; const y = x.replace(/−/g, '-'); return /^-?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(y) ? +y : null; };
const txt = (b, q) => { const v = b.p && b.p[q.k]; return v == null || (String(v).trim() === '' && q.kind !== 'text') ? q.def : v; };
const newId = d => { let n = 1; const s = new Set(d.blocks.map(b => b.id)); while (s.has('b' + n)) n++; return 'b' + n; };

/* ---------- values from the sheet: numbers in SI units with their dimensions ---------- */
const uText = d => { const s = ['kg', 'm', 's', 'A', 'K', 'cd', 'mol'], f = sg => d.map((x, i) => x * sg > 1e-9 ? s[i] + '^' + +(x * sg).toFixed(4) : '').filter(Boolean).join(' '); const a = f(1), b = f(-1); return (a || '1') + (b ? ' / (' + b + ')' : ''); };
const unitC = new Map();
const U = (v, d) => { if (!d || SM.dSame(d, SM.ZERO)) return v; const k = d.join(); let u = unitC.get(k); if (!u) { u = math.unit(1, uText(d).replace(/^1 \/ \((.*)\)$/, (m, x) => x.split(' ').map(y => y.replace('^', '^-')).join(' '))); unitC.set(k, u); } const r = u.clone(); r.value = v; return r; };
function conv(v) {
  if (v && math.isUnit(v)) { if (v.value == null) throw new Error('a unit without a number'); return { v: typeof v.value === 'number' ? v.value : +v.value, d: v.dimensions.slice(0, 7), ang: Math.abs(v.dimensions[7] || 0) > 1e-9 }; }
  if (v && (math.isMatrix(v) || Array.isArray(v))) { let d = null; const go = x => Array.isArray(x) ? x.map(go) : (() => { const c = conv(x); if (!d) d = c.d; return c.v; })(); const a = go(math.isMatrix(v) ? v.toArray() : v); return { v: a, d: d || SM.ZERO }; }
  if (typeof v === 'boolean') return { v: +v, d: SM.ZERO };
  if (typeof v === 'string' || typeof v === 'function' || v == null || (math.isComplex && math.isComplex(v))) throw new Error('not a real number');
  const n = +(v.valueOf ? v.valueOf() : v); if (Number.isNaN(n)) throw new Error('not a number');
  return { v: n, d: SM.ZERO };
}
const uShow = d => { if (!d || SM.dSame(d, SM.ZERO)) return ''; try { return CG.unitText(d); } catch (e) { return uText(d); } };

/* ---------- the lines for the sheet ---------- */
const SETS = [{ k: 'T', def: '10 s' }, { k: 'h', def: '' }, { k: 'hmax', def: '' }];
const outsOf = d => (d.blocks || []).filter(b => b.t === 'out').map(b => ({ b, v: String(txt(b, SM.B.out.params[0])).trim(), w: (b.p && b.p.w) || 'all' }));
const goodName = n => !!n && CG.validName(n);
function lines(d, id) {
  const cid = cleanId(id), out = [], args = [], slots = [], S = { id, d, slots, fns: [] };
  const put = (b, k, s) => { const l = litOf(s); if (l !== null) slots.push({ b, k, lit: l }); else { slots.push({ b, k, i: args.length, s: String(s) }); args.push('(' + s + ')'); } };
  SETS.forEach(q => { const s = String(d[q.k] == null || d[q.k] === '' ? q.def : d[q.k]).trim(); if (s) put('', q.k, s); });
  (d.blocks || []).forEach(b => {
    const D = SM.defOf(b); if (!D || D.route) return;
    D.params.forEach(q => {
      if (q.kind === 'expr') put(b.id, q.k, txt(b, q));
      else if (q.kind === 'fn') { const n = 'smf__' + cid + '_' + out.length, a = SM.fnArgs(b, q); out.push(n + '(' + a.join(', ') + ') := ' + txt(b, q)); slots.push({ b: b.id, k: q.k, i: args.length, fn: a.length, s: String(txt(b, q)) }); args.push(n); }
    });
  });
  MODEL.set(String(id), S);
  if (!(d.blocks || []).length) return [];
  const H = 'sm__' + cid;
  out.push(H + ' := simu__(' + ['"' + id + '"'].concat(args).join(', ') + ')');
  const seen = new Set(), O = outsOf(d).filter(o => goodName(o.v) && !seen.has(o.v) && seen.add(o.v)), kind = d.out || 'fun';
  O.filter(o => o.w !== 'all').forEach(o => out.push(o.v + ' := simo__(' + H + ', "' + o.v + '")'));
  const sig = O.filter(o => o.w === 'all');
  if (!sig.length) return out;
  if (kind === 'fun') sig.forEach(o => out.push(o.v + '(t) := simo__(' + H + ', "' + o.v + '", t)'));
  else if (kind === 'vec') { out.push(tName(d) + ' := simo__(' + H + ', "*t")'); sig.forEach(o => out.push(o.v + ' := simo__(' + H + ', "' + o.v + '")')); }
  else out.push(tabName(d) + ' := simo__(' + H + ', "*")');
  return out;
}
const tName = d => goodName(String(d.tn || '').trim()) ? String(d.tn).trim() : 't_sim';
const tabName = d => goodName(String(d.tab || '').trim()) ? String(d.tab).trim() : 'sim';

/* ---------- running it ---------- */
// a formula of the sheet as a function of plain numbers: with units when it needs them
function makeFn(f, dims, inDims) {
  const plain = (...a) => f(...a), unit = (...a) => f(...a.map((v, i) => U(v, inDims[i] || SM.ZERO)));
  const hasU = inDims.some(x => x && !SM.dSame(x, SM.ZERO));
  let err = null;
  for (const g of dims ? (hasU ? [unit, plain] : [plain]) : (hasU ? [plain, unit] : [plain])) for (const at of [0.37, 1.3, 0]) {
    try { const r = conv(g(...inDims.map((_, i) => at + i * 0.11))); return { d: r.d, f: (...a) => { try { return conv(g(...a)).v; } catch (e) { return NaN; } } }; } catch (e) { err = err || e; }
  }
  throw err || new Error('can’t be worked out');
}
function simu__(id, ...args) {
  const S = MODEL.get(String(id)); if (!S) throw new Error('This model is missing.');
  const d = S.d, by = new Map(d.blocks.map(b => [b.id, b])), V = new Map(), par = (b, k) => { const D = SM.defOf(by.get(b)); return D && D.params.find(q => q.k === k); };
  const where = s => s.b ? SM.label(by.get(s.b)) + ', ' + par(s.b, s.k).label : ({ T: 'Simulation time', h: 'Step', hmax: 'Longest step' })[s.k];
  const fail = (s, m) => { const e = new Error(where(s) + ': ' + m); if (s.b) e.blocks = [s.b]; ERRS.set(String(id), e); LAST.delete(String(id)); throw e; };
  let units = false;
  S.slots.forEach(s => {
    if (s.fn != null) { if (typeof args[s.i] !== 'function') fail(s, 'isn’t a formula.'); V.set(s.b + '#' + s.k, { fn: args[s.i], n: s.fn }); return; }
    let c; if (s.lit !== undefined) c = { v: s.lit, d: SM.ZERO }; else try { c = conv(args[s.i]); } catch (e) { fail(s, e.message + '.'); }
    const q = s.b ? par(s.b, s.k) : { time: 1 };
    if (q.time) { const w = SM.T1.map(x => x * q.time); if (!SM.dSame(c.d, SM.ZERO) && !SM.dSame(c.d, w)) fail(s, 'should be ' + (q.time > 0 ? 'a time' : 'a frequency') + '.'); if (q.time < 0 && c.ang && s.k !== 'w') c.v /= 2 * Math.PI; c.d = null; }
    else if (q.plain || q.angle) { if (!SM.dSame(c.d, SM.ZERO)) fail(s, 'should be a plain number.'); c.d = null; }
    else if (!SM.dSame(c.d, SM.ZERO)) units = true;
    V.set(s.b + '#' + s.k, c);
  });
  const G = (b, k) => V.get(b + '#' + k), opt = { T: G('', 'T').v, h: (G('', 'h') || {}).v, hmax: (G('', 'hmax') || {}).v, rtol: litOf(d.rtol) || 1e-6, solver: d.solver || 'rk45', N: litOf(d.N) || 500 };
  // the same model with the same numbers: the run there is
  const key = JSON.stringify([d.blocks.map(b => [b.id, b.t, b.p, 0]), d.wires.map(w => [w.a, w.b, w.i]), opt, [...V].map(([k, c]) => [k, c.fn ? 0 : c.v === Infinity ? 'i' : c.v === -Infinity ? '-i' : c.v, c.d])]);
  const old = LAST.get(String(id));
  if (old && old.key === key && old.fns.every(F => { const f = V.get(F.k).fn; return F.seen.every(([a, y]) => { let v; try { v = F.wrap(f)(...a); } catch (e) { v = NaN; } return Object.is(v, y); }); })) { ERRS.delete(String(id)); return old.no; }
  const val = (b, k) => { const c = V.get(b.id + '#' + k); if (c) return c.v; const q = SM.defOf(b).params.find(x => x.k === k); return txt(b, q); };
  const pd = (b, k) => { const c = V.get(b.id + '#' + k); if (!c || !units || !c.d) return null; return !Array.isArray(c.v) && (c.v === 0 || !isFinite(c.v)) ? null : c.d; };
  const fns = [], made = new Map();
  const fnFor = (b, k, inD) => {
    const kk = b.id + '#' + k, c = V.get(kk), ck = kk + JSON.stringify(inD); if (made.has(ck)) return made.get(ck);
    const isT = b.t === 'ft', id2 = Array.from({ length: c.n }, (_, i) => isT ? SM.T1 : inD[i] || SM.ZERO);
    const wrap = f => makeFn(f, units, id2).f; let r;
    try { r = makeFn(c.fn, units, id2); } catch (e) { const er = new Error(SM.label(b) + ': ' + e.message); er.blocks = [b.id]; throw er; }
    r.wrap = wrap; r.k = kk; made.set(ck, r); return r;
  };
  try {
    const dm = SM.dims(d, pd, n => { const o = {}; n.d.params.forEach(q => { const c = V.get(n.b.id + '#' + q.k); if (c && !c.fn) o[q.k] = c.v; }); return o; },
      (n, k, inD) => { if (!units || (n.b.t !== 'ft' && inD.some(x => !x))) return null; try { return fnFor(n.b, k, inD).d; } catch (e) { return null; } });
    const V2 = new Map();
    d.blocks.forEach(b => { const D = SM.defOf(b); if (!D || D.route) return; D.params.forEach(q => { if (q.kind !== 'fn') return;
      const inD = Array.from({ length: SM.insOf(b) }, (_, i) => dm.input(b.id, i)), r = fnFor(b, q.k, inD), F = { k: r.k, wrap: r.wrap, seen: [] }; let cnt = 0, st = 1;
      fns.push(F); V2.set(b.id, (...a) => { const y = r.f(...a); if (cnt++ % st === 0) { F.seen.push([a, y]); if (F.seen.length > 60) { F.seen = F.seen.filter((_, i) => i % 2 === 0); st *= 2; } } return y; }); }); });
    const run = SM.simulate(d, (b, k) => { const q = SM.defOf(b).params.find(x => x.k === k); return q && q.kind === 'fn' ? V2.get(b.id) : val(b, k); }, opt);
    run.key = key; run.fns = fns; run.units = units; run.dims = dm; run.T = opt.T; run.timeU = units || S.slots.some(s => !s.b && s.k === 'T' && s.lit === undefined);
    run.warn = run.warn.concat(dm.bad.map(x => ({ id: x.id, msg: SM.label(by.get(x.id)) + ': the units don’t fit together (' + (uShow(x.a) || 'a plain number') + ' and ' + (uShow(x.b) || 'a plain number') + ').' })));
    // the results by name
    run.outs = {};
    outsOf(d).forEach(o => {
      if (!goodName(o.v)) { run.warn.push({ id: o.b.id, msg: '“' + o.v + '” can’t be a name on the sheet.' }); return; }
      if (run.outs[o.v]) { run.warn.push({ id: o.b.id, msg: 'Two results have the name ' + o.v + '; only the first counts.' }); return; }
      const s = run.input(o.b.id, 0) || { y: run.t.map(() => 0), all: run.all.map(() => 0) }, dd = units && !dm.bad.length ? dm.input(o.b.id, 0) : null, ut = String(o.b.p && o.b.p.un || '').trim();
      let u = null; if (ut) { try { u = math.unit(1, ut.replace(/·/g, ' ')); } catch (e) { run.warn.push({ id: o.b.id, msg: '“' + ut + '” isn’t a unit.' }); } }
      if (u && dd && !SM.dSame(dd, u.dimensions.slice(0, 7))) { run.warn.push({ id: o.b.id, msg: o.v + ' is in ' + (uShow(dd) || 'plain numbers') + ', which can’t be given in ' + ut + '.' }); u = null; }
      const known = dd && !SM.dSame(dd, SM.ZERO);
      run.outs[o.v] = { y: s.y, all: s.all, w: o.w, d: known ? dd : null, u: known ? null : u, wrap: known ? v => U(v, dd) : u ? v => math.unit(v, ut.replace(/·/g, ' ')) : v => v };
    });
    run.no = ++runNo; run.id = String(id); RUNS.set(run.no, run); LAST.set(run.id, run); ERRS.delete(run.id);
    const mine = [...RUNS.values()].filter(r => r.id === run.id); while (mine.length > 4) RUNS.delete(mine.shift().no);
    return run.no;
  } catch (e) { ERRS.set(String(id), e); LAST.delete(String(id)); throw e; }
}
// a result: the function x(t), a column of its values, its last or largest value, or the table of all
function simo__(no, name, t) {
  const r = RUNS.get(+no); if (!r) throw new Error('The simulation hasn’t been run.');
  const tm = v => r.timeU ? U(v, SM.T1) : v;
  if (name === '*t') return math.matrix(r.t.map(v => [tm(v)]));
  if (name === '*') {
    const ks = Object.keys(r.outs).filter(k => r.outs[k].w === 'all');
    const col = k => { const o = r.outs[k]; if (o.u) return [k, String(o.u.formatUnits())]; return [k, o.d ? uText(o.d) : '']; };
    return CG.tableNow('t' + r.id, { name: 'sim', cols: [['t', r.timeU ? 's' : '']].concat(ks.map(col)).map(c => ({ name: c[0], unit: c[1] })), rows: r.t.map((v, i) => [v].concat(ks.map(k => r.outs[k].y[i]))) });
  }
  const o = r.outs[name]; if (!o) throw new Error('The model has no result ' + name + '.');
  if (arguments.length > 2) {
    if (t && (math.isMatrix(t) || Array.isArray(t))) return math.map(t, x => simo__(no, name, x));
    const x = conv(t); if (!SM.dSame(x.d, SM.ZERO) && !SM.dSame(x.d, SM.T1)) throw new Error(name + '(t) needs a time.');
    const T = r.all, n = T.length, v = x.v;
    if (v < -1e-9 * r.end || v > r.end * (1 + 1e-9)) throw new Error(name + '(t): the simulation runs from 0 to ' + CG.num(r.end) + ' s.');
    let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m] <= v) lo = m; else hi = m; }
    const f = T[hi] > T[lo] ? Math.min(1, Math.max(0, (v - T[lo]) / (T[hi] - T[lo]))) : 0;
    return o.wrap(o.all[lo] + (o.all[hi] - o.all[lo]) * f);
  }
  if (o.w === 'end') return o.wrap(o.y[o.y.length - 1]);
  if (o.w === 'max' || o.w === 'min') return o.wrap(o.all.concat(o.y).reduce((a, b) => o.w === 'max' ? Math.max(a, b) : Math.min(a, b)));
  return math.matrix(o.y.map(v => [o.wrap(v)]));
}
CG.functions({ simu__, simo__ });

/* ---------- drawing the diagram ---------- */
const COL = ['#3B82D6', '#D9672B', '#2E9E63', '#A259C4', '#C29A1D', '#D14B6A', '#2AA3A3', '#8A8F98'];
const PIC = {  // small curves, in a box of 32 × 22
  step: 'M2 18H14V4H30', ramp: 'M2 18H10L30 3', sine: 'M2 11C6 -3 12 -3 16 11S26 25 30 11', pulse: 'M2 18H7V4H14V18H21V4H28V18H30', saw: 'M2 18L10 4L18 18L26 4L30 11', chirp: 'M2 11C5 1 9 1 12 11S18 21 20 11S24 1 25 11S28 21 28 11S30 4 30 11', noise: 'M2 12L5 6L8 16L11 9L13 14L16 3L19 18L22 8L25 13L27 7L30 12',
  sat: 'M2 18H9L23 4H30M16 1V21M2 11H30', dead: 'M4 20L12 11H20L28 2', relay: 'M2 18H20V4M12 18V4H30', rate: 'M2 18L12 5H20L30 18', back: 'M4 19H14L26 3H18L6 19', quant: 'M3 19H9V14H15V9H21V4H29', lut: 'M3 19L10 12L17 10L29 3', abs: 'M4 4L16 19L28 4', sign: 'M3 18H16V4H29', delay: 'M2 18H7L14 5H20M12 18H17L24 5H30',
  zoh: 'M3 19H8V13H14V8H20V4H29', clock: 'M16 2A9 9 0 1 0 16 20A9 9 0 1 0 16 2M16 6V11L20 13', scope: 'M3 2H29V20H3ZM6 14C10 2 13 2 16 11S23 19 26 8', xy: 'M3 2H29V20H3ZM16 5A6 6 0 1 0 16 17A6 6 0 1 0 16 5', data: 'M4 3H28V19H4ZM4 8H28M12 3V19M20 3V19', stop: 'M11 3H21L27 8V15L21 20H11L5 15V8Z' };
const cut = (s, n) => { s = String(s); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const poly = s => { const m = /^\s*\[([^\];]+)\]\s*$/.exec(String(s)); if (!m) return null; const c = m[1].split(',').map(x => x.trim()); return c.map((x, i) => { const p = c.length - 1 - i; if (x === '0') return ''; return (x === '1' && p ? '' : cut(x, 6)) + (p ? 's' + (p > 1 ? '⁰¹²³⁴⁵⁶⁷⁸⁹'[p] || '^' + p : '') : ''); }).filter(Boolean).join('+').replace(/\+-/g, '−') || '0'; };
function face(b) {
  const p = k => { const q = SM.defOf(b).params.find(x => x.k === k); return String(txt(b, q)); };
  switch (b.t) {
    case 'const': return cut(p('v'), 10); case 'gain': return cut(p('k'), 11); case 'bias': return '+ ' + cut(p('c'), 7); case 'sum': return 'Σ'; case 'mul': return SM.ops(b).includes('/') ? '÷' : '×';
    case 'int': return '∫'; case 'der': return 'd/dt'; case 'neg': return '−u'; case 'sq': return 'u²'; case 'sqrt': return '√u'; case 'pow': return cut('u^' + p('n'), 8); case 'fun': return p('m'); case 'atan2': return 'atan2';
    case 'fu': return cut(p('f'), 13); case 'ft': return cut(p('f'), 13); case 'minmax': return p('m'); case 'cmp': return p('m').replace('>=', '≥').replace('<=', '≤'); case 'cmpc': return cut(p('m') + ' ' + p('c'), 9); case 'logic': return p('m').toUpperCase(); case 'not': return 'NOT';
    case 'pid': return 'PID'; case 'ss': return 'ẋ = Ax + Bu'; case 'z1': return '1/z'; case 'dint': return 'Σ·Tₛ'; case 'goto': case 'from': return cut(p('tag'), 9); case 'out': return cut(p('v'), 9);
  }
  return '';
}
const WIDE = { fu: 104, ft: 104, ss: 96, tf: 96, osc: 104, lag: 72, const: 60, bias: 72, out: 74, goto: 62, from: 62, disp: 84, pid: 60, delay: 60, switch: 52, note: 120 };
const sizeOf = b => { const n = SM.insOf(b), t = b.t; return { w: t === 'gain' ? Math.max(52, 28 + 6 * Math.min(11, String(txt(b, SM.B.gain.params[0])).length)) : t === 'tf' ? Math.max(76, Math.min(170, 24 + 7.5 * Math.max((poly(txt(b, SM.B.tf.params[0])) || 'num(s)').length, (poly(txt(b, SM.B.tf.params[1])) || 'den(s)').length))) : WIDE[t] || 52, h: t === 'note' ? 24 : t === 'goto' || t === 'from' || t === 'out' ? 28 : Math.max(t === 'tf' || t === 'osc' || t === 'lag' ? 48 : 40, 18 * n + 8) }; };
const inPos = (b, i) => { const s = sizeOf(b), n = SM.insOf(b); return { x: b.x + (b.f ? s.w : 0), y: b.y + s.h * (i + 1) / (n + 1), d: b.f ? 1 : -1 }; };
const outPos = b => { const s = sizeOf(b); return { x: b.x + (b.f ? 0 : s.w), y: b.y + s.h / 2, d: b.f ? -1 : 1 }; };
const frac = (a, b, w, h) => '<text class="sm-tx" x="' + w / 2 + '" y="' + (h / 2 - 6) + '">' + esc(a) + '</text><path class="sm-ln" d="M8 ' + h / 2 + 'H' + (w - 8) + '"/><text class="sm-tx" x="' + w / 2 + '" y="' + (h / 2 + 14) + '">' + esc(b) + '</text>';
function blockSvg(b, o) {
  o = o || {}; const { w, h } = sizeOf(b), D = SM.defOf(b), n = SM.insOf(b), t = b.t, run = o.run;
  let g = '';
  if (t === 'note') return '<g class="sm-b note' + (o.sel ? ' sel' : '') + '" data-b="' + b.id + '" transform="translate(' + b.x + ' ' + b.y + ')"><rect class="sm-hit" width="' + Math.max(40, String(txt(b, D.params[0])).length * 7 + 10) + '" height="24"/><text class="sm-note" x="4" y="16">' + esc(txt(b, D.params[0])) + '</text></g>';
  if (t === 'gain') g += '<path class="sm-bx" d="' + (b.f ? 'M' + w + ' 0V' + h + 'L0 ' + h / 2 + 'Z' : 'M0 0V' + h + 'L' + w + ' ' + h / 2 + 'Z') + '"/>';
  else if (t === 'goto' || t === 'from' || t === 'out') { const r = (t === 'from') !== !!b.f; g += '<path class="sm-bx' + (t === 'out' ? ' res' : ' tag') + '" d="' + (t === 'out' ? 'M14 0H' + (w - 14) + 'A14 14 0 0 1 ' + (w - 14) + ' ' + h + 'H14A14 14 0 0 1 14 0Z' : r ? 'M0 0H' + (w - 10) + 'L' + w + ' ' + h / 2 + 'L' + (w - 10) + ' ' + h + 'H0Z' : 'M10 0H' + w + 'V' + h + 'H10L0 ' + h / 2 + 'Z') + '"/>'; }
  else g += '<rect class="sm-bx' + (t === 'scope' || t === 'xy' || t === 'disp' ? ' look' : '') + '" width="' + w + '" height="' + h + '" rx="4"/>';
  if (t === 'tf') g += frac(poly(txt(b, D.params[0])) || 'num(s)', poly(txt(b, D.params[1])) || 'den(s)', w, h);
  else if (t === 'lag') g += frac(cut(txt(b, D.params[0]), 7), 'T·s + 1', w, h);
  else if (t === 'osc') g += frac('K·ω₀²', 's²+2ζω₀s+ω₀²', w, h);
  else if (t === 'disp') { const s = run && run.input(b.id, 0); g += '<text class="sm-tx" x="' + w / 2 + '" y="' + (h / 2 + 4) + '">' + (s ? valText(s.y[s.y.length - 1], unitOfIn(run, b.id, 0)) : '–') + '</text>'; }
  else if (t === 'switch') g += '<path class="sm-ln" d="' + (b.f ? 'M' + (w - 10) + ' ' + h / 4 + 'L14 ' + h / 2 + 'H4M' + (w - 10) + ' ' + h * 3 / 4 + 'h4' : 'M10 ' + h / 4 + 'L' + (w - 14) + ' ' + h / 2 + 'H' + (w - 4) + 'M10 ' + h * 3 / 4 + 'h-4') + '"/>';
  else if (PIC[t]) g += '<path class="sm-pic" transform="translate(' + (w - 32) / 2 + ' ' + (h - 22) / 2 + ')" d="' + PIC[t] + '"/>';
  else g += '<text class="' + (t === 'int' || t === 'sum' || t === 'mul' ? 'sm-big' : 'sm-tx') + '" x="' + (t === 'gain' ? w * (b.f ? 0.62 : 0.38) : t === 'sum' || t === 'mul' ? w / 2 + (b.f ? -5 : 5) : w / 2) + '" y="' + (h / 2 + (t === 'int' || t === 'sum' || t === 'mul' ? 7 : 4)) + '">' + esc(face(b)) + '</text>';
  const lab = t === 'sum' ? SM.signs(b).map(x => x === '-' ? '−' : '+') : t === 'mul' ? SM.ops(b).map(x => x === '/' ? '÷' : '×') : D.inl && n > 1 ? D.inl : null;
  if (lab) for (let i = 0; i < n; i++) g += '<text class="sm-pl" x="' + (b.f ? w - 8 : 8) + '" y="' + (h * (i + 1) / (n + 1) + 4) + '">' + esc(lab[i] || '') + '</text>';
  if (o.ports !== false) {
    for (let i = 0; i < n; i++) { const p = inPos(b, i); g += '<path class="sm-in' + (o.free && o.free(i) ? ' free' : '') + '" transform="translate(' + (p.x - b.x) + ' ' + (p.y - b.y) + ')' + (b.f ? ' scale(-1 1)' : '') + '" d="M-7 -4L0 0L-7 4"/>'; }
    if (o.edit) { for (let i = 0; i < n; i++) { const p = inPos(b, i); g += '<circle class="sm-port" data-pi="' + i + '" cx="' + (p.x - b.x) + '" cy="' + (p.y - b.y) + '" r="9"/>'; } if (SM.hasOut(b)) { const p = outPos(b); g += '<circle class="sm-dot" cx="' + (p.x - b.x) + '" cy="' + (p.y - b.y) + '" r="3"/><circle class="sm-port" data-po="1" cx="' + (p.x - b.x) + '" cy="' + (p.y - b.y) + '" r="10"/>'; } }
  }
  const nm = (b.n || '').trim() || (t === 'out' || t === 'goto' || t === 'from' || t === 'gain' || t === 'sum' || t === 'mul' || t === 'const' ? '' : D.name);
  if (nm) g += '<text class="sm-nm" x="' + w / 2 + '" y="' + (h + 13) + '">' + esc(cut(nm, 26)) + '</text>';
  return '<g class="sm-b t-' + t + (o.sel ? ' sel' : '') + (o.bad ? ' bad' : o.warn ? ' warn' : '') + '" data-b="' + b.id + '" transform="translate(' + b.x + ' ' + b.y + ')">' + (o.bad || o.warn ? '<title>' + esc(o.bad || o.warn) + '</title>' : '') + g + '</g>';
}
// a line between two ports: straight pieces, round the blocks when it goes back; m moves its middle piece
function route(p, q, m, lowest) {
  m = m || 0; const gap = (q.x - p.x) * p.d, st = p.d === -q.d && gap > 6 ? Math.min(14, gap / 2) : 14, sx = p.x + p.d * st, ex = q.x + q.d * st;
  if (p.d === -q.d && (ex - sx) * p.d >= -8) { if (Math.abs(p.y - q.y) < 0.6) return { pts: [[p.x, p.y], [q.x, q.y]], ax: 'x' }; const lo = Math.min(sx, ex), hi = Math.max(sx, ex), x = Math.max(lo, Math.min(hi, (p.x + q.x) / 2 + m)); return { pts: [[p.x, p.y], [x, p.y], [x, q.y], [q.x, q.y]], ax: 'x', c: 1 }; }
  if (p.d === q.d) { const x = (p.d > 0 ? Math.max(sx, ex) : Math.min(sx, ex)) + m; return { pts: [[p.x, p.y], [x, p.y], [x, q.y], [q.x, q.y]], ax: 'x', c: 1 }; }
  const y = (Math.abs(p.y - q.y) > 70 ? (p.y + q.y) / 2 : lowest + 26) + m;
  return { pts: [[p.x, p.y], [sx, p.y], [sx, y], [ex, y], [ex, q.y], [q.x, q.y]], ax: 'y', c: 1 };
}
// where the upright piece of a line goes when it hasn't been moved by hand: the free place nearest the middle, not over a block
function shift(d, w, a, b) {
  if (w.m) return w.m;
  const p = outPos(a), q = inPos(b, w.i), low = Math.max(a.y + sizeOf(a).h, b.y + sizeOf(b).h), r0 = route(p, q, 0, low);
  if (r0.ax !== 'x' || !r0.c) return 0;
  const hits = m => { const r = route(p, q, m, low), x = r.pts[1][0], y0 = Math.min(p.y, q.y), y1 = Math.max(p.y, q.y); return d.blocks.filter(k => { if (k.t === 'note') return false; const s = sizeOf(k); return x > k.x - 5 && x < k.x + s.w + 5 && y1 > k.y - 3 && y0 < k.y + s.h + 3; }).length; };
  let best = 0, n = hits(0); for (let k = 1; n && k <= 40; k++) for (const m of [-10 * k, 10 * k]) { const h = hits(m); if (h < n) { n = h; best = m; } }
  return best;
}
const rounded = pts => { let s = 'M' + pts[0].map(v => +v.toFixed(1)).join(' '); for (let i = 1; i < pts.length - 1; i++) { const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]], r = Math.min(5, Math.hypot(b[0] - a[0], b[1] - a[1]) / 2, Math.hypot(c[0] - b[0], c[1] - b[1]) / 2), u = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [p[0] + (q[0] - p[0]) / l * r, p[1] + (q[1] - p[1]) / l * r]; }, s1 = u(b, a), s2 = u(b, c); s += 'L' + s1.map(v => +v.toFixed(1)).join(' ') + 'Q' + b.map(v => +v.toFixed(1)).join(' ') + ' ' + s2.map(v => +v.toFixed(1)).join(' '); } return s + 'L' + pts[pts.length - 1].map(v => +v.toFixed(1)).join(' '); };
function wireSvg(d, o) {
  o = o || {}; const by = new Map(d.blocks.map(b => [b.id, b])), out = [], from = new Map();
  d.wires.forEach((w, k) => {
    const a = by.get(w.a), b = by.get(w.b); if (!a || !b || w.i >= SM.insOf(b)) return;
    const r = route(outPos(a), inPos(b, w.i), shift(d, w, a, b), Math.max(a.y + sizeOf(a).h, b.y + sizeOf(b).h)), D = rounded(r.pts);
    if (!from.has(w.a)) from.set(w.a, []); from.get(w.a).push(r);
    out.push('<g class="sm-w' + (o.sel && o.sel(k) ? ' sel' : '') + '" data-w="' + k + '" data-ax="' + r.ax + '"><path class="sm-wl" d="' + D + '"/>' + (o.edit ? '<path class="sm-wh" d="' + D + '"/>' : '') + '</g>');
  });
  // a dot where lines from the same output part
  from.forEach(rs => { if (rs.length < 2) return; const reach = rs.map(r => r.c ? r.pts[1][0] : r.pts[1][0] + 1e6 * Math.sign(r.pts[1][0] - r.pts[0][0])), seen = new Set();
    rs.forEach((r, i) => { if (r.c && !seen.has(r.pts[1][0]) && rs.some((q, j) => j !== i && (Math.abs(reach[j] - r.pts[0][0]) > Math.abs(reach[i] - r.pts[0][0]) + 1 || (reach[j] === reach[i] && (q.pts[2][1] - q.pts[1][1]) * (r.pts[2][1] - r.pts[1][1]) < 0)))) { seen.add(r.pts[1][0]); out.push('<circle class="sm-j" cx="' + r.pts[1][0] + '" cy="' + r.pts[1][1] + '" r="2.8"/>'); } }); });
  return out.join('');
}
function bounds(d) {
  if (!d.blocks.length) return { x: 0, y: 0, w: 200, h: 80 };
  let a = 1e9, b = 1e9, c = -1e9, e = -1e9; const by = new Map(d.blocks.map(x => [x.id, x]));
  d.blocks.forEach(k => { const s = sizeOf(k); a = Math.min(a, k.x); b = Math.min(b, k.y); c = Math.max(c, k.x + (k.t === 'note' ? String(txt(k, SM.B.note.params[0])).length * 7 : s.w)); e = Math.max(e, k.y + s.h + 16); });
  d.wires.forEach(w => { const p = by.get(w.a), q = by.get(w.b); if (!p || !q) return; route(outPos(p), inPos(q, w.i), shift(d, w, p, q), Math.max(p.y + sizeOf(p).h, q.y + sizeOf(q).h)).pts.forEach(([x, y]) => { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); e = Math.max(e, y); }); });
  return { x: a - 8, y: b - 8, w: c - a + 16, h: e - b + 16 };
}
const num = v => !isFinite(v) ? '–' : Math.abs(v) >= 1e5 || (v && Math.abs(v) < 1e-3) ? (+v.toPrecision(4)).toExponential().replace('e+', 'e').replace(/-/g, '−') : CG.num(v, 4);
const valText = (v, u) => num(v) + (u ? ' ' + u : '');
const unitOfIn = (run, id, i) => run && run.units && !run.dims.bad.length ? uShow(run.dims.input(id, i)) : '';

/* ---------- scopes ---------- */
const nice = r => { const e = Math.pow(10, Math.floor(Math.log10(r))), f = r / e; return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * e; };
const ticks = (a, b, n) => { const st = nice((b - a) / n), o = []; for (let v = Math.ceil(a / st - 1e-9) * st; v <= b + st * 1e-6; v += st) o.push(Math.abs(v) < st * 1e-6 ? 0 : v); return o; };
// what a scope block shows: its signals, with names and unit factors
function scopeData(d, run, b) {
  const by = new Map(d.blocks.map(x => [x.id, x])), L = [];
  for (let i = 0; i < SM.insOf(b); i++) {
    const s = run && run.input(b.id, i); if (!s) continue;
    const src = by.get(s.id), dm = run.units && !run.dims.bad.length ? run.dims.input(b.id, i) : null; let u = uShow(dm), k = 1; const un = String(b.p && b.p.un || '').trim();
    if (un) try { const q = math.unit(1, un.replace(/·/g, ' ')); if (dm && SM.dSame(dm, q.dimensions.slice(0, 7))) { u = un; k = 1 / q.value; } else if (!dm) u = un; } catch (e) { /* not a unit */ }
    const res = d.blocks.find(o => o.t === 'out' && d.wires.some(w => w.b === o.id && w.a === s.id));
    L.push({ n: (src.n || '').trim() || (res ? String(txt(res, SM.B.out.params[0])) : SM.label(src)), u, y: k === 1 ? s.all : s.all.map(v => v * k), c: COL[i % COL.length] });
  }
  return L;
}
function plotSvg(W, H, X, L, o) {
  o = o || {}; const ml = 52, mr = 10, mt = 8, mb = 24, pw = Math.max(40, W - ml - mr), ph = Math.max(30, H - mt - mb);
  let x0 = o.x0, x1 = o.x1; if (x0 == null) { x0 = Infinity; x1 = -Infinity; for (const v of X) { if (v < x0) x0 = v; if (v > x1) x1 = v; } } if (!(x1 > x0)) { x0 -= 0.5; x1 = x0 + 1; }
  let y0 = Infinity, y1 = -Infinity; L.forEach(s => { for (let i = 0; i < X.length; i++) if (o.xy || (X[i] >= x0 && X[i] <= x1)) { const v = s.y[i]; if (v < y0) y0 = v; if (v > y1) y1 = v; } });
  if (!isFinite(y0)) { y0 = 0; y1 = 1; } if (y1 - y0 < 1e-12 * Math.max(1, Math.abs(y1))) { const a = Math.abs(y1) * 0.1 || 1; y0 -= a; y1 += a; } else { const a = (y1 - y0) * 0.06; y0 -= a; y1 += a; }
  if (o.xy) { const a = (x1 - x0) * 0.05; x0 -= a; x1 += a; }
  const sx = v => ml + (v - x0) / (x1 - x0) * pw, sy = v => mt + (y1 - v) / (y1 - y0) * ph;
  let g = '';
  ticks(y0, y1, Math.max(2, ph / 34)).forEach(v => { g += '<path class="sm-gr' + (v === 0 ? ' z' : '') + '" d="M' + ml + ' ' + sy(v).toFixed(1) + 'h' + pw + '"/><text class="sm-ax" text-anchor="end" x="' + (ml - 5) + '" y="' + (sy(v) + 3.5).toFixed(1) + '">' + num(v) + '</text>'; });
  ticks(x0, x1, Math.max(2, pw / 80)).forEach(v => { g += '<path class="sm-gr' + (v === 0 ? ' z' : '') + '" d="M' + sx(v).toFixed(1) + ' ' + mt + 'v' + ph + '"/><text class="sm-ax" text-anchor="middle" x="' + sx(v).toFixed(1) + '" y="' + (mt + ph + 14) + '">' + num(v) + '</text>'; });
  g += '<rect class="sm-fr" x="' + ml + '" y="' + mt + '" width="' + pw + '" height="' + ph + '"/>';
  L.forEach(s => {
    let p = '', last = null;
    if (o.xy) for (let i = 0; i < X.length; i++) p += (i ? 'L' : 'M') + sx(X[i]).toFixed(1) + ' ' + sy(s.y[i]).toFixed(1);
    else {  // many points on the same pixel: only the first, the lowest, the highest and the last
      let i = 0; while (i < X.length && X[i] < x0) i++; if (i) i--;
      const put = k => { p += (p ? 'L' : 'M') + Math.max(-9e3, Math.min(9e3, sx(X[k]))).toFixed(1) + ' ' + sy(s.y[k]).toFixed(1); };
      for (; i < X.length;) { const px = Math.round(sx(X[i])); let j = i, a = i, b = i; while (j + 1 < X.length && Math.round(sx(X[j + 1])) === px) { j++; if (s.y[j] < s.y[a]) a = j; if (s.y[j] > s.y[b]) b = j; } [...new Set([i, Math.min(a, b), Math.max(a, b), j])].sort((m, n) => m - n).forEach(put); i = j + 1; if (last !== null && last > x1) break; last = X[j]; }
    }
    g += '<path class="sm-cv-l" clip-path="url(#' + (o.clip || 'smc') + ')" style="stroke:' + s.c + '" d="' + p + '"/>';
  });
  return { svg: '<svg class="sm-plot" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '"><defs><clipPath id="' + (o.clip || 'smc') + '"><rect x="' + ml + '" y="' + mt + '" width="' + pw + '" height="' + ph + '"/></clipPath></defs>' + g + '<g class="sm-cur"></g></svg>', ml, mt, pw, ph, x0, x1, y0, y1, sx, sy };
}
const legend = (L, at) => '<div class="sm-leg">' + L.map((s, i) => '<span><i style="background:' + s.c + '"></i>' + CG.nameHtml(s.n) + (s.u ? ' <small>[' + esc(s.u) + ']</small>' : '') + (at ? ' <b>' + num(at[i]) + '</b>' : '') + '</span>').join('') + '</div>';
function scopeStatic(d, run, b, W, H, clip) {
  if (b.t === 'xy') { const X = run.input(b.id, 0), Y = run.input(b.id, 1); if (!X || !Y) return ''; return plotSvg(W, H, X.all, [{ y: Y.all, c: COL[0] }], { xy: 1, clip }).svg; }
  const L = scopeData(d, run, b); return L.length ? legend(L) + plotSvg(W, H, run.all, L, { clip }).svg : '';
}
const scopesOf = d => d.blocks.filter(b => b.t === 'scope' || b.t === 'xy');
const solverName = d => (SM.SOLVERS.find(s => s[0] === (d.solver || 'rk45')) || SM.SOLVERS[0])[1].replace(/ \(.*$/, '');
const resNames = d => { const o = outsOf(d).filter(x => goodName(x.v)), a = o.filter(x => x.w === 'all'), k = d.out || 'fun', s = o.filter(x => x.w !== 'all').map(x => x.v); return (k === 'fun' ? a.map(x => x.v + '(t)') : k === 'vec' ? (a.length ? [tName(d)] : []).concat(a.map(x => x.v)) : a.length ? [tabName(d)] : []).concat(s); };

/* ---------- the block on the sheet ---------- */
function render(d, ctx) {
  const W = Math.max(320, ctx.w || 640), id = String(ctx.id), run = LAST.get(id), er = ERRS.get(id), errs = ctx.errors && ctx.errors.length ? ctx.errors : [], show = d.show || 'diagram';
  let h = '<div class="sm-box" data-sm="' + esc(id) + '" style="width:' + W + 'px"><div class="sm-head"><b>' + esc(d.title || 'SimuMath') + '</b><span>' + esc(solverName(d)) + ' · ' + esc(d.T || '10 s') + (run && run.stopped ? ' · stopped at ' + num(run.end) + ' s' : '') + '</span><button type="button" class="sm-open" data-sm-open="' + esc(id) + '">Open model</button></div>';
  if (errs.length) h += '<div class="sm-err">' + esc(er ? er.message : errs[0]) + '</div>';
  if (!d.blocks.length) h += '<div class="sm-empty">An empty model. Open it to add blocks.</div>';
  else if (show === 'diagram' || show === 'both') {
    const B = bounds(d), k = Math.min(1, W / B.w), bad = new Set(er && er.blocks || []);
    h += '<svg class="sm-svg" width="' + W + '" height="' + (B.h * k).toFixed(0) + '" viewBox="' + (B.x - Math.max(0, W / k - B.w) / 2) + ' ' + B.y + ' ' + (W / k) + ' ' + B.h + '">' + wireSvg(d) + d.blocks.map(b => blockSvg(b, { run, bad: bad.has(b.id) ? er.message : '' })).join('') + '</svg>';
  }
  if (run && !errs.length && (show === 'scopes' || show === 'both')) scopesOf(d).forEach((b, i) => { h += '<div class="sm-sc"><div class="sm-sct">' + esc(SM.label(b)) + '</div>' + scopeStatic(d, run, b, W, 190, 'smc' + cleanId(id) + i) + '</div>'; });
  const rn = resNames(d); let f = rn.length ? 'Gives ' + rn.map(n => '<code>' + CG.nameHtml(n) + '</code>').join(', ') : d.blocks.length ? 'No results for the sheet yet: add a To the sheet block.' : '';
  if (run && run.warn.length && !errs.length) f += (f ? '<br>' : '') + '<span class="sm-warnt">' + esc(run.warn[0].msg) + (run.warn.length > 1 ? ' (+' + (run.warn.length - 1) + ')' : '') + '</span>';
  return h + (f ? '<div class="sm-foot">' + f + '</div>' : '') + '</div>';
}

/* ---------- settings: the same in the inspector and in the editor ---------- */
const el = (tag, at, html) => { const e = document.createElement(tag); Object.assign(e, at || {}); if (html != null) e.innerHTML = html; return e; };
function settings(d, box, ch, redo) {
  const inp = (k, ph, title) => { const i = el('input', { className: 'sm-f', value: d[k] == null ? '' : d[k], placeholder: ph || '', title: title || '', spellcheck: false }); i.dataset.k = k; i.addEventListener('input', () => { d[k] = i.value; ch(); }); return i; };
  const sel = (k, opts, df) => { const s = el('select', { className: 'sm-f' }); s.dataset.k = k; opts.forEach(([v, t]) => s.appendChild(el('option', { value: v, textContent: t, selected: (d[k] || df) === v }))); s.addEventListener('change', () => { d[k] = s.value; ch(true); redo(); }); return s; };
  const row = (l, e) => { const r = el('label', { className: 'sm-r' }); r.append(el('span', null, l), e); box.appendChild(r); return r; };
  const sec = t => box.appendChild(el('div', { className: 'sm-sec' }, t)), help = t => box.appendChild(el('p', { className: 'sm-help' }, t));
  sec('Simulation');
  row('Title', inp('title', 'SimuMath')); row('Time', inp('T', '10 s', 'How long the model is simulated, from t = 0; a formula from the sheet works too'));
  row('Solver', sel('solver', SM.SOLVERS, 'rk45'));
  if (SM.FIX[d.solver]) row('Step', inp('h', 'time / 1000', 'The fixed step'));
  else { row('Tolerance', inp('rtol', '1e-6', 'The relative error allowed per step')); row('Longest step', inp('hmax', 'automatic')); }
  help(SM.FIX[d.solver] ? 'A fixed step is simple to follow, but check the result with half the step.' : d.solver === 'stiff' ? 'For stiff models, where something fast and something slow happen together.' : 'Suits most models: the step adapts to the tolerance, and switching is found to the moment. Slow? Try the stiff solver.');
  sec('Results on the sheet');
  row('Give them as', sel('out', [['fun', 'Functions of time: x(t)'], ['vec', 'Vectors, with a time vector'], ['tab', 'One table, read by names']], 'fun'));
  if (d.out === 'vec') row('Time vector', inp('tn', 't_sim')); if (d.out === 'tab') row('Table name', inp('tab', 'sim'));
  if (d.out === 'vec' || d.out === 'tab') row('Points', inp('N', '500', 'The number of time steps in the results'));
  const n = resNames(d), a = outsOf(d).filter(o => o.w === 'all' && goodName(o.v)).map(o => o.v)[0] || 'x', c = s => '<code>' + esc(s) + '</code>';
  help(!n.length ? 'Add a <b>To the sheet</b> block to the model for every signal the sheet should have.' : 'The sheet gets ' + n.map(c).join(', ') + '. ' + (d.out === 'vec' ? 'Plot ' + c(a) + ' against ' + c(tName(d)) + ', or use ' + c('max(' + a + ')') + '.' : d.out === 'tab' ? c(tabName(d) + '[:, "' + a + '"]') + ' is a column, ' + c('interp(' + tabName(d) + ', "t", 2 s, "' + a + '")') + ' a value.' : 'Insert a graph below the block to plot ' + c(a + '(t)') + '; ' + c(a + '(2 s) =') + ' is one value.'));
  return { inp, sel, row, sec, help };
}
function inspector(d, box, api) {
  box.innerHTML = '';
  const b = el('button', { className: 'primary sm-insp-open', type: 'button' }, 'Open model'); b.addEventListener('click', () => openEditor(api.id)); box.appendChild(b);
  const S = settings(d, box, now => api.changed(now), () => api.rerender());
  S.sec('On the sheet'); S.row('Show', S.sel('show', [['diagram', 'The diagram'], ['both', 'The diagram and the scopes'], ['scopes', 'The scopes'], ['small', 'Only the title and results']], 'diagram'));
}

/* ---------- examples ---------- */
const mk = (o, bl, w) => Object.assign({ title: '', T: '10 s', solver: 'rk45', out: 'fun', show: 'diagram' }, o, { blocks: bl.map(([id, t, x, y, p, n, f]) => Object.assign({ id, t, x, y, p: p || {} }, n ? { n } : {}, f ? { f: 1 } : {})), wires: w.split(' ').map(s => { const [a, r] = s.split('>'), [b, i] = r.split('.'); return { a, b, i: +(i || 0) }; }) });
const EX = [
  ['Mass, spring and damper', () => mk({ title: 'Mass, spring and damper', T: '6 s' }, [['b1', 'step', 20, 60, { t0: '0.5 s', a: '0 N', b: '10 N' }, 'Force F'], ['b2', 'sum', 130, 49, { s: '+--' }], ['b3', 'gain', 230, 60, { k: '1/(2 kg)' }, '1/m'], ['b4', 'int', 330, 60, {}, 'Speed v'], ['b5', 'int', 450, 60, {}, 'Position x'], ['b6', 'gain', 330, 140, { k: '4 N*s/m' }, 'Damper c', 1], ['b7', 'gain', 450, 200, { k: '50 N/m' }, 'Spring k', 1], ['b8', 'out', 570, 66, { v: 'x' }], ['b9', 'scope', 570, 120, { n: '2' }]], 'b1>b2 b2>b3 b3>b4 b4>b5 b4>b6 b5>b7 b6>b2.1 b7>b2.2 b5>b8 b5>b9 b4>b9.1')],
  ['Speed control with PID', () => mk({ title: 'Speed control', T: '20 s' }, [['b1', 'step', 20, 60, { t0: '1 s', a: '0', b: '1' }, 'Wanted speed'], ['b2', 'sum', 130, 58, { s: '+-' }], ['b3', 'pid', 230, 60, { Kp: '4', Ki: '2', Kd: '0', lo: '0', hi: '2' }], ['b4', 'sum', 350, 58, { s: '+-' }], ['b5', 'lag', 450, 56, { K: '1', T: '3 s', y0: '0' }, 'Motor'], ['b6', 'step', 230, 140, { t0: '12 s', a: '0', b: '0.4' }, 'Load'], ['b7', 'out', 590, 66, { v: 'n' }], ['b8', 'scope', 590, 120, { n: '3' }]], 'b1>b2 b2>b3 b3>b4 b6>b4.1 b4>b5 b5>b2.1 b5>b7 b1>b8 b5>b8.1 b3>b8.2')],
  ['Thermostat', () => mk({ title: 'Thermostat', T: '4 h' }, [['b1', 'const', 20, 60, { v: '21 K' }, 'Wanted, over 0 °C'], ['b2', 'sum', 130, 58, { s: '+-' }], ['b3', 'relay', 230, 60, { on: '0.5 K', off: '-0.5 K', a: '2 kW', b: '0 kW' }, 'Heater'], ['b4', 'sum', 340, 58, { s: '+-' }, 'Heat flow'], ['b5', 'gain', 430, 60, { k: '1/(800 kJ/K)' }, '1/C'], ['b6', 'int', 520, 60, { x0: '15 K' }, 'Room'], ['b7', 'gain', 520, 200, { k: '60 W/K' }, 'Heat loss', 1], ['b8', 'sum', 620, 190, { s: '+-' }, '', 1], ['b9', 'const', 730, 240, { v: '2 K' }, 'Outdoors', 1], ['b10', 'out', 730, 66, { v: 'T_room' }], ['b11', 'scope', 730, 120, { n: '1' }]], 'b1>b2 b2>b3 b3>b4 b4>b5 b5>b6 b6>b2.1 b6>b8 b9>b8.1 b8>b7 b7>b4.1 b6>b10 b6>b11')],
  ['Pendulum (nonlinear)', () => mk({ title: 'Pendulum', T: '15 s' }, [['b1', 'fun', 330, 160, { m: 'sin' }, '', 1], ['b2', 'gain', 230, 160, { k: '-9.81/1.5' }, '−g/L', 1], ['b3', 'gain', 230, 100, { k: '-0.15' }, 'Friction', 1], ['b4', 'sum', 60, 60, { s: '++' }], ['b5', 'int', 170, 60, { x0: '0' }, 'Angular speed'], ['b6', 'int', 330, 60, { x0: '2.6' }, 'Angle'], ['b7', 'out', 470, 66, { v: 'phi' }], ['b8', 'xy', 470, 130, {}, 'Speed against angle'], ['b9', 'scope', 470, 0, { n: '2' }]], 'b4>b5 b5>b6 b6>b1 b1>b2 b2>b4.1 b5>b3 b3>b4 b6>b7 b6>b8 b5>b8.1 b6>b9 b5>b9.1')],
  ['Falling with air resistance', () => mk({ title: 'Falling body', T: '30 s', out: 'fun' }, [['b1', 'const', 20, 40, { v: '80 kg * 9.81 m/s^2' }, 'Weight'], ['b2', 'sum', 130, 58, { s: '+-' }], ['b3', 'gain', 230, 60, { k: '1/(80 kg)' }, '1/m'], ['b4', 'int', 330, 60, {}, 'Speed v'], ['b5', 'fu', 310, 140, { f: '0.25 kg/m * u^2' }, 'Drag', 1], ['b6', 'int', 450, 100, {}, 'Fallen'], ['b7', 'bias', 550, 100, { c: '-500 m' }], ['b8', 'stop', 650, 100, {}, 'At the ground'], ['b9', 'out', 450, 20, { v: 'v' }], ['b10', 'out', 550, 170, { v: 's' }], ['b11', 'scope', 450, -50, { n: '1' }]], 'b1>b2 b2>b3 b3>b4 b4>b5 b5>b2.1 b4>b6 b6>b7 b7>b8 b4>b9 b6>b10 b4>b11')],
  ['Empty model', () => mk({}, [], '')]
];
EX[EX.length - 1][1] = () => ({ title: '', T: '10 s', solver: 'rk45', out: 'fun', show: 'diagram', blocks: [], wires: [] });

/* ---------- the editor ---------- */
let ED = null;
const LIBOPEN = {};
const libIcon = t => { const D = SM.B[t], b = { id: 'i', t: D.t, x: 0, y: 0, p: Object.assign({}, D.preset) }, s = sizeOf(b); const k = Math.min(38 / s.w, 26 / s.h); return '<svg class="sm-ic" width="40" height="28" viewBox="' + (-(40 / k - s.w) / 2) + ' ' + (-(28 / k - s.h) / 2) + ' ' + 40 / k + ' ' + 28 / k + '">' + blockSvg(Object.assign(b, { n: ' ' }), { ports: false }).replace(/<text class="sm-nm".*?<\/text>/, '') + '</svg>'; };
const ICO = { undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3', redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3', fit: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', play: 'M7 4l13 8-13 8z', flip: 'M12 3v18M8 7l-5 5 5 5M16 7l5 5-5 5', del: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', dup: 'M8 8h12v12H8zM4 16V4h12', scope: 'M3 5h18v14H3zM6 14c3-8 5-8 7-2s4 3 5-2' };
const ico = k => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICO[k] + '"/></svg>';
function openEditor(id) {
  const reg = CG.edit(id); if (!reg || ED) return;
  const cp = x => JSON.parse(JSON.stringify(x));
  const E = ED = { d: cp(reg.data), sel: new Set(), wsel: null, v: { x: 0, y: 0, k: 1 }, un: [], re: [], tab: null, zoom: null, botH: 230, auto: true };
  E.last = JSON.stringify(E.d);
  const dlg = el('dialog', { className: 'sm-dlg' });
  dlg.setAttribute('aria-label', 'SimuMath model');
  const tb = (k, t, title) => '<button type="button" class="sm-tb" data-do="' + k + '" title="' + esc(title) + '" aria-label="' + esc(title) + '">' + t + '</button>';
  dlg.innerHTML = '<div class="sm-top"><b class="sm-brand">SimuMath</b><span class="sm-ttl"></span>' + tb('undo', ico('undo'), 'Undo (Ctrl+Z)') + tb('redo', ico('redo'), 'Redo (Ctrl+Y)') + '<i></i>' + tb('dup', ico('dup'), 'Duplicate (Ctrl+D)') + tb('flip', ico('flip'), 'Turn round, for a signal going back (R)') + tb('del', ico('del'), 'Delete (Del)') + '<i></i>' + tb('fit', ico('fit'), 'Show the whole model (F)') + tb('scopes', ico('scope'), 'Show or hide the scopes') +
    '<select class="sm-ex" aria-label="Examples"><option value="">Examples…</option>' + EX.map((e, i) => '<option value="' + i + '">' + esc(e[0]) + '</option>').join('') + '</select><span class="sm-sp"></span><label class="sm-tl">Time <input class="sm-f" data-top="T" spellcheck="false"></label><label class="sm-tl">Solver <select class="sm-f" data-top="solver">' + SM.SOLVERS.map(s => '<option value="' + s[0] + '">' + esc(s[1]) + '</option>').join('') + '</select></label><label class="sm-tl" title="Simulate again after every change"><input type="checkbox" data-top="auto" checked> Auto</label><button type="button" class="sm-run" data-do="run" title="Simulate (Ctrl+Enter)">' + ico('play') + 'Run</button><button type="button" class="primary" data-do="close">Done</button></div>' +
    '<div class="sm-main"><aside class="sm-lib"><input class="sm-f sm-find" type="search" placeholder="Search blocks" aria-label="Search blocks"><div class="sm-tree"></div></aside><div class="sm-mid"><div class="sm-cv" tabindex="0"><svg><defs><pattern id="smGrid" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="0.9"/></pattern></defs><g class="sm-world"></g></svg><div class="sm-hint"></div></div><div class="sm-split" title="Drag to change the height"></div><div class="sm-bot"></div></div><aside class="sm-side"></aside></div><div class="sm-stat" role="status"></div>';
  document.body.appendChild(dlg); dlg.showModal();
  const $ = s => dlg.querySelector(s), cv = $('.sm-cv'), svg = $('.sm-cv svg'), world = $('.sm-world'), side = $('.sm-side'), bot = $('.sm-bot'), stat = $('.sm-stat');
  const by = i => E.d.blocks.find(b => b.id === i);
  let runT = 0, err = null;

  /* the library */
  function tree() {
    const q = $('.sm-find').value.trim().toLowerCase(); let h = '';
    const item = t => '<button type="button" class="sm-li" data-add="' + t + '" title="' + esc(SM.B[t].help) + '">' + libIcon(t) + '<span>' + esc(SM.B[t].name) + '</span></button>';
    SM.LIB.forEach(([s, gs]) => {
      let inner = '', n = 0;
      gs.forEach(([g, ts]) => { const l = ts.filter(t => !q || (SM.B[t].name + ' ' + SM.B[t].help + ' ' + s + ' ' + g).toLowerCase().includes(q)); if (!l.length) return; n += l.length; const k = s + '/' + g; inner += '<details class="sm-g" data-k="' + esc(k) + '"' + (q || LIBOPEN[k] !== false ? ' open' : '') + '><summary>' + esc(g) + '</summary>' + l.map(item).join('') + '</details>'; });
      if (n) h += '<details class="sm-s" data-k="' + esc(s) + '"' + (q || (LIBOPEN[s] == null ? /^(Sources|Math|Continuous|Results)/.test(s) : LIBOPEN[s]) ? ' open' : '') + '><summary>' + esc(s) + '<small>' + n + '</small></summary>' + inner + '</details>';
    });
    $('.sm-tree').innerHTML = h || '<p class="sm-help">No block matches.</p>';
    if (!q) $('.sm-tree').querySelectorAll('details').forEach(x => x.addEventListener('toggle', () => { LIBOPEN[x.dataset.k] = x.open; }));
  }
  /* the diagram */
  function draw() {
    const run = E.run, bad = new Set(err && err.blocks || []), warn = new Map((run && run.warn || []).map(w => [w.id, w.msg])), used = new Set(E.d.wires.map(w => w.b + '#' + w.i));
    world.setAttribute('transform', 'translate(' + E.v.x + ' ' + E.v.y + ') scale(' + E.v.k + ')');
    const r = cv.getBoundingClientRect(), k = E.v.k;
    world.innerHTML = '<rect class="sm-bg" x="' + (-E.v.x / k) + '" y="' + (-E.v.y / k) + '" width="' + r.width / k + '" height="' + r.height / k + '" fill="url(#smGrid)"/>' + wireSvg(E.d, { edit: 1, sel: i => E.wsel === i }) + E.d.blocks.map(b => blockSvg(b, { edit: 1, run, sel: E.sel.has(b.id), bad: bad.has(b.id) ? err.message : '', warn: warn.get(b.id), free: i => !used.has(b.id + '#' + i) })).join('') + '<g class="sm-tmp"></g>';
    $('.sm-hint').innerHTML = E.d.blocks.length ? '' : '<b>Drag blocks here from the library</b>or double-click to search for one. Then drag from an output to an input to connect them. The Examples menu has models to start from.';
    $('.sm-ttl').textContent = E.d.title || '';
    ['undo', 'redo'].forEach(x => { $('[data-do=' + x + ']').disabled = !(x === 'undo' ? E.un : E.re).length; }); ['dup', 'flip'].forEach(x => { $('[data-do=' + x + ']').disabled = !E.sel.size; }); $('[data-do=del]').disabled = !E.sel.size && E.wsel == null;
  }
  const toWorld = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left - E.v.x) / E.v.k, y: (e.clientY - r.top - E.v.y) / E.v.k }; };
  const snap = v => Math.round(v / 10) * 10;
  function fit() { const b = bounds(E.d), r = cv.getBoundingClientRect(); const k = E.d.blocks.length ? Math.min(1.4, (r.width - 40) / b.w, (r.height - 40) / b.h) : 1; E.v = { k, x: (r.width - b.w * k) / 2 - b.x * k, y: (r.height - b.h * k) / 2 - b.y * k }; draw(); }
  function zoomAt(f, cx, cy) { const k = Math.max(0.2, Math.min(4, E.v.k * f)); f = k / E.v.k; E.v = { k, x: cx - (cx - E.v.x) * f, y: cy - (cy - E.v.y) * f }; draw(); }

  /* changes: an undo step here, then the sheet is worked out again (its own undo step comes when the editor closes) */
  function changed(o) {
    o = o || {}; const now = JSON.stringify(E.d); if (now === E.last) { draw(); return; }
    if (!(o.typing && E.typing === o.typing)) { E.un.push(E.last); if (E.un.length > 200) E.un.shift(); } E.typing = o.typing || null; E.re = []; E.last = now;
    draw(); if (!o.typing) panel(); later();
  }
  const later = () => { clearTimeout(runT); if (E.auto) runT = setTimeout(simulate, 300); else { stat.className = 'sm-stat'; stat.textContent = 'Changed: choose Run (Ctrl+Enter) to simulate.'; } };
  function step(back) { const a = back ? E.un : E.re, b = back ? E.re : E.un; if (!a.length) return; b.push(E.last); E.last = a.pop(); E.d = JSON.parse(E.last); E.sel = new Set([...E.sel].filter(by)); E.wsel = null; E.typing = null; draw(); panel(); later(); }
  function simulate() {
    clearTimeout(runT); if (!ED) return;
    const errs = reg.commit(cp(E.d), false) || []; err = ERRS.get(String(id)) || null; E.run = errs.length ? null : LAST.get(String(id)) || null;
    if (errs.length && !err) { err = new Error(errs[0]); const w = new Set(errs[0].match(/[A-Za-zα-ωΑ-Ω]\w*/g) || []); err.blocks = E.d.blocks.filter(b => SM.defOf(b) && SM.defOf(b).params.some(q => (q.kind === 'expr' || q.kind === 'fn') && (String(txt(b, q)).match(/[A-Za-zα-ωΑ-Ω]\w*/g) || []).some(x => w.has(x)))).map(b => b.id); }
    const r = E.run; stat.className = 'sm-stat' + (err ? ' bad' : r && r.warn.length ? ' warn' : '');
    stat.textContent = err ? err.message : r ? (r.warn.length ? r.warn[0].msg + (r.warn.length > 1 ? '  (+' + (r.warn.length - 1) + ' more)' : '') : (r.stopped ? 'Stopped at t = ' + num(r.end) + ' s' : 'Simulated ' + num(r.end) + ' s') + ' in ' + r.steps + ' steps, ' + r.ms + ' ms. Point at a line to see its signal.') : '';
    draw(); scopes(); if (!side.contains(document.activeElement)) panel(); else vals();
  }

  /* the panel at the right: the chosen block, or the settings */
  function panel() {
    side.innerHTML = ''; const top = $('[data-top=T]'); if (document.activeElement !== top) top.value = E.d.T || ''; $('[data-top=solver]').value = E.d.solver || 'rk45';
    const b = E.sel.size === 1 ? by([...E.sel][0]) : null;
    if (!b) {
      if (E.sel.size) { side.appendChild(el('p', { className: 'sm-help' }, E.sel.size + ' blocks chosen. Drag them, or duplicate, turn or delete them.')); return; }
      settings(E.d, side, now => changed({ typing: now ? null : 'set' }), panel);
      side.appendChild(el('div', { className: 'sm-sec' }, 'Working here'));
      side.appendChild(el('p', { className: 'sm-help' }, 'Drag from an output (right) to an input to connect; let go on an empty place to add a block there. Values are formulas: <code>k</code>, <code>50 N/m</code>, anything the sheet has above this block. With units, every signal’s unit is worked out and checked.<br>Wheel: zoom. Space or right button: move the view. Shift: choose several.')); return;
    }
    const D = SM.defOf(b); b.p = b.p || {};
    side.appendChild(el('h3', null, esc(D.name)));
    side.appendChild(el('p', { className: 'sm-help' }, esc(D.help)));
    const row = (l, e) => { const r = el('label', { className: 'sm-r' }); r.append(el('span', null, esc(l)), e); side.appendChild(r); };
    const nm = el('input', { className: 'sm-f', value: b.n || '', placeholder: D.name, spellcheck: false }); nm.dataset.p = 'n#'; nm.addEventListener('input', () => { b.n = nm.value; if (!b.n) delete b.n; changed({ typing: b.id + 'n' }); }); if (b.t !== 'note') row('Label', nm);
    D.params.forEach(q => {
      const v = b.p[q.k]; let e;
      if (q.kind === 'sel') { e = el('select', { className: 'sm-f' }); q.opts.map(o => Array.isArray(o) ? o : [o, o]).forEach(([a, t]) => e.appendChild(el('option', { value: a, textContent: t, selected: (v || q.def) === a }))); e.addEventListener('change', () => { b.p[q.k] = e.value; prune(); changed(); }); }
      else { e = el('input', { className: 'sm-f' + (q.kind === 'expr' || q.kind === 'fn' ? ' mono' : ''), value: v == null ? '' : v, placeholder: q.def, spellcheck: false }); if (q.kind === 'int') { e.type = 'number'; e.min = q.min; e.max = q.max; e.value = v || q.def; } e.addEventListener('input', () => { b.p[q.k] = e.value; if (e.value === '') delete b.p[q.k]; if (q.kind === 'int' || q.k === 's') prune(); changed({ typing: b.id + q.k }); }); }
      e.dataset.p = q.k; row(q.kind === 'fn' && b.t === 'fu' && SM.insOf(b) > 1 ? 'Output = (u1, u2 …)' : q.label, e);
      if (q.hint) side.appendChild(el('p', { className: 'sm-help in' }, esc(q.hint)));
    });
    side.appendChild(el('div', { className: 'sm-vals' })); vals();
  }
  const prune = () => { E.d.wires = E.d.wires.filter(w => by(w.a) && by(w.b) && w.i < SM.insOf(by(w.b))); };
  function vals() {
    const box = $('.sm-vals'); if (!box) return; const b = by([...E.sel][0]), r = E.run; if (!b || !r) { box.innerHTML = ''; return; }
    const s = SM.hasOut(b) ? r.sig(b.id) : r.input(b.id, 0); if (!s) { box.innerHTML = ''; return; }
    const d = r.units && !r.dims.bad.length ? (SM.hasOut(b) ? r.dims.of(b.id) : r.dims.input(b.id, 0)) : null, u = uShow(d); let lo = Infinity, hi = -Infinity; for (const v of s.all) { if (v < lo) lo = v; if (v > hi) hi = v; }
    box.innerHTML = '<div class="sm-sec">Signal' + (u ? ' [' + esc(u) + ']' : '') + '</div>' + plotSvg(236, 110, r.all, [{ y: s.all, c: COL[0] }], { clip: 'smcv' }).svg + '<table>' + [['Start', s.y[0]], ['End', s.y[s.y.length - 1]], ['Smallest', lo], ['Largest', hi]].map(([a, v]) => '<tr><th>' + a + '</th><td>' + valText(v, u) + '</td></tr>').join('') + '</table>';
  }

  /* the scopes at the bottom */
  function scopes() {
    const S = scopesOf(E.d); bot.style.height = E.botH + 'px'; const hide = E.botOff || !S.length; bot.hidden = hide; $('.sm-split').hidden = hide; if (hide) return;
    if (!S.some(b => b.id === E.tab)) E.tab = S[0].id;
    const b = by(E.tab), r = E.run; bot.innerHTML = '<div class="sm-tabs">' + S.map(x => '<button type="button" data-tab="' + x.id + '"' + (x.id === E.tab ? ' class="on"' : '') + '>' + esc(SM.label(x)) + '</button>').join('') + '<span class="sm-sp"></span><span class="sm-legw"></span>' + (E.zoom ? '<button type="button" data-tab="*">Whole time</button>' : '') + '</div><div class="sm-pl2"></div>';
    const box = bot.querySelector('.sm-pl2'), W = box.clientWidth || 600, H = Math.max(80, E.botH - 34), lw = bot.querySelector('.sm-legw');
    if (!r) { box.innerHTML = '<p class="sm-help" style="padding:10px">' + (err ? 'No signals: the model has an error.' : 'Run the model to see the signals.') + '</p>'; return; }
    if (b.t === 'xy') { box.innerHTML = scopeStatic(E.d, r, b, W, H, 'smcb'); return; }
    const L = scopeData(E.d, r, b); if (!L.length) { box.innerHTML = '<p class="sm-help" style="padding:10px">Connect a signal to the scope.</p>'; return; }
    const P = plotSvg(W, H, r.all, L, Object.assign({ clip: 'smcb' }, E.zoom || {})); box.innerHTML = P.svg; lw.innerHTML = legend(L);
    const sv = box.querySelector('svg'), cur = sv.querySelector('.sm-cur'); let a = null;
    const tx = e => Math.max(P.x0, Math.min(P.x1, P.x0 + (e.clientX - sv.getBoundingClientRect().left - P.ml) / P.pw * (P.x1 - P.x0)));
    const at = t => { let lo = 0, hi = r.all.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (r.all[m] <= t) lo = m; else hi = m; } const f = r.all[hi] > r.all[lo] ? Math.min(1, (t - r.all[lo]) / (r.all[hi] - r.all[lo])) : 0; return L.map(s => s.y[lo] + (s.y[hi] - s.y[lo]) * f); };
    sv.addEventListener('pointermove', e => { const t = tx(e), v = at(t), x = P.sx(t); cur.innerHTML = (a != null ? '<rect class="sm-zr" x="' + Math.min(P.sx(a), x) + '" y="' + P.mt + '" width="' + Math.abs(P.sx(a) - x) + '" height="' + P.ph + '"/>' : '') + '<path class="sm-cl" d="M' + x + ' ' + P.mt + 'v' + P.ph + '"/>' + v.map((y, i) => '<circle cx="' + x + '" cy="' + P.sy(y) + '" r="3" style="fill:' + L[i].c + '"/>').join('') + '<text class="sm-ax" x="' + (x + (x > W - 90 ? -6 : 6)) + '" text-anchor="' + (x > W - 90 ? 'end' : 'start') + '" y="' + (P.mt + 12) + '">t = ' + num(t) + ' s</text>'; lw.innerHTML = legend(L, v); });
    sv.addEventListener('pointerleave', () => { if (a == null) { cur.innerHTML = ''; lw.innerHTML = legend(L); } });
    sv.addEventListener('pointerdown', e => { a = tx(e); sv.setPointerCapture(e.pointerId); });
    sv.addEventListener('pointerup', e => { const t = tx(e), s = a; a = null; if (Math.abs(P.sx(t) - P.sx(s)) > 6) { E.zoom = { x0: Math.min(s, t), x1: Math.max(s, t) }; scopes(); } });
    sv.addEventListener('dblclick', () => { E.zoom = null; scopes(); });
  }
  bot.addEventListener('click', e => { const t = e.target.closest('[data-tab]'); if (!t) return; if (t.dataset.tab === '*') E.zoom = null; else E.tab = t.dataset.tab; scopes(); });
  $('.sm-split').addEventListener('pointerdown', e => { const y = e.clientY, h = E.botH, t = e.currentTarget; t.setPointerCapture(e.pointerId); const mv = q => { E.botH = Math.max(110, Math.min(dlg.clientHeight * 0.65, h + y - q.clientY)); scopes(); }; t.addEventListener('pointermove', mv); t.addEventListener('pointerup', () => { t.removeEventListener('pointermove', mv); draw(); }, { once: true }); });

  /* adding, connecting, moving */
  function add(t, x, y, quiet) {
    const D = SM.B[t], b = { id: newId(E.d), t: D.t, x: 0, y: 0, p: Object.assign({}, D.preset) }, s = sizeOf(b);
    if (b.t === 'out') { const have = new Set(outsOf(E.d).map(o => o.v)); b.p.v = ['x', 'y', 'z', 'v', 'w', 'q'].concat(Array.from({ length: 50 }, (_, i) => 'y_' + (i + 1))).find(n => !have.has(n)); }
    b.x = snap(x - s.w / 2); b.y = Math.round((y - s.h / 2) / 10) * 10; E.d.blocks.push(b); E.sel = new Set([b.id]); E.wsel = null; if (!quiet) changed(); return b;
  }
  function connect(a, b, i) { if (!by(a) || !by(b)) return; E.d.wires = E.d.wires.filter(w => !(w.b === b && w.i === i)); E.d.wires.push({ a, b, i }); }
  // a block set level with what it is connected to, so that the line is straight
  function level(n, port, y) { const p = port === 'o' ? outPos(n) : inPos(n, port); n.y += y - p.y; }
  function removeSel() { if (E.wsel != null) E.d.wires.splice(E.wsel, 1); E.d.blocks = E.d.blocks.filter(b => !E.sel.has(b.id)); prune(); E.sel.clear(); E.wsel = null; changed(); }
  function copySel() { const ids = E.sel; return cp({ blocks: E.d.blocks.filter(b => ids.has(b.id)), wires: E.d.wires.filter(w => ids.has(w.a) && ids.has(w.b)) }); }
  function pasteSel(c, dx) { if (!c || !c.blocks.length) return; const m = new Map(); E.sel = new Set(); c.blocks.forEach(b => { const n = Object.assign(cp(b), { id: newId(E.d), x: b.x + dx, y: b.y + dx }); m.set(b.id, n.id); E.d.blocks.push(n); E.sel.add(n.id); }); c.wires.forEach(w => E.d.wires.push(Object.assign({}, w, { a: m.get(w.a), b: m.get(w.b) }))); changed(); }
  // a small search box on the canvas: type to find a block
  function quick(px, py, from) {
    closeQuick(); const r = cv.getBoundingClientRect(), box = el('div', { className: 'sm-quick' }, '<input class="sm-f" placeholder="Add a block…" spellcheck="false" aria-label="Add a block"><div></div>'); box.style.left = Math.min(px, r.width - 230) + 'px'; box.style.top = Math.min(py, Math.max(0, r.height - 270)) + 'px';
    const w = { x: (px - E.v.x) / E.v.k, y: (py - E.v.y) / E.v.k }; cv.appendChild(box); const i = box.firstChild, l = box.lastChild; let at = 0, list = [];
    const all = SM.LIB.flatMap(([, g]) => g.flatMap(([, t]) => t)).filter(t => !from || (from.po ? (typeof SM.B[t].ins === 'function' || SM.B[t].ins > 0) : SM.hasOut({ t: SM.B[t].t })));
    const show = () => { const q = i.value.trim().toLowerCase(), sc = t => { const n = SM.B[t].name.toLowerCase(); return !q ? 1 : n.startsWith(q) ? 3 : n.includes(q) ? 2 : (SM.B[t].help + ' ' + t).toLowerCase().includes(q) ? 1 : 0; }; list = all.filter(sc).sort((a, b) => sc(b) - sc(a)).slice(0, 40); at = Math.min(at, Math.max(0, list.length - 1)); l.innerHTML = list.map((t, k) => '<button type="button" class="sm-li' + (k === at ? ' on' : '') + '" data-q="' + t + '">' + libIcon(t) + '<span>' + esc(SM.B[t].name) + '</span></button>').join(''); };
    const go = t => { closeQuick(); if (!t) return; const b = add(t, w.x + (from ? (from.d || 1) * 30 : 0), w.y, true); if (from && from.po) { connect(from.id, b.id, 0); if (from.d < 0) b.f = 1; level(b, 0, SM.insOf(b) === 1 ? from.y0 === undefined || Math.abs(w.y - from.y0) > 25 ? w.y : from.y0 : w.y); } else if (from) { connect(b.id, from.id, from.i); level(b, 'o', Math.abs(w.y - from.y0) > 25 ? w.y : from.y0); } b.y = +b.y.toFixed(2); changed(); cv.focus(); };
    i.addEventListener('input', () => { at = 0; show(); }); i.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { at = Math.max(0, Math.min(list.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1))); show(); const o = l.querySelector('.on'); if (o) o.scrollIntoView({ block: 'nearest' }); e.preventDefault(); } else if (e.key === 'Enter') { e.preventDefault(); go(list[at]); } else if (e.key === 'Escape') { e.preventDefault(); closeQuick(); cv.focus(); } e.stopPropagation(); });
    l.addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (b) go(b.dataset.q); }); box.addEventListener('pointerdown', e => e.stopPropagation()); box.addEventListener('dblclick', e => e.stopPropagation()); box.addEventListener('wheel', e => e.stopPropagation()); show(); i.focus();
  }
  function closeQuick() { const q = cv.querySelector('.sm-quick'); if (q) q.remove(); }
  let space = false, clip = null;
  function drag(e, mv, up) { cv.setPointerCapture(e.pointerId); let moved = false; const sx = e.clientX, sy = e.clientY; const m = q => { if (!moved && Math.hypot(q.clientX - sx, q.clientY - sy) < 3) return; moved = true; mv(q); }; const u = q => { cv.removeEventListener('pointermove', m); cv.removeEventListener('pointerup', u); cv.removeEventListener('pointercancel', u); E.drag = null; if (up) up(q, moved && q.type !== 'pointercancel'); }; cv.addEventListener('pointermove', m); cv.addEventListener('pointerup', u); cv.addEventListener('pointercancel', u); E.drag = 1; hideProbe(); }
  const portAt = (e, k) => { const a = document.elementsFromPoint(e.clientX, e.clientY).find(x => x.classList && x.classList.contains('sm-port') && (k === 'i' ? x.dataset.pi != null : x.dataset.po != null)); return a ? { id: a.closest('[data-b]').dataset.b, i: +a.dataset.pi } : null; };
  // let go anywhere on a block: its first input without a line
  const blockAt = e => { const g = document.elementsFromPoint(e.clientX, e.clientY).map(x => x.closest && x.closest('.sm-b')).find(Boolean); return g ? g.dataset.b : null; };
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('pointerdown', e => {
    closeQuick(); if (document.activeElement && document.activeElement !== cv) document.activeElement.blur(); cv.focus({ preventScroll: true });
    if (e.button === 1 || e.button === 2 || space) { e.preventDefault(); const o = Object.assign({}, E.v), x = e.clientX, y = e.clientY; drag(e, q => { E.v.x = o.x + q.clientX - x; E.v.y = o.y + q.clientY - y; draw(); }); return; }
    const port = e.target.closest('.sm-port'), g = e.target.closest('.sm-b'), wr = e.target.closest('.sm-w'), p0 = toWorld(e);
    if (port) {
      const b = by(g.dataset.b), isOut = port.dataset.po != null, i = +port.dataset.pi; let s = isOut ? outPos(b) : inPos(b, i), from = isOut ? { po: 1, id: b.id, d: s.d, y0: s.y } : { id: b.id, i, d: s.d, y0: s.y }, took = null;
      // dragging the end of a line that is there: it comes loose, to go somewhere else
      if (!isOut) { const k = E.d.wires.findIndex(w => w.b === b.id && w.i === i); if (k >= 0) { took = E.d.wires[k]; const a = by(took.a); s = outPos(a); from = { po: 1, id: a.id, d: s.d, y0: s.y }; } }
      let lo = false;
      drag(e, q => { if (took && !lo) { E.d.wires.splice(E.d.wires.indexOf(took), 1); lo = true; draw(); } const w = toWorld(q), hit = from.po ? portAt(q, 'i') : portAt(q, 'o'), t = hit ? (from.po ? inPos(by(hit.id), hit.i) : outPos(by(hit.id))) : { x: w.x, y: w.y, d: -s.d }; const tmp = world.querySelector('.sm-tmp'); tmp.innerHTML = '<path class="sm-wl new" d="' + rounded(route(from.po ? s : t, from.po ? t : s, 0, Math.max(s.y, t.y) + 30).pts) + '"/>' + (hit ? '<circle class="sm-ok2" cx="' + t.x + '" cy="' + t.y + '" r="8"/>' : ''); },
        (q, moved) => {
          if (!moved) { E.sel = new Set([b.id]); E.wsel = null; draw(); panel(); return; }
          let hit = from.po ? portAt(q, 'i') : portAt(q, 'o'); const on = blockAt(q);
          if (!hit && on && on !== from.id) { const o = by(on); if (from.po) { const n = SM.insOf(o); let j = 0; while (j < n && E.d.wires.some(w => w.b === on && w.i === j)) j++; if (j < n) hit = { id: on, i: j }; } else if (SM.hasOut(o)) hit = { id: on }; }
          if (hit) { if (from.po) connect(from.id, hit.id, hit.i); else connect(hit.id, from.id, from.i); changed(); }
          else if (took) changed();
          else if (!on) { draw(); const r = cv.getBoundingClientRect(); quick(q.clientX - r.left, q.clientY - r.top, from); } else draw();
        }); return;
    }
    if (g) {
      const bid = g.dataset.b;
      if (e.shiftKey || e.ctrlKey || e.metaKey) { if (E.sel.has(bid)) E.sel.delete(bid); else E.sel.add(bid); E.wsel = null; draw(); panel(); return; }
      if (!E.sel.has(bid)) { E.sel = new Set([bid]); E.wsel = null; draw(); panel(); }
      const at = E.d.blocks.filter(b => E.sel.has(b.id)).map(b => [b, b.x, b.y]);
      drag(e, q => { const w = toWorld(q), dx = snap(w.x - p0.x), dy = snap(w.y - p0.y); at.forEach(([b, x, y]) => { b.x = x + dx; b.y = y + dy; }); if (at.length === 1) straighten(at[0][0]); draw(); }, (q, m) => { if (m) changed(); else if (E.sel.size > 1) { E.sel = new Set([bid]); draw(); panel(); } }); return;
    }
    if (wr) {
      const k = +wr.dataset.w, w = E.d.wires[k], m0 = shift(E.d, w, by(w.a), by(w.b)), ax = wr.dataset.ax; E.wsel = k; E.sel.clear(); draw(); panel();
      drag(e, q => { const p = toWorld(q); w.m = Math.round((m0 + (ax === 'x' ? p.x - p0.x : p.y - p0.y)) / 5) * 5; draw(); }, (q, m) => { if (m) { changed(); E.wsel = k; draw(); } }); return;
    }
    const keep0 = e.shiftKey ? new Set(E.sel) : new Set(); E.wsel = null; E.sel = new Set(keep0); draw(); panel();
    drag(e, q => { const w = toWorld(q), a = Math.min(w.x, p0.x), b = Math.min(w.y, p0.y), c = Math.max(w.x, p0.x), f = Math.max(w.y, p0.y); E.sel = new Set(keep0); E.d.blocks.forEach(k => { const s = sizeOf(k); if (k.x < c && k.x + s.w > a && k.y < f && k.y + s.h > b) E.sel.add(k.id); }); draw(); world.querySelector('.sm-tmp').innerHTML = '<rect class="sm-mq" x="' + a + '" y="' + b + '" width="' + (c - a) + '" height="' + (f - b) + '"/>'; }, () => { draw(); panel(); });
  });
  // a dragged block falls into line with a neighbour it is connected to when it is nearly level with it
  function straighten(b) { for (const w of E.d.wires) { const o = w.a === b.id ? by(w.b) : w.b === b.id ? by(w.a) : null; if (!o || o === b) continue; const me = w.a === b.id ? outPos(b) : inPos(b, w.i), it = w.a === b.id ? inPos(o, w.i) : outPos(o), dy = it.y - me.y; if (dy && Math.abs(dy) < 7) { b.y = +(b.y + dy).toFixed(2); return; } } }
  cv.addEventListener('dblclick', e => { const g = e.target.closest('.sm-b'); if (g) { const b = by(g.dataset.b); if (b && (b.t === 'scope' || b.t === 'xy')) { E.tab = b.id; E.botOff = false; scopes(); draw(); } else { const f = side.querySelector('[data-p]:not([data-p="n#"])') || side.querySelector('.sm-f'); if (f) { f.focus(); if (f.select) f.select(); } } return; } if (e.target.closest('.sm-w')) return; const r = cv.getBoundingClientRect(); quick(e.clientX - r.left, e.clientY - r.top); });
  cv.addEventListener('wheel', e => { e.preventDefault(); const r = cv.getBoundingClientRect(); zoomAt(Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.0016), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  // pointing at a line: its signal
  let probe = null; const hideProbe = () => { if (probe) { probe.remove(); probe = null; } };
  cv.addEventListener('pointerover', e => {
    const w = e.target.closest && e.target.closest('.sm-w'); hideProbe(); if (!w || E.drag || !E.run) return; const x = E.d.wires[+w.dataset.w]; if (!x) return; const s = E.run.input(x.b, x.i), src = by(x.a); if (!s || !src) return;
    const u = unitOfIn(E.run, x.b, x.i), r = cv.getBoundingClientRect(); probe = el('div', { className: 'sm-probe' }, '<b>' + esc(SM.label(by(s.id))) + '</b>' + (u ? ' [' + esc(u) + ']' : '') + '<span>at the end ' + valText(s.y[s.y.length - 1], u) + '</span>' + plotSvg(230, 100, E.run.all, [{ y: s.all, c: COL[0] }], { clip: 'smcp' }).svg); probe.style.left = Math.min(r.width - 250, e.clientX - r.left + 14) + 'px'; probe.style.top = Math.min(r.height - 145, e.clientY - r.top + 14) + 'px'; cv.appendChild(probe);
  });
  cv.addEventListener('pointerleave', hideProbe);
  // from the library: a click adds the block, dragging puts it where it is let go
  $('.sm-tree').addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-add]'); if (!b || e.button) return; e.preventDefault(); const t = b.dataset.add, x0 = e.clientX, y0 = e.clientY; let gh = null;
    const mv = q => { if (!gh && Math.hypot(q.clientX - x0, q.clientY - y0) > 5) { gh = el('div', { className: 'sm-ghost' }, libIcon(t) + '<span>' + esc(SM.B[t].name) + '</span>'); dlg.appendChild(gh); } if (gh) { gh.style.left = q.clientX + 'px'; gh.style.top = q.clientY + 'px'; } };
    const up = q => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); const r = cv.getBoundingClientRect(); if (gh) { gh.remove(); if (q.clientX > r.left && q.clientX < r.right && q.clientY > r.top && q.clientY < r.bottom) { const p = toWorld(q); add(t, p.x, p.y); } } else { let x = (r.width / 2 - E.v.x) / E.v.k, y = (r.height / 2 - E.v.y) / E.v.k; const s = E.sel.size === 1 && by([...E.sel][0]); if (s) { x = s.x + sizeOf(s).w + 80; y = s.y + sizeOf(s).h / 2; } while (E.d.blocks.some(o => Math.abs(o.x + sizeOf(o).w / 2 - x) < 40 && Math.abs(o.y + sizeOf(o).h / 2 - y) < 30)) y += 60; add(t, x, y); } cv.focus({ preventScroll: true }); };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
  });
  $('.sm-tree').addEventListener('keydown', e => { const b = e.target.closest('[data-add]'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); const r = cv.getBoundingClientRect(); add(b.dataset.add, (r.width / 2 - E.v.x) / E.v.k, (r.height / 2 - E.v.y) / E.v.k); } });
  $('.sm-find').addEventListener('input', tree);
  $('[data-top=T]').addEventListener('input', e => { E.d.T = e.target.value; const f = side.querySelector('[data-k=T]'); if (f) f.value = e.target.value; changed({ typing: 'set' }); });
  $('[data-top=solver]').addEventListener('change', e => { E.d.solver = e.target.value; changed(); });
  $('[data-top=auto]').addEventListener('change', e => { E.auto = e.target.checked; if (E.auto) simulate(); });
  $('.sm-ex').addEventListener('change', e => { const x = EX[+e.target.value]; e.target.value = ''; if (!x) return; E.d = Object.assign(x[1](), { show: E.d.show }); E.sel.clear(); E.wsel = null; E.zoom = null; changed(); simulate(); fit(); });
  const flip = () => { E.d.blocks.forEach(b => { if (E.sel.has(b.id)) { if (b.f) delete b.f; else b.f = 1; } }); changed(); };
  const DO = { undo: () => step(true), redo: () => step(false), dup: () => pasteSel(copySel(), 30), flip, del: removeSel, fit, scopes: () => { E.botOff = !E.botOff; scopes(); draw(); }, run: simulate, close: () => close() };
  dlg.querySelector('.sm-top').addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b) DO[b.dataset.do](); });
  dlg.addEventListener('keydown', e => {
    e.stopPropagation(); const f = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== 'checkbox', c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase(); let done = true;
    if (e.key === 'Escape') { if (E.sel.size || E.wsel != null) { E.sel.clear(); E.wsel = null; cv.focus(); draw(); panel(); } }
    else if (c && e.key === 'Enter') simulate(); else if (c && k === 's') { simulate(); } else if (f) done = false;
    else if (e.key === 'Delete' || e.key === 'Backspace') { if (E.sel.size || E.wsel != null) removeSel(); } else if (c && k === 'z' && !e.shiftKey) step(true); else if (c && (k === 'y' || k === 'z')) step(false);
    else if (c && k === 'd') pasteSel(copySel(), 30); else if (c && k === 'c') clip = copySel(); else if (c && k === 'x') { clip = copySel(); removeSel(); } else if (c && k === 'v') pasteSel(clip, 30); else if (c && k === 'a') { E.sel = new Set(E.d.blocks.map(b => b.id)); draw(); panel(); }
    else if (!c && k === 'r') flip(); else if (!c && k === 'f') fit(); else if (e.key === ' ' && e.target === cv) { space = true; cv.classList.add('pan'); }
    else if (/^Arrow/.test(e.key) && E.sel.size && e.target === cv) { const d = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[e.key]; E.d.blocks.forEach(b => { if (E.sel.has(b.id)) { b.x += d[0]; b.y += d[1]; } }); changed({ typing: 'move' }); }
    else done = false;
    if (done) e.preventDefault();
  });
  dlg.addEventListener('keyup', e => { e.stopPropagation(); if (e.key === ' ') { space = false; cv.classList.remove('pan'); } });
  ['paste', 'copy', 'cut', 'input', 'change'].forEach(t => dlg.addEventListener(t, e => e.stopPropagation()));
  dlg.addEventListener('cancel', e => e.preventDefault());
  const onSize = () => { draw(); scopes(); }, leave = () => { try { reg.commit(cp(E.d), true); } catch (e) { /* closing */ } };
  window.addEventListener('resize', onSize); window.addEventListener('pagehide', leave);
  function close() { clearTimeout(runT); window.removeEventListener('resize', onSize); window.removeEventListener('pagehide', leave); reg.commit(cp(E.d), true); ED = null; dlg.close(); dlg.remove(); reg.done(); }
  E.close = close;
  tree(); panel(); scopes(); simulate(); scopes(); fit(); cv.focus({ preventScroll: true });
}

// Open model on the block, or a double click on it (heard once, also when the module is started again)
if (window.__cgSimuOff) window.__cgSimuOff();
{
  const down = e => { if (e.target.closest && e.target.closest('[data-sm-open]')) { e.stopPropagation(); if (e.type === 'click') { e.preventDefault(); openEditor(e.target.closest('[data-sm-open]').dataset.smOpen); } } };
  // the sheet takes the pointer while it is pressed, so the event names the sheet: the block is found by the place
  const dbl = e => { const t = e.target.closest && e.target.closest('dialog') ? null : document.elementFromPoint(e.clientX, e.clientY), b = t && t.closest('.sm-box[data-sm]'); if (b) { e.preventDefault(); e.stopPropagation(); openEditor(b.dataset.sm); } };
  document.addEventListener('pointerdown', down, true); document.addEventListener('click', down, true); document.addEventListener('dblclick', dbl, true);
  window.__cgSimuOff = () => { document.removeEventListener('pointerdown', down, true); document.removeEventListener('click', down, true); document.removeEventListener('dblclick', dbl, true); };
}

CG.region({
  kind: 'simumath', name: 'SimuMath', desc: 'A block diagram simulated over time', width: 680,
  create: () => EX[0][1](), lines, render, inspector,
  key: (d, id) => { const r = LAST.get(String(id)), e = ERRS.get(String(id)); return [r ? r.no : 0, e ? e.message : '']; }
});
