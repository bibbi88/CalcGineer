/* CalcGineer module: Beam diagrams (shear force and bending moment).
   Runs as function (CG) { … }: CG.functions adds beam__ for the formulas, CG.region the Beam region type.

   A Beam region's data:
     { L: '6 m',
       sup:   [{ t: 'pin' | 'roller' | 'fixed', x: '0', n: 'A' }, …],
       loads: [{ t: 'P' (point load, down) | 'q' (distributed, down; x → x2, v → v2) | 'C' (moment, clockwise), x, x2, v, v2, n }, …],
       side: 'tension' (sagging drawn below: the moment diagram on the tension side) | 'up' (positive up),
       unit: 'kN' | 'N', res: true (results to the sheet), suf: '' (added to the result names), fV: 'V', fM: 'M' }
   Each value is a formula, worked out on the sheet: '6 m', 'L/2', 'F_1'. A plain number is taken in m, kN, kN/m or kNm.

   Hidden lines put the values into beam__("id", what, k, L, nSup, (t, x)…, nLoads, (t, x, x2, v, v2)…), which solves the
   beam (stiffness method, EI = 1: exact reactions for any supports, also continuous beams and propped cantilevers),
   then works out V(x) and M(x) by equilibrium from the left. Signs: up and clockwise-turning shear positive,
   sagging moment positive. */
const SOL = new Map();      // the last solution of each beam (by region id), for drawing
const CACHE = new Map();    // solutions by their numbers (V(x) and M(x) are called many times)
const math = CG.math;
const DIMS = { len: ['m', 'a length'], force: ['N', 'a force'], dist: ['N/m', 'a force per length (like kN/m)'], mom: ['N m', 'a moment (like kNm)'] };
const SCALE = { len: 1, force: 1000, dist: 1000, mom: 1000 };   // plain numbers: m, kN, kN/m, kNm

function si(v, kind, what) {
  if (math.isUnit && math.isUnit(v)) {
    try { return v.toNumber(DIMS[kind][0]); }
    catch (e) { throw new Error(what + ' must be ' + DIMS[kind][1] + '.'); }
  }
  const n = typeof v === 'number' ? v : (v && typeof v.valueOf === 'function' ? +v.valueOf() : NaN);
  if (!isFinite(n)) throw new Error(what + ' isn’t a number.');
  return n * SCALE[kind];
}

// beam__(id, what, k, L, nS, (t, x)×nS, nL, (t, x, x2, v, v2)×nL)
function beam__(id, what, k, ...a) {
  const L = si(a[0], 'len', 'The length');
  if (!(L > 0)) throw new Error('The beam needs a length above 0.');
  let i = 1;
  const nS = +a[i++], sup = [];
  for (let j = 0; j < nS; j++) { const t = ['pin', 'roller', 'fixed'][+a[i++]]; const x = si(a[i++], 'len', 'Support ' + (j + 1) + '’s place'); sup.push({ t, x }); }
  const nL = +a[i++], loads = [];
  for (let j = 0; j < nL; j++) {
    const t = ['P', 'q', 'C'][+a[i++]], kind = t === 'P' ? 'force' : t === 'q' ? 'dist' : 'mom', nm = 'Load ' + (j + 1);
    const x = si(a[i++], 'len', nm + '’s place'), x2 = si(a[i++], 'len', nm + '’s end'), v = si(a[i++], kind, nm), v2 = si(a[i++], kind, nm + '’s end value');
    loads.push(t === 'q' ? { t, x: Math.min(x, x2), x2: Math.max(x, x2), v: x <= x2 ? v : v2, v2: x <= x2 ? v2 : v } : { t, x, v });
  }
  const key = JSON.stringify([L, sup, loads]);
  let s = CACHE.get(key);
  if (!s) { s = solve(L, sup, loads); if (CACHE.size > 200) CACHE.clear(); CACHE.set(key, s); }
  SOL.set(String(id), s);
  const kk = typeof k === 'number' ? k : (math.isUnit && math.isUnit(k) ? si(k, 'len', 'x') : +k);
  switch (String(what)) {
    case 'ok': return 1;
    case 'R': if (!s.R[kk]) throw new Error('There is no support ' + (kk + 1) + '.'); return math.unit(s.R[kk].R, 'N');
    case 'MR': return math.unit(s.R[kk] ? s.Mat(s.R[kk].x) : 0, 'N m');
    case 'V': return math.unit(s.V(kk, 'R'), 'N');
    case 'M': return math.unit(s.M(kk, 'R'), 'N m');
    case 'Vmax': return math.unit(s.ext.V, 'N');
    case 'Mmax': return math.unit(s.ext.M, 'N m');
    case 'xMmax': return math.unit(s.ext.xM, 'm');
  }
  throw new Error('beam__ doesn’t know ' + what + '.');
}

