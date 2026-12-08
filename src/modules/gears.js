/* CalcGineer module: Gears (a spur gear pair, involute teeth).
   Runs as function (CG) { … }: CG.functions adds gear__ for the formulas, CG.region the Gear pair region type.

   A Gear pair region's data:
     { m: '3 mm', z1: '20', z2: '50', alpha: '20 deg', b: '30 mm', x1: '0', x2: '0',
       n1: '' (input speed), P: '' (power) or T1: '' (input torque), eta: '0.98',
       anim: false (turning on the sheet), table: true, res: true (results to the sheet), suf: '' (added to the names) }
   Each value is a formula from the sheet: '3 mm', 'm_n', 'z_1 + 2'. Plain numbers: mm, degrees, rpm, kW, Nm.

   Geometry (ISO 21771 / DIN 3960, external spur gears, no tip shortening):
     d = m z, d_b = d cos α, d_a = d + 2 m (1 + x), d_f = d − 2 m (1.25 − x), s = m (π/2 + 2 x tan α)
     inv α_w = inv α + 2 tan α (x1 + x2) / (z1 + z2), a_w = a cos α / cos α_w, a = m (z1 + z2) / 2
     ε_α = (√(r_a1² − r_b1²) + √(r_a2² − r_b2²) − a_w sin α_w) / (π m cos α)
   Forces at the operating pitch circle: F_t = 2 T1 / d_w1, F_r = F_t tan α_w, F_n = F_t / cos α_w. */
const math = CG.math;
const SOL = new Map();
const inv = a => Math.tan(a) - a;

function num(v, kind, what) {
  if (math.isUnit && math.isUnit(v)) {
    const to = { len: 'm', ang: 'rad', speed: 'rad/s', power: 'W', torque: 'N m' }[kind];
    try { return v.toNumber(to); } catch (e) { throw new Error(what + ' has the wrong unit.'); }
  }
  const n = typeof v === 'number' ? v : (v && typeof v.valueOf === 'function' ? +v.valueOf() : NaN);
  if (!isFinite(n)) throw new Error(what + ' isn’t a number.');
  // plain numbers: mm, degrees, rpm, kW, Nm
  return kind === 'len' ? n / 1000 : kind === 'ang' ? n * Math.PI / 180 : kind === 'speed' ? n * 2 * Math.PI / 60 : kind === 'power' ? n * 1000 : n;
}

function solve(m, z1, z2, al, x1, x2, b, w1, P, T1, eta) {
  if (!(m > 0)) throw new Error('The module m must be above 0.');
  [z1, z2].forEach((z, k) => { if (!(z >= 3) || Math.abs(z - Math.round(z)) > 1e-9) throw new Error('The number of teeth z' + (k + 1) + ' must be a whole number, 3 or more.'); });
  if (!(al > 0.1 && al < 0.7)) throw new Error('The pressure angle should be between about 6° and 40° (usually 20°).');
  const g = [{ z: z1, x: x1 }, { z: z2, x: x2 }].map(o => {
    const d = m * o.z;
    return Object.assign(o, { d, db: d * Math.cos(al), da: d + 2 * m * (1 + o.x), df: d - 2 * m * (1.25 - o.x), s: m * (Math.PI / 2 + 2 * o.x * Math.tan(al)),
      zmin: 2 * (1 - o.x) / Math.pow(Math.sin(al), 2) });
  });
  // the working pressure angle from the profile shifts (Newton on the involute function)
  const target = inv(al) + 2 * Math.tan(al) * (x1 + x2) / (z1 + z2);
  let aw = al;
  for (let k = 0; k < 50; k++) { const f = inv(aw) - target, fp = Math.pow(Math.tan(aw), 2); const st = f / fp; aw -= st; if (!(aw > 0)) aw = 1e-3; if (Math.abs(st) < 1e-14) break; }
  const a = m * (z1 + z2) / 2, a_w = a * Math.cos(al) / Math.cos(aw);
  const pb = Math.PI * m * Math.cos(al);
  const eps = (Math.sqrt(Math.max(0, (g[0].da / 2) ** 2 - (g[0].db / 2) ** 2)) + Math.sqrt(Math.max(0, (g[1].da / 2) ** 2 - (g[1].db / 2) ** 2)) - a_w * Math.sin(aw)) / pb;
  const dw1 = 2 * a_w * z1 / (z1 + z2), dw2 = 2 * a_w * z2 / (z1 + z2);
  const i = z2 / z1;
  const s = { m, al, aw, a, a_w, eps, i, g, b, dw1, dw2, p: Math.PI * m, pb };
  // speeds and loads (when given)
  if (w1 > 0) { s.w1 = w1; s.w2 = w1 / i; s.v = w1 * dw1 / 2; }
  let T = T1 > 0 ? T1 : (P > 0 && w1 > 0 ? P / w1 : 0);
  if (P > 0 && !(w1 > 0) && !(T1 > 0)) throw new Error('With a power, give the input speed n₁ too (or the torque T₁ instead).');
  if (T > 0) {
    const e = eta > 0 && eta <= 1 ? eta : 1;
    s.T1 = T; s.T2 = T * i * e; s.P = s.w1 ? T * s.w1 : null;
    s.Ft = 2 * T / dw1; s.Fr = s.Ft * Math.tan(aw); s.Fn = s.Ft / Math.cos(aw);
    if (b > 0) s.w = s.Ft / b;       // load per face width
  }
  return s;
}

