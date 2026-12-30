// SimuMath's engine against exact solutions. Run: node test_simumath_engine.js
const SM = require('./src/modules/simumath-engine.js');
let bad = 0;
const check = (ok, what, got) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + what + (ok ? '' : '   got ' + JSON.stringify(got))); };
const near = (a, b, tol) => Math.abs(a - b) <= tol;
// blocks as [id, type, params], wires as 'a>b' or 'a>b.1'
const M = (bl, w) => ({ blocks: bl.map(([id, t, p]) => ({ id, t, p: p || {} })), wires: w.map(s => { const [a, r] = s.split('>'), [b, i] = r.split('.'); return { a, b, i: +(i || 0) }; }) });
const DEF = { '-inf': -Infinity, inf: Infinity };
const val = (b, k) => { const q = SM.B[b.t].params.find(x => x.k === k); let v = b.p[k]; if (v === undefined) { v = q.def; if (v in DEF) return DEF[v]; if (q.kind === 'expr') v = parseFloat(v) * (/%/.test(v) ? 0.01 : 1); } return v; };
const run = (m, o) => SM.simulate(m, val, Object.assign({ T: 10, solver: 'rk45', N: 200 }, o));
const worst = (r, id, f) => Math.max(...r.sig(id).y.map((v, i) => Math.abs(v - f(r.t[i]))));

// mass, spring and damper: m x'' + c x' + k x = F
const msd = M([['F', 'const', { v: 10 }], ['s', 'sum', { s: '+--' }], ['m', 'gain', { k: 0.5 }], ['v', 'int'], ['x', 'int'], ['c', 'gain', { k: 4 }], ['k', 'gain', { k: 50 }]], ['F>s', 's>m', 'm>v', 'v>x', 'v>c', 'x>k', 'c>s.1', 'k>s.2']);
const w0 = 5, z = 0.2, wd = w0 * Math.sqrt(1 - z * z), ex = t => 0.2 * (1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + z * w0 / wd * Math.sin(wd * t)));
[['rk45', 1e-5], ['stiff', 1e-4], ['rk4', 1e-6], ['heun', 1e-4], ['euler', 1e-2]].forEach(([s, tol]) => { const r = run(msd, { solver: s, h: 0.002 }); check(worst(r, 'x', ex) < tol, 'mass-spring-damper, ' + s + ' (' + r.steps + ' steps)', worst(r, 'x', ex)); });
{ const a = worst(run(msd, { solver: 'rk4', h: 0.04 }), 'x', ex), b = worst(run(msd, { solver: 'rk4', h: 0.02 }), 'x', ex); check(a / b > 12 && a / b < 20, 'RK4 is of order 4: half the step, 1/16 of the error', a / b); }
const osc = M([['F', 'const', { v: 1 }], ['o', 'osc', { K: 0.2, w: 5, z: 0.2 }], ['g', 'tf', { num: [5], den: [1, 2, 25] }], ['q', 'ss', { A: [[0, 1], [-25, -2]], Bm: [0, 5], C: [1, 0], D: 0, x0: [0, 0] }]], ['F>o', 'F>g', 'F>q']);
{ const r = run(osc); check(worst(r, 'o', ex) < 1e-5 && worst(r, 'g', ex) < 1e-5 && worst(r, 'q', ex) < 1e-5, 'second-order system, transfer function and state space give the same', [worst(r, 'o', ex), worst(r, 'g', ex), worst(r, 'q', ex)]); }
// direct part in a transfer function: (s+3)/(s+1) step: 3 − 2e^−t
{ const r = run(M([['u', 'const', { v: 1 }], ['g', 'tf', { num: [1, 3], den: [1, 1] }]], ['u>g'])); check(worst(r, 'g', t => 3 - 2 * Math.exp(-t)) < 1e-5, 'transfer function (s+3)/(s+1)', worst(r, 'g', t => 3 - 2 * Math.exp(-t))); }
// a step not on the grid; the lag starts exactly there
{ const r = run(M([['u', 'step', { t0: Math.PI / 3, a: 0, b: 2 }], ['g', 'lag', { K: 1, T: 0.5, y0: 0 }]], ['u>g'])); const f = t => t < Math.PI / 3 ? 0 : 2 * (1 - Math.exp(-(t - Math.PI / 3) / 0.5)); check(worst(r, 'g', f) < 1e-5, 'a step between two times', worst(r, 'g', f)); }
{ const r = run(M([['s', 'sine', { A: 1, f: 0.5, ph: 0, c: 0 }], ['d', 'der', { tau: 0 }]], ['s>d'])); const f = t => Math.PI * Math.cos(Math.PI * t); const e = Math.max(...r.sig('d').y.map((v, i) => r.t[i] > 0.1 ? Math.abs(v - f(r.t[i])) : 0)); check(e < 0.03, 'the derivative of a sine', e); }
{ const r = run(M([['c', 'clock'], ['d', 'delay', { Td: 1.3, y0: 0 }]], ['c>d'])); check(worst(r, 'd', t => t < 1.3 ? 0 : t - 1.3) < 1e-9, 'time delay', worst(r, 'd', t => t < 1.3 ? 0 : t - 1.3)); }
// switching: the falling body stops at the ground at t = √(2h/g)
{ const r = run(M([['g', 'const', { v: -9.81 }], ['v', 'int'], ['y', 'int', { x0: 20 }], ['n', 'neg'], ['s', 'stop']], ['g>v', 'v>y', 'y>n', 'n>s'])); const te = Math.sqrt(40 / 9.81); check(r.stopped && near(r.end, te, 1e-6), 'stops when the body reaches the ground', [r.end, te]); }
// thermostat: T' = −T + 2·relay, on below 0.9 … off above 1.1 (as a relay of the error)
{ const r = run(M([['r', 'const', { v: 1 }], ['e', 'sum', { s: '+-' }], ['k', 'relay', { on: 0.1, off: -0.1, a: 2, b: 0, s: 'on' }], ['T', 'lag', { K: 1, T: 1, y0: 0 }]], ['r>e', 'T>e.1', 'e>k', 'k>T']));
  const y = r.sig('T').all.filter((v, i) => r.all[i] > 2), on = r.sig('k').all; let n = 0; for (let i = 1; i < on.length; i++) if (on[i] !== on[i - 1]) n++; const per = Math.log(1.1 / 0.9) * 2, want = 1 + Math.floor((10 - Math.log(2 / 0.9)) / (per / 2));
  check(near(Math.max(...y), 1.1, 1e-5) && near(Math.min(...y), 0.9, 1e-5) && Math.abs(n - want) <= 1, 'relay with hysteresis: between 0.9 and 1.1, ' + n + ' switchings', [Math.min(...y), Math.max(...y), n, want]); }