function solve(L, sup, loads) {
  for (const s of sup) if (s.x < -1e-9 || s.x > L + 1e-9) throw new Error('A support is outside the beam (0 … ' + fmt(L) + ' m).');
  for (const l of loads) if (l.x < -1e-9 || l.x > L + 1e-9 || (l.t === 'q' && l.x2 > L + 1e-9)) throw new Error('A load is outside the beam (0 … ' + fmt(L) + ' m).');
  if (!sup.length) throw new Error('Add a support: the beam isn’t held.');
  // nodes at the ends, supports and wherever a load starts, ends or acts
  const xs = [0, L];
  sup.forEach(s => xs.push(s.x)); loads.forEach(l => { xs.push(l.x); if (l.t === 'q') xs.push(l.x2); });
  const X = [...new Set(xs.map(x => +x.toFixed(9)))].sort((a, b) => a - b);
  const n = X.length, N = 2 * n, node = x => X.findIndex(v => Math.abs(v - x) < 1e-8);
  const K = Array.from({ length: N }, () => new Float64Array(N)), F = new Float64Array(N);
  for (let e = 0; e < n - 1; e++) {
    const h = X[e + 1] - X[e]; if (h <= 0) continue;
    const c = 1 / (h * h * h), d = [2 * e, 2 * e + 1, 2 * e + 2, 2 * e + 3];
    const k = [[12, 6 * h, -12, 6 * h], [6 * h, 4 * h * h, -6 * h, 2 * h * h], [-12, -6 * h, 12, -6 * h], [6 * h, 2 * h * h, -6 * h, 4 * h * h]];
    for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) K[d[r]][d[q]] += k[r][q] * c;
    // distributed loads on this element (linear, downward): consistent nodal forces
    loads.filter(l => l.t === 'q' && l.x <= X[e] + 1e-9 && l.x2 >= X[e + 1] - 1e-9 && l.x2 > l.x).forEach(l => {
      const qa = qAt(l, X[e]), qb = qAt(l, X[e + 1]), w1 = -qa, w2 = -qb;
      F[d[0]] += h * (7 * w1 + 3 * w2) / 20; F[d[1]] += h * h * (3 * w1 + 2 * w2) / 60;
      F[d[2]] += h * (3 * w1 + 7 * w2) / 20; F[d[3]] -= h * h * (2 * w1 + 3 * w2) / 60;
    });
  }
  loads.forEach(l => { const i = node(l.x); if (l.t === 'P') F[2 * i] -= l.v; if (l.t === 'C') F[2 * i + 1] -= l.v; });
  const fixedDof = new Set();
  sup.forEach(s => { const i = node(s.x); fixedDof.add(2 * i); if (s.t === 'fixed') fixedDof.add(2 * i + 1); });
  const free = [...Array(N).keys()].filter(d => !fixedDof.has(d));
  const u = new Float64Array(N);
  if (free.length) {
    const A = free.map(r => free.map(c => K[r][c])), b = free.map(r => F[r]);
    const sol = gauss(A, b);
    if (!sol) throw new Error('The beam isn’t held in place: it could turn or move. Add or change supports (one fixed end, or two supports).');
    free.forEach((d, j) => { u[d] = sol[j]; });
  }
  // reactions: what the supports push (up positive)
  const reac = d => { let r = -F[d]; for (let c = 0; c < N; c++) r += K[d][c] * u[c]; return r; };
  const R = sup.map(s => { const i = node(s.x); return { x: s.x, t: s.t, R: clean(reac(2 * i)), C: s.t === 'fixed' ? clean(-reac(2 * i + 1)) : 0 }; });
  // V(x), M(x) by equilibrium of what is left of x (side 'L': just left of x, 'R': just right)
  const forces = R.map(r => ({ x: r.x, F: r.R, C: r.C })).concat(loads.filter(l => l.t === 'P').map(l => ({ x: l.x, F: -l.v, C: 0 }))).concat(loads.filter(l => l.t === 'C').map(l => ({ x: l.x, F: 0, C: l.v })));
  const left = (xi, x, side) => side === 'L' ? xi < x - 1e-9 : xi <= x + 1e-9;
  function V(x, side) {
    let v = 0;
    forces.forEach(f => { if (left(f.x, x, side)) v += f.F; });
    loads.forEach(l => { if (l.t === 'q' && x > l.x) { const u2 = Math.min(x, l.x2) - l.x, k = l.x2 > l.x ? (l.v2 - l.v) / (l.x2 - l.x) : 0; v -= l.v * u2 + k * u2 * u2 / 2; } });
    return clean(v);
  }
  function M(x, side) {
    let m = 0;
    forces.forEach(f => { if (left(f.x, x, side)) m += f.F * (x - f.x) + f.C; });
    loads.forEach(l => {
      if (l.t === 'q' && x > l.x) {
        const u2 = Math.min(x, l.x2) - l.x, k = l.x2 > l.x ? (l.v2 - l.v) / (l.x2 - l.x) : 0, a = x - l.x;
        m -= l.v * a * u2 - l.v * u2 * u2 / 2 + k * a * u2 * u2 / 2 - k * u2 * u2 * u2 / 3;
      }
    });
    return clean(m);
  }
  // the internal moment at a support (fixed end: the moment the diagram shows there)
  const Mat = x => Math.abs(M(x, 'L')) > Math.abs(M(x, 'R')) ? M(x, 'L') : M(x, 'R');
  // points to draw: every node from both sides, and many in between (curves under distributed loads)
  const pts = [];
  for (let e = 0; e < n; e++) {
    pts.push({ x: X[e], V: V(X[e], 'L'), M: M(X[e], 'L') }, { x: X[e], V: V(X[e], 'R'), M: M(X[e], 'R') });
    if (e < n - 1) for (let j = 1; j < 24; j++) { const x = X[e] + (X[e + 1] - X[e]) * j / 24; pts.push({ x, V: V(x, 'R'), M: M(x, 'R') }); }
  }
  pts[0].V = 0; pts[0].M = 0; pts[pts.length - 1].V = 0; pts[pts.length - 1].M = 0;   // diagrams start and end at the axis
  let ext = { V: 0, M: 0, xM: 0, xV: 0 };
  pts.forEach(p => { if (Math.abs(p.V) > Math.abs(ext.V)) { ext.V = p.V; ext.xV = p.x; } if (Math.abs(p.M) > Math.abs(ext.M)) { ext.M = p.M; ext.xM = p.x; } });
  // a maximum between points: where V = 0 under a distributed load
  for (let e = 0; e < n - 1; e++) {
    const a = X[e], b = X[e + 1], va = V(a, 'R'), vb = V(b, 'L');
    if (va * vb < 0) { let lo = a, hi = b; for (let it = 0; it < 60; it++) { const mid = (lo + hi) / 2; if (V(mid, 'R') * va > 0) lo = mid; else hi = mid; } const xm = (lo + hi) / 2, mm = M(xm, 'R'); if (Math.abs(mm) >= Math.abs(ext.M) - 1e-9) { ext.M = mm; ext.xM = xm; } pts.push({ x: xm, V: 0, M: mm, peak: true }); }
  }
  pts.sort((p, q) => p.x - q.x);
  return { L, X, sup, loads, R, V, M, Mat, pts, ext };
}
const clean = v => Math.abs(v) < 1e-9 ? 0 : v;
function fmt(v) { return CG.num(v); }