// gear__(id, what, gear, m, z1, z2, α, x1, x2, b, n1, P, T1, η)
function gear__(id, what, k, mv, z1v, z2v, alv, x1v, x2v, bv, n1v, Pv, T1v, etav) {
  const z1 = num(z1v, 'n', 'z₁'), z2 = num(z2v, 'n', 'z₂');
  const s = solve(num(mv, 'len', 'The module m'), z1, z2, num(alv, 'ang', 'The pressure angle α'), num(x1v, 'n', 'x₁'), num(x2v, 'n', 'x₂'),
    num(bv, 'len', 'The face width b'), num(n1v, 'speed', 'The speed n₁'), num(Pv, 'power', 'The power P'), num(T1v, 'torque', 'The torque T₁'), num(etav, 'n', 'η'));
  SOL.set(String(id), s);
  const L = v => math.unit(v * 1000, 'mm'), G = s.g[(+k || 1) - 1];
  const need = (v, what2) => { if (v == null) throw new Error(what2); return v; };
  switch (String(what)) {
    case 'ok': return 1;
    case 'i': return s.i;
    case 'd': return L(G.d);
    case 'da': return L(G.da);
    case 'df': return L(G.df);
    case 'db': return L(G.db);
    case 's': return L(G.s);
    case 'a': return L(s.a);
    case 'aw': return L(s.a_w);
    case 'alw': return math.unit(s.aw * 180 / Math.PI, 'deg');
    case 'eps': return s.eps;
    case 'p': return L(s.p);
    case 'n2': return math.unit(need(s.w2, 'Give the input speed n₁ for n₂.') * 60 / (2 * Math.PI), 'rpm');
    case 'v': return math.unit(need(s.v, 'Give the input speed n₁ for the pitch line speed.'), 'm/s');
    case 'T1': return math.unit(need(s.T1, 'Give a power or a torque for the torques.'), 'N m');
    case 'T2': return math.unit(need(s.T2, 'Give a power or a torque for the torques.'), 'N m');
    case 'Ft': return math.unit(need(s.Ft, 'Give a power or a torque for the forces.'), 'N');
    case 'Fr': return math.unit(need(s.Fr, 'Give a power or a torque for the forces.'), 'N');
    case 'Fn': return math.unit(need(s.Fn, 'Give a power or a torque for the forces.'), 'N');
  }
  throw new Error('gear__ doesn’t know ' + what + '.');
}
CG.functions({ gear__ });