// integrator limits, reset
{ const r = run(M([['s', 'sine', { A: 1, f: 0.1, ph: 0, c: 0 }], ['i', 'int', { lo: -Infinity, hi: 1, x0: 0 }]], ['s>i'])); const wf = 0.2 * Math.PI; const f = t => { const a = (1 - Math.cos(wf * t)) / wf; const t1 = Math.acos(1 - wf) / wf; return t < t1 ? a : t < 5 ? 1 : 1 + (-1 - Math.cos(wf * t)) / wf; }; check(worst(r, 'i', f) < 1e-5, 'an integrator held at its limit leaves it at once', worst(r, 'i', f)); }
{ const r = run(M([['c', 'const', { v: 1 }], ['p', 'pulse', { A: 1, T: 2, w: 0.5, t0: 1 }], ['i', 'int', { r: 'yes' }]], ['c>i', 'p>i.1'])); check(near(r.sig('i').y[r.t.findIndex(t => near(t, 2.9, 1e-6))], 1.9, 1e-6) && near(r.sig('i').y[r.t.findIndex(t => near(t, 4, 1e-6))], 1, 1e-6), 'an integrator reset by a pulse', r.sig('i').y.slice(50, 90)); }
// discrete: y[k+1] = 0.5 y[k] + 1 settles at 2
{ const r = run(M([['c', 'const', { v: 1 }], ['s', 'sum', { s: '++' }], ['z', 'z1', { Ts: 0.5, y0: 0 }], ['g', 'gain', { k: 0.5 }]], ['c>s', 's>z', 'z>g', 'g>s.1'])); const f = t => 2 * (1 - Math.pow(0.5, Math.floor(t / 0.5 + 1e-9))); check(worst(r, 'z', f) < 1e-9, 'unit delay: y[k+1] = y[k]/2 + 1', worst(r, 'z', f)); }
{ const r = run(M([['c', 'clock'], ['z', 'zoh', { Ts: 0.4 }], ['d', 'dint', { Ts: 0.1, y0: 0 }], ['o', 'const', { v: 1 }]], ['c>z', 'o>d'])); check(worst(r, 'z', t => 0.4 * Math.floor(t / 0.4 + 1e-6)) < 1e-9 && worst(r, 'd', t => 0.1 * Math.floor(t / 0.1 + 1e-6)) < 1e-9, 'sample and hold, discrete integrator', [worst(r, 'z', t => 0.4 * Math.floor(t / 0.4 + 1e-6))]); }
// a stiff system: Van der Pol, μ = 1000: only the stiff solver manages it quickly
{ const vdp = M([['x', 'int', { x0: 2 }], ['v', 'int', { x0: 0 }], ['f', 'fu', { n: 2, f: (x, v) => 1000 * (1 - x * x) * v - x }]], ['v>x', 'f>v', 'x>f', 'v>f.1']); const r = run(vdp, { T: 2000, solver: 'stiff', rtol: 1e-5 }); check(near(r.sig('x').y[r.sig('x').y.length - 1], 1.706, 0.02), 'Van der Pol, μ = 1000 with the stiff solver (' + r.steps + ' steps, ' + r.ms + ' ms)', r.sig('x').y.slice(-1)); }
// PID with a limit: settles at the reference without a lasting error
{ const r = run(M([['r', 'const', { v: 1 }], ['e', 'sum', { s: '+-' }], ['c', 'pid', { Kp: 4, Ki: 2, Kd: 0.1, Tf: 0.01, lo: 0, hi: 1.5 }], ['p', 'lag', { K: 1, T: 2, y0: 0 }]], ['r>e', 'p>e.1', 'e>c', 'c>p']), { T: 30 }); check(near(r.sig('p').y.slice(-1)[0], 1, 1e-4) && Math.max(...r.sig('c').y) <= 1.5 && Math.max(...r.sig('p').y) < 1.15, 'PID with a limited output: no lasting error, little overshoot', [r.sig('p').y.slice(-1), Math.max(...r.sig('p').y)]); }
// labels, unconnected inputs, loops
{ const m = M([['c', 'const', { v: 3 }], ['g', 'goto', { tag: 'Q' }], ['f', 'from', { tag: 'Q' }], ['k', 'gain', { k: 2 }], ['h', 'gain', { k: 1 }]], ['c>g', 'f>k']); const r = run(m); check(r.sig('k').y[0] === 6 && r.warn.some(w => /no line/.test(w.msg)), 'labels carry a signal; an input without a line is noted', [r.sig('k').y[0], r.warn]); }
{ let e = null; try { run(M([['a', 'gain', { k: 1 }], ['b', 'gain', { k: 1 }]], ['a>b', 'b>a'])); } catch (x) { e = x; } check(e && /algebraic loop/.test(e.message) && e.blocks.length === 2, 'a loop without memory is explained', e && e.message); }
{ let e = null; try { run(M([['x', 'int', { x0: 1 }], ['q', 'sq']], ['x>q', 'q>x']), { T: 2 }); } catch (x) { e = x; } check(e && /t = 1|0\.99/.test(e.message), 'a signal that grows without bound is explained', e && e.message); }
{ const a = run(M([['n', 'noise', { m: 5, s: 2, Ts: 0.01, seed: 3 }]], []), { T: 200, N: 20000 }).sig('n').y, m = a.reduce((x, y) => x + y) / a.length, s = Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length); check(near(m, 5, 0.06) && near(s, 2, 0.05), 'noise has its mean and standard deviation', [m, s]); }
// dimensions: F [N], 1/m [1/kg], c, k give v in m/s and x in m; a wrong unit is found
{ const N = [1, 1, -2, 0, 0, 0, 0], pd = { F: N, m: [-1, 0, 0, 0, 0, 0, 0], c: [1, 0, -1, 0, 0, 0, 0], k: [1, 0, -2, 0, 0, 0, 0] }; const f = o => SM.dims(msd, (b, k) => ({ k: o[b.id], v: o[b.id] })[k] || null, () => ({}), () => null); const d = f(pd); check(!d.bad.length && SM.dSame(d.of('x'), [0, 1, 0, 0, 0, 0, 0]) && SM.dSame(d.of('v'), [0, 1, -1, 0, 0, 0, 0]), 'the units of the signals follow from the parameters', [d.of('x'), d.bad]); check(f(Object.assign({}, pd, { k: [1, 0, -1, 0, 0, 0, 0] })).bad.length > 0, 'a spring rate with the wrong unit is found'); }
console.log(bad ? '\n' + bad + ' FAILED' : '\nALL PASSED'); process.exit(bad ? 1 : 0);