// Gaussian elimination with partial pivoting; null when singular
function gauss(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  const scale = Math.max(1e-30, ...A.map(r => Math.max(...r.map(Math.abs))));
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-11 * scale) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < n; r++) { const f = M[r][c] / M[c][c]; if (f) for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) { let s = M[r][n]; for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k]; x[r] = s / M[r][r]; }
  return x;
}
const qAt = (l, x) => l.x2 > l.x ? l.v + (l.v2 - l.v) * (x - l.x) / (l.x2 - l.x) : l.v;

CG.functions({ beam__ });

/* ---------- the region ---------- */
const TYPES_S = ['pin', 'roller', 'fixed'], TYPES_L = ['P', 'q', 'C'];
const ex = s => '(' + (String(s == null ? '' : s).trim() || '0') + ')';
const supName = (s, j) => (s.n || String.fromCharCode(65 + j)).trim();
function args(d) {
  const a = [ex(d.L), String(d.sup.length)];
  d.sup.forEach(s => a.push(String(Math.max(0, TYPES_S.indexOf(s.t))), ex(s.x)));
  a.push(String(d.loads.length));
  d.loads.forEach(l => {
    const isQ = l.t === 'q';
    a.push(String(Math.max(0, TYPES_L.indexOf(l.t))), ex(l.x), ex(isQ ? (l.x2 || l.x) : l.x), ex(l.v), ex(isQ && String(l.v2 || '').trim() ? l.v2 : l.v));
  });
  return a.join(', ');
}
function lines(d, id) {
  const A = args(d), call = (what, k) => 'beam__("' + id + '", "' + what + '", ' + k + ', ' + A + ')';
  const out = ['bm__' + id.replace(/\W/g, '') + ' := ' + call('ok', 0)];
  if (d.res === false) return out;
  const suf = String(d.suf || '').trim().replace(/\W/g, '');
  d.sup.forEach((s, j) => {
    const nm = supName(s, j).replace(/\W/g, '') || String.fromCharCode(65 + j);
    out.push('R_' + nm + suf + ' := ' + call('R', j));
    if (s.t === 'fixed') out.push('M_' + nm + suf + ' := ' + call('MR', j));
  });
  out.push('V_max' + suf + ' := ' + call('Vmax', 0), 'M_max' + suf + ' := ' + call('Mmax', 0), 'x_Mmax' + suf + ' := ' + call('xMmax', 0));
  const fV = (String(d.fV || 'V').trim().replace(/\W/g, '') || 'V') + suf, fM = (String(d.fM || 'M').trim().replace(/\W/g, '') || 'M') + suf;
  out.push(fV + '(x) := ' + call('V', 'x'), fM + '(x) := ' + call('M', 'x'));
  return out;
}