/* ---------- the region ---------- */
const ex = (s, dflt) => '(' + (String(s == null ? '' : s).trim() || dflt || '0') + ')';
const sufOf = d => String(d.suf || '').trim().replace(/\W/g, '');
function args(d) {
  return [ex(d.m, '1'), ex(d.z1, '20'), ex(d.z2, '40'), ex(d.alpha, '20'), ex(d.x1), ex(d.x2), ex(d.b), ex(d.n1), ex(d.P), ex(d.T1), ex(d.eta, '1')].join(', ');
}
const given = v => String(v == null ? '' : v).trim() !== '';
function names(d) {
  const s = sufOf(d), out = [['i_12', 'i', 0], ['d_1', 'd', 1], ['d_2', 'd', 2], ['d_a1', 'da', 1], ['d_a2', 'da', 2], ['d_f1', 'df', 1], ['d_f2', 'df', 2],
    ['d_b1', 'db', 1], ['d_b2', 'db', 2], ['a_w', 'aw', 0], ['alpha_w', 'alw', 0], ['epsilon_alpha', 'eps', 0], ['p_t', 'p', 0]];
  if (given(d.n1)) out.push(['n_2', 'n2', 0], ['v_t', 'v', 0]);
  if (given(d.T1) || (given(d.P) && given(d.n1))) out.push(['T_1', 'T1', 0], ['T_2', 'T2', 0], ['F_t', 'Ft', 0], ['F_r', 'Fr', 0], ['F_n', 'Fn', 0]);
  return out.map(([n, w, k]) => [n + s, w, k]);
}
function lines(d, id) {
  const A = args(d), call = (what, k) => 'gear__("' + id + '", "' + what + '", ' + k + ', ' + A + ')';
  const out = ['gr__' + id.replace(/\W/g, '') + ' := ' + call('ok', 0)];
  if (d.res === false) return out;
  names(d).forEach(([n, w, k]) => out.push(n + ' := ' + call(w, k)));
  return out;
}

/* ---------- drawing: two involute gears in mesh ---------- */
const f2 = v => CG.num(v);
function toothPath(G, m, al, cx, cy, sc, rot, dir) {
  const r = G.d / 2, rb = G.db / 2, ra = G.da / 2, rf = Math.max(G.df / 2, 0.2 * r);
  const psi = (Math.PI / 2 + 2 * G.x * Math.tan(al)) / G.z;       // half the tooth's angle at the pitch circle
  const phi = rho => psi + inv(al) - inv(Math.acos(Math.min(1, rb / rho)));
  const N = 8, pts = [];
  const P = (rho, a) => [cx + sc * rho * Math.cos(a), cy - sc * rho * Math.sin(a)];
  const r0 = Math.max(rb, rf);
  for (let k = 0; k < G.z; k++) {
    const c = rot - 2 * Math.PI * k / G.z;
    const flank = [];
    for (let j = 0; j <= N; j++) { const rho = r0 + (ra - r0) * j / N; flank.push([rho, Math.max(0, phi(rho))]); }
    // root to the left of the tooth, up the left flank, across the tip, down the right flank
    const left = flank.map(([rho, f]) => P(rho, c + f)), right = flank.slice().reverse().map(([rho, f]) => P(rho, c - f));
    if (rf < rb) { left.unshift(P(rf, c + flank[0][1])); right.push(P(rf, c - flank[0][1])); }
    pts.push(...left, ...right);
    // the root arc to the next tooth
    const a0 = c - flank[0][1], a1 = c - 2 * Math.PI / G.z + flank[0][1];
    for (let j = 1; j < 4; j++) pts.push(P(rf, a0 + (a1 - a0) * j / 4));
  }
  return 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z';
}
function render(d, ctx) {
  const s = SOL.get(String(ctx.id));
  const W = Math.max(360, ctx.w || 620);
  const errs = ctx.errors || [];
  if (errs.length || !s) return '<div class="gr-box" style="width:' + W + 'px"><div class="gr-head"><b>Gear pair</b></div><div class="gr-err">' + (errs.length ? errs.map(CG.esc).join('<br>') : 'Working it out…') + '</div></div>';
  const [g1, g2] = s.g;
  const span = g1.da / 2 + s.a_w + g2.da / 2, Hm = Math.max(g1.da, g2.da);
  const Wd = W - 20, sc = Math.min(Wd / span, 300 / Hm), H = Hm * sc + 40;
  const cx1 = 10 + (Wd - span * sc) / 2 + g1.da / 2 * sc, cx2 = cx1 + s.a_w * sc, cy = 20 + Hm * sc / 2;
  // gear 1 has a tooth on the line of centres, gear 2 a space there
  const p1 = toothPath(g1, s.m, s.al, 0, 0, sc, 0, 1), p2 = toothPath(g2, s.m, s.al, 0, 0, sc, Math.PI + Math.PI / g2.z, -1);
  const T1 = 12, T2 = T1 * s.i;
  const anim = (dirn, T) => d.anim ? '<animateTransform attributeName="transform" type="rotate" from="0" to="' + (dirn * 360) + '" dur="' + T.toFixed(2) + 's" repeatCount="indefinite" additive="sum"/>' : '';
  const circ = (cx, r, cls) => '<circle class="' + cls + '" cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + (r * sc).toFixed(1) + '"/>';
  let svg = '<svg class="gr-svg" width="' + W + '" height="' + H.toFixed(0) + '" viewBox="0 0 ' + W + ' ' + H.toFixed(0) + '">';
  svg += '<g transform="translate(' + cx1.toFixed(1) + ' ' + cy.toFixed(1) + ')"><g><path class="gr-g1" d="' + p1 + '"/>' + anim(-1, T1) + '<circle class="gr-hub" r="' + Math.max(3, g1.df / 2 * sc * 0.28).toFixed(1) + '"/></g></g>';
  svg += '<g transform="translate(' + cx2.toFixed(1) + ' ' + cy.toFixed(1) + ')"><g><path class="gr-g2" d="' + p2 + '"/>' + anim(1, T2) + '<circle class="gr-hub" r="' + Math.max(3, g2.df / 2 * sc * 0.28).toFixed(1) + '"/></g></g>';
  svg += circ(cx1, s.dw1 / 2, 'gr-pitch') + circ(cx2, s.dw2 / 2, 'gr-pitch');
  svg += '<line class="gr-axis" x1="' + (cx1 - 8) + '" y1="' + cy + '" x2="' + (cx2 + 8) + '" y2="' + cy + '"/>';
  // line of action through the pitch point
  const px = cx1 + s.dw1 / 2 * sc, L = Math.min(cx2 - cx1, 160) * 0.5;
  svg += '<line class="gr-loa" x1="' + (px - L * Math.sin(s.aw)).toFixed(1) + '" y1="' + (cy - L * Math.cos(s.aw)).toFixed(1) + '" x2="' + (px + L * Math.sin(s.aw)).toFixed(1) + '" y2="' + (cy + L * Math.cos(s.aw)).toFixed(1) + '"/>';
  svg += '<text class="gr-lab" x="' + cx1.toFixed(1) + '" y="' + (cy - 6).toFixed(1) + '" text-anchor="middle">1</text><text class="gr-lab" x="' + cx2.toFixed(1) + '" y="' + (cy - 6).toFixed(1) + '" text-anchor="middle">2</text>';
  // centre distance
  const yd = H - 8;
  svg += '<line class="gr-dim" x1="' + cx1.toFixed(1) + '" y1="' + yd + '" x2="' + cx2.toFixed(1) + '" y2="' + yd + '"/><line class="gr-dim" x1="' + cx1.toFixed(1) + '" y1="' + (yd - 4) + '" x2="' + cx1.toFixed(1) + '" y2="' + (yd + 4) + '"/><line class="gr-dim" x1="' + cx2.toFixed(1) + '" y1="' + (yd - 4) + '" x2="' + cx2.toFixed(1) + '" y2="' + (yd + 4) + '"/>';
  svg += '<text class="gr-dimt" x="' + ((cx1 + cx2) / 2).toFixed(1) + '" y="' + (yd - 3) + '" text-anchor="middle">a_w = ' + f2(s.a_w * 1000) + ' mm</text>';
  svg += '</svg>';
  const mm = v => f2(v * 1000) + ' mm';
  let tab = '';
  if (d.table !== false) {
    const row = (lab, a, b) => '<tr><th>' + lab + '</th><td>' + a + '</td><td>' + b + '</td></tr>';
    tab = '<table class="gr-tab"><thead><tr><th></th><th>Gear 1</th><th>Gear 2</th></tr></thead><tbody>' +
      row('Teeth z', g1.z, g2.z) + row('Profile shift x', f2(g1.x), f2(g2.x)) + row('Pitch circle d', mm(g1.d), mm(g2.d)) + row('Tip circle d<sub>a</sub>', mm(g1.da), mm(g2.da)) +
      row('Root circle d<sub>f</sub>', mm(g1.df), mm(g2.df)) + row('Base circle d<sub>b</sub>', mm(g1.db), mm(g2.db)) + row('Tooth thickness s', mm(g1.s), mm(g2.s)) +
      (s.w1 ? row('Speed n', f2(s.w1 * 60 / 2 / Math.PI) + ' rpm', f2(s.w2 * 60 / 2 / Math.PI) + ' rpm') : '') +
      (s.T1 ? row('Torque T', f2(s.T1) + ' Nm', f2(s.T2) + ' Nm') : '') + '</tbody></table>';
    const kv = (k, v) => '<span><i>' + k + '</i> = ' + v + '</span>';
    tab += '<div class="gr-kv">' + kv('m', mm(s.m)) + kv('α', f2(s.al * 180 / Math.PI) + '°') + kv('i', f2(s.i)) + kv('a', mm(s.a)) + kv('a<sub>w</sub>', mm(s.a_w)) +
      kv('α<sub>w</sub>', f2(s.aw * 180 / Math.PI) + '°') + kv('ε<sub>α</sub>', f2(s.eps)) + kv('p', mm(s.p)) +
      (s.v != null ? kv('v', f2(s.v) + ' m/s') : '') + (s.Ft ? kv('F<sub>t</sub>', f2(s.Ft / 1000) + ' kN') + kv('F<sub>r</sub>', f2(s.Fr / 1000) + ' kN') + kv('F<sub>n</sub>', f2(s.Fn / 1000) + ' kN') : '') + '</div>';
  }
  // checks a teacher would want to see
  const warn = [];
  s.g.forEach((G, k) => { if (G.z < G.zmin - 1e-9) warn.push('Gear ' + (k + 1) + ': undercut (z = ' + G.z + ' is below about ' + f2(G.zmin) + ' for this profile shift; a positive shift x helps).'); });
  s.g.forEach((G, k) => { const r = G.db / 2, ra = G.da / 2, psi = (Math.PI / 2 + 2 * G.x * Math.tan(s.al)) / G.z; const sa = 2 * ra * (psi + inv(s.al) - inv(Math.acos(r / ra))); if (sa < 0.2 * s.m) warn.push('Gear ' + (k + 1) + ': the tooth tip is too thin (' + mm(sa) + ' < 0.2 m).'); });
  if (s.eps < 1.1) warn.push('Contact ratio ε_α = ' + f2(s.eps) + ': below 1.1, the gears don’t run smoothly.');
  return '<div class="gr-box" style="width:' + W + 'px"><div class="gr-head"><b>Gear pair</b> · i = ' + f2(s.i) + ' · m = ' + mm(s.m) + '</div>' + svg + tab +
    (warn.length ? '<div class="gr-warn">' + warn.map(CG.esc).join('<br>') + '</div>' : '') + '</div>';
}