/* ---------- drawing ---------- */
const svgEsc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
function render(d, ctx) {
  const s = SOL.get(String(ctx.id));
  const W = Math.max(320, ctx.w || 560);
  const errs = ctx.errors || [];
  if (errs.length || !s) {
    return '<div class="bm-box" style="width:' + W + 'px"><div class="bm-head"><b>Beam</b></div><div class="bm-err">' +
      (errs.length ? errs.map(CG.esc).join('<br>') : 'Working it out…') + '</div></div>';
  }
  const uF = d.unit === 'N' ? 'N' : 'kN', fF = uF === 'N' ? 1 : 1000, uM = uF + 'm', uQ = uF + '/m';
  const num = v => fmt(v);
  const FV = v => num(v / fF), x0 = 56, x1 = W - 36, sx = x => x0 + (x / s.L) * (x1 - x0);
  const keyX = [...new Set(s.X)];
  let y = 0, out = '';
  const guides = [];
  /* 1. the beam, supports and loads */
  const showLoad = d.show !== false;
  const LH = 178, by = 92;   // panel height, the beam's line
  out += '<g class="bm-load">';
  // distributed loads above the beam: an outline and arrows
  const qs = s.loads.filter(l => l.t === 'q'), qmax = Math.max(1e-12, ...qs.map(l => Math.max(Math.abs(l.v), Math.abs(l.v2))));
  qs.forEach(l => {
    const ha = 34 * Math.abs(l.v) / qmax, hb = 34 * Math.abs(l.v2) / qmax, xa = sx(l.x), xb = sx(l.x2), top = by - 6;
    out += '<path class="bm-q" d="M' + xa + ' ' + top + 'L' + xa + ' ' + (top - ha) + 'L' + xb + ' ' + (top - hb) + 'L' + xb + ' ' + top + 'Z"/>';
    const nA = Math.max(2, Math.round((xb - xa) / 22));
    for (let j = 0; j <= nA; j++) { const t = j / nA, xx = xa + (xb - xa) * t, hh = ha + (hb - ha) * t; if (hh > 3) out += arrow(xx, top - hh, xx, top, 'bm-qa'); }
    const lab = (Math.abs(l.v - l.v2) < 1e-9 ? 'q = ' + num(l.v / fF) : num(l.v / fF) + ' … ' + num(l.v2 / fF)) + ' ' + uQ;
    out += '<text class="bm-t" x="' + (xa + 2) + '" y="' + (top - Math.max(ha, hb) - 5) + '">' + svgEsc(lab) + '</text>';
  });
  // point loads and moments
  s.loads.forEach((l, j) => {
    const src = d.loads[j] || {}, nm = String(src.n || '').trim();
    if (l.t === 'P') {
      const X = sx(l.x), up = l.v < 0, top = qs.length ? by - 6 - 34 - 34 : by - 46;
      out += up ? arrow(X, by - 6, X, top, 'bm-p') : arrow(X, top, X, by - 6, 'bm-p');
      const right = X > x1 - 80;
      out += '<text class="bm-t b" x="' + (X + (right ? -5 : 5)) + '" y="' + (top + 4) + '"' + (right ? ' text-anchor="end"' : '') + '>' + svgEsc((nm ? nm + ' = ' : '') + num(Math.abs(l.v) / fF) + ' ' + uF) + '</text>';
    }
    if (l.t === 'C') {
      const X = sx(l.x), r = 14, cw = l.v >= 0;
      // an arc around the point, the head showing the way it turns
      const a0 = cw ? 200 : -20, a1 = cw ? -20 : 200, p = a => [X + r * Math.cos(a * Math.PI / 180), by - r * Math.sin(a * Math.PI / 180)];
      const [ax, ay] = p(a0), [bx, by2] = p(a1);
      out += '<path class="bm-m" d="M' + ax + ' ' + ay + 'A' + r + ' ' + r + ' 0 1 ' + (cw ? 1 : 0) + ' ' + bx + ' ' + by2 + '"/>';
      const tdir = cw ? -1 : 1;
      out += '<path class="bm-mh" d="M' + bx + ' ' + by2 + 'l' + (-5 * tdir) + ' ' + (-6) + 'M' + bx + ' ' + by2 + 'l' + (7 * tdir) + ' ' + (-2) + '"/>';
      out += '<text class="bm-t b" x="' + (X + r + 3) + '" y="' + (by - r - 4) + '">' + svgEsc((nm ? nm + ' = ' : '') + num(Math.abs(l.v) / fF) + ' ' + uM) + '</text>';
    }
  });
  // the beam itself
  out += '<line class="bm-beam" x1="' + sx(0) + '" y1="' + by + '" x2="' + sx(s.L) + '" y2="' + by + '"/>';
  // supports and their reactions (below)
  s.R.forEach((r, j) => {
    const X = sx(r.x), nm = supName(d.sup[j] || {}, j);
    if (r.t === 'fixed') {
      const left = r.x < s.L / 2, wx = left ? X - 4 : X + 4;
      out += '<line class="bm-sup" x1="' + wx + '" y1="' + (by - 22) + '" x2="' + wx + '" y2="' + (by + 22) + '"/>';
      for (let k = -20; k <= 16; k += 6) out += '<line class="bm-hatch" x1="' + wx + '" y1="' + (by + k) + '" x2="' + (wx + (left ? -7 : 7)) + '" y2="' + (by + k + 6) + '"/>';
    } else {
      out += '<path class="bm-sup" d="M' + X + ' ' + (by + 3) + 'L' + (X - 9) + ' ' + (by + 18) + 'L' + (X + 9) + ' ' + (by + 18) + 'Z"/>';
      if (r.t === 'roller') { out += '<circle class="bm-sup" cx="' + (X - 5) + '" cy="' + (by + 22) + '" r="3"/><circle class="bm-sup" cx="' + (X + 5) + '" cy="' + (by + 22) + '" r="3"/>'; }
      const gy = by + (r.t === 'roller' ? 26 : 19);
      out += '<line class="bm-sup" x1="' + (X - 13) + '" y1="' + gy + '" x2="' + (X + 13) + '" y2="' + gy + '"/>';
      for (let k = -12; k <= 8; k += 5) out += '<line class="bm-hatch" x1="' + (X + k) + '" y1="' + gy + '" x2="' + (X + k - 4) + '" y2="' + (gy + 5) + '"/>';
    }
    // reaction: an arrow from below, its value
    const ry = by + 36, up = r.R >= 0;
    if (Math.abs(r.R) > 0) out += up ? arrow(X, ry + 26, X, ry, 'bm-r') : arrow(X, ry, X, ry + 26, 'bm-r');
    const lr = X > x1 - 90, ta = lr ? ' text-anchor="end"' : '', lx = X + (lr ? -6 : 5);
    out += '<text class="bm-t r" x="' + lx + '" y="' + (ry + 24) + '"' + ta + '>' + svgEsc('R') + '<tspan class="sub" dy="3">' + svgEsc(nm) + '</tspan><tspan dy="-3"> = ' + svgEsc(num(r.R / fF) + ' ' + uF) + '</tspan></text>';
    if (r.t === 'fixed' && Math.abs(r.C) > 0) out += '<text class="bm-t r" x="' + lx + '" y="' + (ry + 38) + '"' + ta + '>' + svgEsc('M') + '<tspan class="sub" dy="3">' + svgEsc(nm) + '</tspan><tspan dy="-3"> = ' + svgEsc(num(s.Mat(r.x) / fF) + ' ' + uM) + '</tspan></text>';
    out += '<text class="bm-t n" x="' + (X - 6) + '" y="' + (by - 10) + '" text-anchor="end">' + svgEsc(nm) + '</text>';
  });
  // dimension line under everything: the lengths between key points
  const dy = by + 82;
  out += '<line class="bm-dim" x1="' + sx(0) + '" y1="' + dy + '" x2="' + sx(s.L) + '" y2="' + dy + '"/>';
  keyX.forEach(x => { out += '<line class="bm-dim" x1="' + sx(x) + '" y1="' + (dy - 4) + '" x2="' + sx(x) + '" y2="' + (dy + 4) + '"/>'; });
  for (let j = 0; j < keyX.length - 1; j++) { const a = keyX[j], b = keyX[j + 1]; if (sx(b) - sx(a) > 24) out += '<text class="bm-t d" x="' + ((sx(a) + sx(b)) / 2) + '" y="' + (dy - 3) + '" text-anchor="middle">' + svgEsc(num(b - a)) + '</text>'; }
  out += '<text class="bm-t d" x="' + x1 + '" y="' + (dy + 13) + '" text-anchor="end">' + svgEsc('[m]  L = ' + num(s.L)) + '</text>';
  out += '</g>';
  y = LH;
  /* 2. shear force and 3. bending moment */
  const diagram = (title, unit, vals, flip, cls) => {
    const mx = Math.max(1e-12, ...vals.map(p => Math.abs(p.v)));
    const up = v => (flip ? -v : v);   // how far up it's drawn
    const maxUp = Math.max(0, ...vals.map(p => up(p.v))), maxDn = Math.max(0, ...vals.map(p => -up(p.v)));
    const span = maxUp + maxDn, H = span > 0 && Math.min(maxUp, maxDn) / span < 0.12 ? 96 : 124;
    const top = y + 22, usable = H - 36, k = span > 0 ? usable / span : 0, mid = top + (span > 0 ? maxUp * k : usable / 2);
    const sy = v => mid - up(v) * k;
    let g = '<g class="' + cls + '">';
    g += '<text class="bm-title" x="4" y="' + (y + 14) + '">' + title + ' <tspan class="u">[' + unit + ']</tspan></text>';
    let path = 'M' + sx(vals[0].x) + ' ' + mid;
    vals.forEach(p => { path += 'L' + sx(p.x).toFixed(2) + ' ' + sy(p.v).toFixed(2); });
    path += 'L' + sx(vals[vals.length - 1].x) + ' ' + mid + 'Z';
    g += '<path class="bm-fill" d="' + path + '"/>';
    g += '<line class="bm-axis" x1="' + sx(0) + '" y1="' + mid + '" x2="' + sx(s.L) + '" y2="' + mid + '"/>';
    // + and − where the diagram is mostly on one side
    const pos = vals.filter(p => p.v > mx * 0.05), neg = vals.filter(p => p.v < -mx * 0.05);
    // (at the part's largest value, halfway to the axis)
    // (in the middle of the stretch around the part's largest value, halfway to the axis)
    const signAt = (sgn, ch) => {
      let i = -1; vals.forEach((p, j) => { if (sgn * p.v > 0 && (i < 0 || sgn * p.v > sgn * vals[i].v)) i = j; });
      if (i < 0) return;
      const lim = 0.4 * sgn * vals[i].v; let a = i, b = i;
      while (a > 0 && sgn * vals[a - 1].v >= lim) a--;
      while (b < vals.length - 1 && sgn * vals[b + 1].v >= lim) b++;
      const p = vals[Math.round((a + b) / 2)];
      g += '<text class="bm-sign" x="' + Math.min(x1 - 8, Math.max(x0 + 8, sx(p.x))) + '" y="' + (sy(p.v * 0.45) + 5) + '" text-anchor="middle">' + ch + '</text>';
    };
    if (pos.length) signAt(1, '+');
    if (neg.length) signAt(-1, '−');
    // values at the key points (both sides of a jump) and at peaks; overlapping labels left out
    const placed = [];
    const label = (x, v, strong) => {
      if (Math.abs(v) < mx * 1e-6 && !strong) return;
      const X = sx(x), Y = sy(v) + (up(v) >= 0 ? -5 : 13);
      if (placed.some(q => Math.abs(q[0] - X) < 34 && Math.abs(q[1] - Y) < 12)) return;
      placed.push([X, Y]);
      g += '<text class="bm-t v' + (strong ? ' b' : '') + '" x="' + X + '" y="' + Y + '" text-anchor="middle">' + svgEsc(num(v / fF)) + '</text>';
    };
    return { g, label, sy, up, mid, H, skip: (X, Y) => placed.push([X, Y]), end: () => g + '</g>' };
  };
  // shear
  const Vv = s.pts.map(p => ({ x: p.x, v: p.V })), Mv = s.pts.map(p => ({ x: p.x, v: p.M }));
  if (d.showV !== false) {
    const D = diagram('V', uF, Vv, false, 'bm-v');
    keyX.forEach(x => { D.label(x, s.V(x, 'L')); D.label(x, s.V(x, 'R')); });
    out += D.end(); guides.push([y, y + D.H + 8]); y += D.H + 8;
  }
  if (d.showM !== false) {
    const flip = d.side !== 'up';   // tension side: sagging (positive) drawn below the axis
    const D = diagram('M', uM, Mv, flip, 'bm-mm');
    let g = '';
    // the largest moment: a dot and its value with where it is (its place kept free of other values)
    const e = s.ext;
    if (Math.abs(e.M) > 0) { const X = sx(e.xM); D.skip(X, D.sy(e.M) + (D.up(e.M) >= 0 ? -5 : 13)); D.skip(X - 40, D.sy(e.M) + (D.up(e.M) >= 0 ? -9 : 17)); D.skip(X + 40, D.sy(e.M) + (D.up(e.M) >= 0 ? -9 : 17)); }
    keyX.forEach(x => { D.label(x, s.M(x, 'L')); D.label(x, s.M(x, 'R')); });
    // the other peaks (where V = 0 in a span)
    s.pts.filter(p => p.peak && Math.abs(p.x - e.xM) > 1e-6).forEach(p => D.label(p.x, p.M));
    if (Math.abs(e.M) > 0) {
      const X = sx(e.xM), Y = D.sy(e.M);
      g += '<circle class="bm-dot" cx="' + X + '" cy="' + Y + '" r="3"/>';
      const tx = Math.min(x1 - 60, Math.max(x0 + 60, X)), ty = Y + (D.up(e.M) >= 0 ? -9 : 17);
      g += '<text class="bm-t b" x="' + tx + '" y="' + ty + '" text-anchor="middle">' + svgEsc('M') + '<tspan class="sub" dy="3">max</tspan><tspan dy="-3"> = ' + svgEsc(num(e.M / fF) + ' ' + uM + ' (x = ' + num(e.xM) + ' m)') + '</tspan></text>';
    }
    out += D.end().replace(/<\/g>$/, g + '</g>');
    guides.push([y, y + D.H + 8]); y += D.H + 8;
  }
  // dashed lines down from the key points through the diagrams
  let gl = '';
  if (guides.length) keyX.forEach(x => { gl += '<line class="bm-guide" x1="' + sx(x) + '" y1="' + (by + 30) + '" x2="' + sx(x) + '" y2="' + (y - 6) + '"/>'; });
  const conv = d.side !== 'up' ? 'M drawn on the tension side (sagging below)' : 'M positive up';
  return '<div class="bm-box" style="width:' + W + 'px"><svg class="bm-svg" viewBox="0 0 ' + W + ' ' + y + '" width="' + W + '" height="' + y + '" role="img" aria-label="Beam with shear force and bending moment diagrams">' + gl + out + '</svg>' +
    '<div class="bm-foot">' + svgEsc(conv) + ' · V: positive turns clockwise · loads down, moments clockwise positive</div></div>';
}
function arrow(xa, ya, xb, yb, cls) {
  const a = Math.atan2(yb - ya, xb - xa), h = 7;
  const p1 = [xb - h * Math.cos(a - 0.4), yb - h * Math.sin(a - 0.4)], p2 = [xb - h * Math.cos(a + 0.4), yb - h * Math.sin(a + 0.4)];
  return '<line class="' + cls + '" x1="' + xa + '" y1="' + ya + '" x2="' + xb + '" y2="' + yb + '"/><path class="' + cls + ' head" d="M' + xb + ' ' + yb + 'L' + p1[0] + ' ' + p1[1] + 'L' + p2[0] + ' ' + p2[1] + 'Z"/>';
}