/* ---------- the inspector ---------- */
function inspector(d, box, api) {
  const h = (tag, attrs, html) => { const e = document.createElement(tag); Object.assign(e, attrs || {}); if (html != null) e.innerHTML = html; return e; };
  const field = (key, ph, title) => {
    const i = h('input', { className: 'gr-in', value: d[key] == null ? '' : d[key], placeholder: ph || '', title: title || '' });
    i.addEventListener('input', () => { d[key] = i.value; api.changed(); });
    i.addEventListener('change', () => api.rerender());
    return i;
  };
  const row = (lab, ...els) => { const r = h('div', { className: 'gr-row' }); r.append(h('span', { className: 'gr-lab' }, lab), ...els); return r; };
  const chk = (key, lab, dflt) => { const l = h('label', { className: 'opt' }); const c = h('input', { type: 'checkbox', checked: d[key] === undefined ? dflt : d[key] !== false }); c.addEventListener('change', () => { d[key] = c.checked; api.changed(true); api.rerender(); }); l.append(c, h('span', null, lab)); return l; };
  box.innerHTML = '';
  box.appendChild(h('p', { className: 'in-help gr-lead' }, 'Values are formulas from the sheet, like <code>3 mm</code> or <code>z_1</code>. Plain numbers: mm, degrees, rpm, kW, Nm.'));
  box.appendChild(h('div', { className: 'in-label gr-sec' }, 'Gears'));
  box.append(row('Module m', field('m', '3 mm', 'The module (pitch / π)')), row('Teeth z₁ · z₂', field('z1', '20', 'The driving gear'), field('z2', '50', 'The driven gear')),
    row('Pressure angle α', field('alpha', '20 deg')), row('Profile shift x₁ · x₂', field('x1', '0'), field('x2', '0')), row('Face width b', field('b', '30 mm', 'Optional: for the load per width')));
  box.appendChild(h('div', { className: 'in-label gr-sec' }, 'Speed and load (optional)'));
  box.append(row('Speed n₁', field('n1', '1450 rpm')), row('Power P', field('P', '5 kW', 'Or give the torque T₁')), row('or torque T₁', field('T1', '', 'Input torque on gear 1')), row('Efficiency η', field('eta', '0.98')));
  box.appendChild(h('div', { className: 'in-label gr-sec' }, 'Show'));
  box.append(chk('table', 'The table of dimensions', true), chk('anim', 'Turning (on the sheet)', false));
  box.appendChild(h('div', { className: 'in-label gr-sec' }, 'Results on the sheet'));
  box.appendChild(chk('res', 'Give the results to the sheet', true));
  if (d.res !== false) {
    box.appendChild(h('p', { className: 'in-help' }, 'Formulas below can use: ' + names(d).map(n => '<code>' + CG.esc(n[0]) + '</code>').join(', ') + '.'));
    box.appendChild(row('Suffix', field('suf', 'none', 'Added to every name, for a second pair: B gives d_1B, a_wB …')));
  }
  box.appendChild(h('p', { className: 'in-help gr-lead' }, 'External spur gears with involute teeth (ISO 21771): no tip shortening; forces at the operating pitch circle. Warnings show undercut, thin tips and a low contact ratio.'));
}

CG.region({
  kind: 'gears',
  name: 'Gear pair',
  desc: 'Spur gears: dimensions, ratio, forces, drawn in mesh',
  width: 620,
  create: () => ({ m: '3 mm', z1: '20', z2: '50', alpha: '20 deg', b: '30 mm', x1: '0', x2: '0', n1: '1450 rpm', P: '5 kW', T1: '', eta: '0.98', anim: false, table: true, res: true, suf: '' }),
  lines,
  render,
  inspector,
  key: (d, id) => { const s = SOL.get(String(id)); return s ? [s.a_w, s.g.map(g => [g.z, g.x]), s.m, s.Ft || 0, s.w1 || 0, d.anim, d.table] : null; }
});