/* ---------- the inspector ---------- */
function inspector(d, box, api) {
  const h = (tag, attrs, html) => { const e = document.createElement(tag); Object.assign(e, attrs || {}); if (html != null) e.innerHTML = html; return e; };
  const field = (obj, key, ph, w, title) => {
    const i = h('input', { className: 'bm-in', value: obj[key] == null ? '' : obj[key], placeholder: ph || '', title: title || '' });
    if (w) i.style.width = w;
    i.addEventListener('input', () => { obj[key] = i.value; api.changed(); });
    return i;
  };
  const sel = (obj, key, opts) => {
    const s = h('select', { className: 'gx-sel bm-sel' });
    opts.forEach(([v, l]) => s.appendChild(h('option', { value: v, textContent: l })));
    s.value = obj[key];
    s.addEventListener('change', () => { obj[key] = s.value; api.changed(true); api.rerender(); });
    return s;
  };
  box.innerHTML = '';
  box.appendChild(h('p', { className: 'in-help bm-lead' }, 'Values are formulas from the sheet, like <code>6 m</code>, <code>L/2</code> or <code>F_1</code>. A plain number is taken in m, kN, kN/m or kNm.'));
  // length
  const lr = h('div', { className: 'bm-row' }); lr.append(h('span', { className: 'bm-lab' }, 'Length'), field(d, 'L', '6 m', '110px', 'The beam’s length'));
  box.appendChild(lr);
  // supports
  box.appendChild(h('div', { className: 'in-label bm-sec' }, 'Supports'));
  const sh = h('div', { className: 'bm-grid bm-s' }); sh.append(h('span', null, 'Type'), h('span', null, 'At x'), h('span', null, 'Name'), h('span'));
  box.appendChild(sh);
  d.sup.forEach((s, j) => {
    const r = h('div', { className: 'bm-grid bm-s' });
    const rm = h('button', { type: 'button', className: 'linkish bm-rm', title: 'Remove this support', textContent: '✕' });
    rm.addEventListener('click', () => { d.sup.splice(j, 1); api.changed(true); api.rerender(); });
    r.append(sel(s, 't', [['pin', 'Pin (fixlager)'], ['roller', 'Roller (rullager)'], ['fixed', 'Fixed (inspänning)']]), field(s, 'x', '0 m'), field(s, 'n', String.fromCharCode(65 + j)), rm);
    box.appendChild(r);
  });
  const addS = h('button', { type: 'button', className: 'tbtn bm-add', textContent: '+ Support' });
  addS.addEventListener('click', () => { d.sup.push({ t: 'roller', x: d.L || '0', n: String.fromCharCode(65 + d.sup.length) }); api.changed(true); api.rerender(); });
  box.appendChild(addS);
  // loads
  box.appendChild(h('div', { className: 'in-label bm-sec' }, 'Loads'));
  d.loads.forEach((l, j) => {
    const card = h('div', { className: 'bm-load-card' });
    const top = h('div', { className: 'bm-row' });
    const rm = h('button', { type: 'button', className: 'linkish bm-rm', title: 'Remove this load', textContent: '✕' });
    rm.addEventListener('click', () => { d.loads.splice(j, 1); api.changed(true); api.rerender(); });
    top.append(sel(l, 't', [['P', 'Point load ↓'], ['q', 'Distributed load ↓'], ['C', 'Moment ↻']]), field(l, 'n', 'name', '70px', 'A name shown on the drawing (optional), like F_1'), rm);
    card.appendChild(top);
    const r2 = h('div', { className: 'bm-row' });
    if (l.t === 'q') {
      r2.append(h('span', { className: 'bm-lab' }, 'From x'), field(l, 'x', '0 m'), h('span', { className: 'bm-lab' }, 'to'), field(l, 'x2', 'L'));
      card.appendChild(r2);
      const r3 = h('div', { className: 'bm-row' });
      r3.append(h('span', { className: 'bm-lab' }, 'q'), field(l, 'v', '2 kN/m'), h('span', { className: 'bm-lab' }, 'to'), field(l, 'v2', 'same', null, 'The value at the end (empty: the same: a uniform load; another value: a triangle or trapezoid)'));
      card.appendChild(r3);
    } else {
      r2.append(h('span', { className: 'bm-lab' }, 'At x'), field(l, 'x', '2 m'), h('span', { className: 'bm-lab' }, l.t === 'C' ? 'M' : 'F'), field(l, 'v', l.t === 'C' ? '5 kNm' : '10 kN', null, l.t === 'C' ? 'Clockwise positive' : 'Down positive (a negative value points up)'));
      card.appendChild(r2);
    }
    box.appendChild(card);
  });
  const addL = h('div', { className: 'bm-row' });
  [['P', '+ Point load'], ['q', '+ Distributed'], ['C', '+ Moment']].forEach(([t, lab]) => {
    const b = h('button', { type: 'button', className: 'tbtn bm-add', textContent: lab });
    b.addEventListener('click', () => { d.loads.push(t === 'q' ? { t, x: '0 m', x2: d.L || '1 m', v: '2 kN/m', v2: '' } : t === 'C' ? { t, x: '1 m', v: '5 kNm' } : { t, x: '1 m', v: '10 kN' }); api.changed(true); api.rerender(); });
    addL.appendChild(b);
  });
  box.appendChild(addL);
  // drawing
  box.appendChild(h('div', { className: 'in-label bm-sec' }, 'Diagrams'));
  const dr = h('div', { className: 'bm-row' });
  dr.append(h('span', { className: 'bm-lab' }, 'M on'), sel(d, 'side', [['tension', 'the tension side (sagging below)'], ['up', 'positive up']]));
  box.appendChild(dr);
  const ur = h('div', { className: 'bm-row' });
  ur.append(h('span', { className: 'bm-lab' }, 'Units'), sel(d, 'unit', [['kN', 'kN, kNm'], ['N', 'N, Nm']]));
  box.appendChild(ur);
  const chk = (key, lab) => { const l = h('label', { className: 'opt' }); const c = h('input', { type: 'checkbox', checked: d[key] !== false }); c.addEventListener('change', () => { d[key] = c.checked; api.changed(true); api.rerender(); }); l.append(c, h('span', null, lab)); return l; };
  box.append(chk('showV', 'Shear force diagram V'), chk('showM', 'Bending moment diagram M'));
  // results
  box.appendChild(h('div', { className: 'in-label bm-sec' }, 'Results on the sheet'));
  box.appendChild(chk('res', 'Give the results to the sheet'));
  if (d.res !== false) {
    const suf = String(d.suf || '').trim().replace(/\W/g, ''), fV = (d.fV || 'V') + suf, fM = (d.fM || 'M') + suf;
    const names = d.sup.map((s, j) => 'R_' + supName(s, j) + suf + (s.t === 'fixed' ? ', M_' + supName(s, j) + suf : '')).concat(['V_max' + suf, 'M_max' + suf, 'x_Mmax' + suf, fV + '(x)', fM + '(x)']);
    box.appendChild(h('p', { className: 'in-help' }, 'Formulas below the beam can use: ' + names.map(n => '<code>' + CG.esc(n) + '</code>').join(', ') + '. Like <code>σ := M_max' + CG.esc(suf) + ' / W</code> or <code>' + CG.esc(fM) + '(2 m) =</code>.'));
    const nr = h('div', { className: 'bm-row' });
    nr.append(h('span', { className: 'bm-lab' }, 'Names'), field(d, 'fV', 'V', '46px', 'The shear force function'), field(d, 'fM', 'M', '46px', 'The bending moment function'), h('span', { className: 'bm-lab' }, 'and'), field(d, 'suf', 'suffix', '70px', 'Added to every result name, for a second beam: 2 gives R_A2, M_max2, V2(x)'));
    box.appendChild(nr);
  }
  box.appendChild(h('p', { className: 'in-help bm-lead' }, 'Signs: loads down and moments clockwise are positive; shear V is positive when it turns a piece clockwise; a sagging moment is positive. Any supports work: also continuous beams and propped cantilevers.'));
}

CG.region({
  kind: 'beam',
  name: 'Beam',
  desc: 'Shear force and bending moment diagrams',
  width: 600,
  create: () => ({ L: '6 m', sup: [{ t: 'pin', x: '0 m', n: 'A' }, { t: 'roller', x: '6 m', n: 'B' }], loads: [{ t: 'P', x: '2 m', v: '10 kN', n: 'F' }, { t: 'q', x: '0 m', x2: '6 m', v: '2 kN/m', v2: '' }], side: 'tension', unit: 'kN', res: true, suf: '', fV: 'V', fM: 'M' }),
  lines,
  render,
  inspector,
  // what the drawing depends on besides the data: the solution's numbers
  key: (d, id) => { const s = SOL.get(String(id)); return s ? [s.L, s.R.map(r => r.R), s.ext.M, s.pts.length, s.loads] : null; }
});
