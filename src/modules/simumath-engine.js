/* CalcGineer module: SimuMath, the simulation engine (block diagrams worked out over time). No page and no math.js in
   here, so it can be tested with node (test_simumath_engine.js); build.py puts it before simumath.js in the module.

   A model: { blocks: [{ id, t: type, p: { param: text } … }], wires: [{ a: from id, b: to id, i: input number }] }.
   Every block has at most one output; a signal is one number that changes with time, in SI units.
   SM.simulate(model, P, opt): P(block, key) gives a parameter's value (a number, an array, or a function).

   A block type's run(p, b, n) gives what it does while the simulation runs:
     out(t, u, X, k, major, hit)  its output from the inputs u and its states X[k…]
     ff: false                    the output doesn't need the inputs at the same moment (so it can close a loop)
     nx, x0                       number of continuous states and their start; der(t, u, X, k, DX) their derivatives
     upd(t, u, X, k)              after each finished step: remembers things; true when the output changed by it
     zc(t, u, X, k)               numbers that change sign where something switches: the step is made to end there
     brk(T)                       times where the output jumps; ts a sample time (hit is true at its multiples)       */
const SM = (() => {
  const T1 = [0, 0, 1, 0, 0, 0, 0], ZERO = [0, 0, 0, 0, 0, 0, 0];
  const dAdd = (a, b, s) => a.map((x, i) => x + (s == null ? 1 : s) * b[i]);
  const dSame = (a, b) => a.every((x, i) => Math.abs(x - b[i]) < 1e-9);
  const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
  const every = (ts, t0, what) => T => {
    if (!(ts > 0)) throw new Error(what + ' must be above 0.');
    const n = Math.floor((T - t0) / ts + 1e-9);
    if (n > 50000) throw new Error(what + ' is very short for this simulation time (more than 50 000 of them).');
    const a = []; for (let i = 0; i <= n; i++) a.push(t0 + i * ts); return a;
  };
  // the same random numbers every time for the same seed: a hash of the sample's number
  const rnd = (seed, i) => { let h = (Math.imul(seed | 0, 374761393) + Math.imul(i | 0, 668265263) + 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; h = Math.imul(h, 2246822519); h ^= h >>> 13; return ((h >>> 0) + 0.5) / 4294967296; };
  const asList = v => (Array.isArray(v) ? v.flat(Infinity) : [v]).map(Number);
  const asMat = v => Array.isArray(v) ? (Array.isArray(v[0]) ? v : v.map(x => [x])) : [[v]];
  const interp1 = (xs, ys, x, ends) => {
    const n = xs.length;
    if (x <= xs[0] && ends !== 'line') return ys[0];
    if (x >= xs[n - 1] && ends !== 'line') return ys[n - 1];
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (xs[m] <= x) lo = m; else hi = m; }
    return ys[lo] + (ys[hi] - ys[lo]) * (x - xs[lo]) / (xs[hi] - xs[lo]);
  };
  const table = (x, y, what) => {
    const xs = asList(x), ys = asList(y);
    if (xs.length !== ys.length || xs.length < 2) throw new Error(what + ' need two vectors of the same length, at least 2 values.');
    for (let i = 1; i < xs.length; i++) if (!(xs[i] > xs[i - 1])) throw new Error(what + ': the first vector must rise from value to value.');
    return [xs, ys];
  };

  const P = (k, label, def, o) => Object.assign({ k, label, def, kind: 'expr' }, o || {});
  const SEL = (k, label, def, opts, o) => P(k, label, def, Object.assign({ kind: 'sel', opts }, o || {}));
  const TIME = { time: 1 }, HZ = { time: -1 };
  const NIN = (def, max) => P('n', 'Number of inputs', def, { kind: 'int', min: 1, max: max || 8 });
  const nOf = (b, d) => Math.max(1, Math.min(12, Math.round(+(b.p && b.p.n)) || d));
  const SAME = c => c.same(c.O, ...c.I);
  const NONE = c => { c.I.forEach(i => c.none(i)); c.none(c.O); };
  const f1 = (f) => () => ({ out: (t, u) => f(u[0]) });

  /* ---------- the blocks ---------- */
  const B = {
    /* sources */
    const: { name: 'Constant', ins: 0, params: [P('v', 'Value', '1')], help: 'The same value all the time.', dim: c => c.same(c.O, c.P('v')), run: p => ({ out: () => p.v }) },
    step: { name: 'Step', ins: 0, params: [P('t0', 'Step at', '1 s', TIME), P('a', 'Value before', '0'), P('b', 'Value after', '1')], help: 'Jumps from one value to another.', dim: c => c.same(c.O, c.P('a'), c.P('b')),
      run: p => ({ out: t => t >= p.t0 ? p.b : p.a, brk: () => [p.t0] }) },
    ramp: { name: 'Ramp', ins: 0, params: [P('k', 'Slope (per second)', '1'), P('t0', 'Starts at', '0 s', TIME), P('a', 'Start value', '0')], help: 'Rises with a constant slope from the start time.', dim: c => { c.same(c.O, c.P('a')); c.shift(c.P('k'), c.O, T1); },
      run: p => ({ out: t => p.a + (t > p.t0 ? p.k * (t - p.t0) : 0), brk: () => [p.t0] }) },
    sine: { name: 'Sine wave', ins: 0, params: [P('A', 'Amplitude', '1'), P('f', 'Frequency', '1 Hz', HZ), P('ph', 'Phase', '0 deg', { angle: 1 }), P('c', 'Mean value', '0')], help: 'c + A·sin(2π·f·t + φ).', dim: c => c.same(c.O, c.P('A'), c.P('c')),
      run: p => ({ out: t => p.c + p.A * Math.sin(2 * Math.PI * p.f * t + p.ph), hmax: p.f ? 1 / Math.abs(p.f) / 20 : 0 }) },
    pulse: { name: 'Pulse', ins: 0, params: [P('A', 'High value', '1'), P('T', 'Period', '2 s', TIME), P('w', 'Part of the period high', '50 %', { plain: 1 }), P('t0', 'Starts at', '0 s', TIME)], help: 'A square wave: high for a part of every period, else 0.', dim: c => c.same(c.O, c.P('A')),
      run: p => ({ out: t => { if (t < p.t0) return 0; const x = (t - p.t0) / p.T, fr = x - Math.floor(x + 1e-9); return fr < p.w - 1e-9 ? p.A : 0; }, brk: T => every(p.T, p.t0, 'The pulse’s period')(T).flatMap(t => [t, t + p.w * p.T]) }) },
    saw: { name: 'Sawtooth, triangle', ins: 0, params: [SEL('m', 'Shape', 'tri', [['tri', 'Triangle'], ['saw', 'Sawtooth']]), P('A', 'Amplitude', '1'), P('T', 'Period', '2 s', TIME)], help: 'Goes between −A and A in straight lines.', dim: c => c.same(c.O, c.P('A')),
      run: p => ({ out: t => { const x = t / p.T, fr = x - Math.floor(x + 1e-9); return p.m === 'saw' ? p.A * (2 * fr - 1) : p.A * (fr < 0.25 ? 4 * fr : fr < 0.75 ? 2 - 4 * fr : 4 * fr - 4); }, brk: every(p.m === 'saw' ? p.T : p.T / 4, 0, 'The period') }) },
    chirp: { name: 'Sine sweep', ins: 0, params: [P('A', 'Amplitude', '1'), P('f0', 'Frequency at the start', '0.1 Hz', HZ), P('f1', 'Frequency at the end', '5 Hz', HZ), P('Te', 'Sweep time', '10 s', TIME)], help: 'A sine whose frequency rises steadily, to find resonances.', dim: c => c.same(c.O, c.P('A')),
      run: p => ({ out: t => p.A * Math.sin(2 * Math.PI * (p.f0 * t + (p.f1 - p.f0) * t * t / (2 * p.Te))), hmax: 1 / Math.max(Math.abs(p.f0), Math.abs(p.f1), 1e-9) / 20 }) },
    noise: { name: 'Random noise', ins: 0, params: [P('m', 'Mean value', '0'), P('s', 'Standard deviation', '1'), P('Ts', 'New value every', '0.1 s', TIME), P('seed', 'Seed', '1', { plain: 1 })], help: 'Normally distributed random values. The same seed gives the same noise.', dim: c => c.same(c.O, c.P('m'), c.P('s')),
      run: p => ({ out: t => { const i = Math.floor(t / p.Ts + 1e-9); return p.m + p.s * Math.sqrt(-2 * Math.log(rnd(p.seed, 2 * i))) * Math.cos(2 * Math.PI * rnd(p.seed, 2 * i + 1)); }, brk: every(p.Ts, 0, 'The time between the values') }) },
    clock: { name: 'Time', ins: 0, params: [], help: 'The simulation time t.', dim: c => c.is(c.O, T1), run: () => ({ out: t => t }) },
    ft: { name: 'Function of time', ins: 0, params: [P('f', 'f(t) =', '2*sin(3*t)', { kind: 'fn', args: ['t'] })], help: 'A formula in t. It can use variables and functions from the sheet above the block.', dim: c => c.is(c.O, c.F('f')), run: p => ({ out: t => p.f(t) }) },
    data: { name: 'Data from the sheet', ins: 0, params: [P('x', 'Times', '[0, 1, 2]', TIME), P('y', 'Values', '[0, 1, 0]'), SEL('m', 'Between points', 'lin', [['lin', 'Straight lines'], ['hold', 'Hold the last value']])], help: 'Vectors from the sheet, such as columns of imported measurements.', dim: c => c.same(c.O, c.P('y')),
      run: p => { const [xs, ys] = table(p.x, p.y, 'The times and values'); return { out: t => { if (p.m !== 'hold') return interp1(xs, ys, t); let i = xs.length - 1; while (i > 0 && xs[i] > t) i--; return ys[i]; }, brk: () => xs.length <= 5000 ? xs : [] }; } },

    /* math */
    sum: { name: 'Add', ins: b => signs(b).length, params: [P('s', 'Signs', '++', { kind: 'text', hint: 'One + or − per input: +− subtracts the second' })], help: 'Adds the inputs, each with its sign.', dim: SAME, run: (p, b) => { const s = signs(b).map(c => c === '-' ? -1 : 1); return { out: (t, u) => { let y = 0; for (let i = 0; i < s.length; i++) y += s[i] * u[i]; return y; } }; } },
    sub: { alias: 'sum', name: 'Subtract', preset: { s: '+-' }, help: 'The first input minus the second.' },
    mul: { name: 'Multiply', ins: b => ops(b).length, params: [P('s', 'Operations', '**', { kind: 'text', hint: 'One * or / per input: */ divides by the second' })], help: 'Multiplies the inputs, or divides by those marked /.', dim: (c, b) => c.prod(ops(b).map(o => o === '/' ? -1 : 1)),
      run: (p, b) => { const s = ops(b); return { out: (t, u) => { let y = 1; for (let i = 0; i < s.length; i++) y = s[i] === '/' ? y / u[i] : y * u[i]; return y; } }; } },
    div: { alias: 'mul', name: 'Divide', preset: { s: '*/' }, help: 'The first input divided by the second.' },
    gain: { name: 'Gain', ins: 1, params: [P('k', 'Gain', '2')], help: 'The input times a constant.', dim: c => c.gain(c.I[0], c.O, c.P('k')), run: p => ({ out: (t, u) => p.k * u[0] }) },
    bias: { name: 'Add a constant', ins: 1, params: [P('c', 'Constant', '1')], help: 'The input plus a constant.', dim: c => c.same(c.O, c.I[0], c.P('c')), run: p => ({ out: (t, u) => u[0] + p.c }) },
    neg: { name: 'Change sign', ins: 1, params: [], help: '−u', dim: SAME, run: f1(x => -x) },
    abs: { name: 'Absolute value', ins: 1, params: [], help: '|u|', dim: SAME, run: () => ({ out: (t, u) => Math.abs(u[0]), zc: (t, u) => [u[0]] }) },
    sign: { name: 'Sign', ins: 1, params: [], help: '1 for a positive input, −1 for a negative one, 0 at 0.', dim: c => c.none(c.O), run: () => ({ out: (t, u) => Math.sign(u[0]), zc: (t, u) => [u[0]] }) },
    minmax: { name: 'Min, max', ins: b => nOf(b, 2), params: [SEL('m', 'Gives', 'max', [['max', 'The largest'], ['min', 'The smallest']]), NIN('2')], help: 'The largest or the smallest of the inputs.', dim: SAME, run: p => ({ out: (t, u) => p.m === 'min' ? Math.min(...u) : Math.max(...u) }) },
    sq: { name: 'Square', ins: 1, params: [], help: 'u²', dim: c => c.pow(2), run: f1(x => x * x) },
    sqrt: { name: 'Square root', ins: 1, params: [], help: '√u; a negative input gives −√|u|, so a flow can change direction.', dim: c => c.pow(0.5), run: f1(x => Math.sign(x) * Math.sqrt(Math.abs(x))) },
    pow: { name: 'Power', ins: 1, params: [P('n', 'Exponent', '3', { plain: 1 })], help: 'The input to a constant power.', dim: (c, b, v) => c.pow(v.n), run: p => ({ out: (t, u) => Math.pow(u[0], p.n) }) },
    fun: { name: 'Math function', ins: 1, params: [SEL('m', 'Function', 'exp', ['exp', 'ln', 'log10', 'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'sinh', 'cosh', 'tanh', 'round', 'floor', 'ceil'])], help: 'A function of the input (angles in radians).', dim: NONE,
      run: p => { const f = p.m === 'ln' ? Math.log : Math[p.m]; return { out: (t, u) => f(u[0]) }; } },
    atan2: { name: 'Angle atan2', ins: 2, inl: ['y', 'x'], params: [], help: 'The angle of the point (x, y), −π to π.', dim: c => { c.same(...c.I); c.none(c.O); }, run: () => ({ out: (t, u) => Math.atan2(u[0], u[1]) }) },
    fu: { name: 'Formula', ins: b => nOf(b, 1), params: [P('f', 'Output =', '1 - u^2', { kind: 'fn', args: b => nOf(b, 1) === 1 ? ['u'] : Array.from({ length: nOf(b, 1) }, (_, i) => 'u' + (i + 1)) }), NIN('1')], help: 'Your own formula of the input u (or u1, u2 …). It can use variables and functions from the sheet above the block.',
      dim: c => c.is(c.O, c.F('f')), run: p => ({ out: (t, u) => p.f(...u) }) },

    /* continuous */
    int: { name: 'Integrate', ins: b => b.p && b.p.r === 'yes' ? 2 : 1, inl: ['', 'R'], params: [P('x0', 'Start value', '0'), P('lo', 'Lowest value', '-inf'), P('hi', 'Highest value', 'inf'), SEL('r', 'Reset input', 'no', [['no', 'No'], ['yes', 'Yes: back to the start value when R rises above 0']])], help: 'The integral of the input over time, from a start value. It can be kept between two limits.',
      dim: c => { c.shift(c.O, c.I[0], T1.map(x => -x)); c.same(c.O, c.P('x0'), c.P('lo'), c.P('hi')); },
      run: p => { let was = 1; const lim = p.lo > -Infinity || p.hi < Infinity; return { nx: 1, x0: [clamp(p.x0, p.lo, p.hi)], ff: false, out: (t, u, X, k) => lim ? clamp(X[k], p.lo, p.hi) : X[k],
        der: (t, u, X, k, D) => { D[k] = lim && ((X[k] >= p.hi && u[0] > 0) || (X[k] <= p.lo && u[0] < 0)) ? 0 : u[0]; },
        upd: (t, u, X, k) => { let ch = false; if (lim) { const v = clamp(X[k], p.lo, p.hi); if (v !== X[k]) { X[k] = v; ch = true; } } if (u.length > 1) { if (u[1] > 0 && was <= 0) { X[k] = p.x0; ch = true; } was = u[1]; } return ch; },
        zc: (t, u, X, k) => { const z = []; if (p.hi < Infinity) z.push(X[k] - p.hi); if (p.lo > -Infinity) z.push(X[k] - p.lo); if (u.length > 1) z.push(u[1]); return z; } }; } },
    der: { name: 'Derive', ins: 1, params: [P('tau', 'Smoothing time', '0', Object.assign({ hint: '0: chosen from the simulation time (T / 5000)' }, TIME))], help: 'The derivative of the input over time, very slightly smoothed: s / (τ·s + 1). Integrate where you can; a derivative makes noise larger.', dim: c => c.shift(c.I[0], c.O, T1.map(x => -x)),
      run: (p, b, o) => { const N = 1 / (p.tau > 0 ? p.tau : o.T / 5000); return { nx: 1, x0: [0], ini: (u, X, k) => { X[k] = u[0]; }, out: (t, u, X, k) => N * (u[0] - X[k]), der: (t, u, X, k, D) => { D[k] = N * (u[0] - X[k]); }, stiff: N }; } },
    lag: { name: 'First-order lag', ins: 1, params: [P('K', 'Gain', '1'), P('T', 'Time constant', '1 s', TIME), P('y0', 'Start value', '0')], help: 'K / (T·s + 1): follows the input with a delay, like a sensor or a heated body.', dim: c => { c.gain(c.I[0], c.O, c.P('K')); c.same(c.O, c.P('y0')); },
      run: p => { if (!(p.T > 0)) throw new Error('The time constant must be above 0.'); return { nx: 1, x0: [p.y0], ff: false, out: (t, u, X, k) => X[k], der: (t, u, X, k, D) => { D[k] = (p.K * u[0] - X[k]) / p.T; } }; } },
    osc: { name: 'Second-order system', ins: 1, params: [P('K', 'Gain', '1'), P('w', 'Natural frequency ω₀', '5 rad/s', HZ), P('z', 'Damping ratio ζ', '0.2', { plain: 1 })], help: 'K·ω₀² / (s² + 2ζω₀·s + ω₀²)', dim: c => c.gain(c.I[0], c.O, c.P('K')),
      run: p => ({ nx: 2, x0: [0, 0], ff: false, out: (t, u, X, k) => X[k], der: (t, u, X, k, D) => { D[k] = X[k + 1]; D[k + 1] = p.w * p.w * (p.K * u[0] - X[k]) - 2 * p.z * p.w * X[k + 1]; } }) },
    tf: { name: 'Transfer function', ins: 1, params: [P('num', 'Numerator', '[1]'), P('den', 'Denominator', '[1, 2, 5]')], help: 'The coefficients of the powers of s, the highest first: [1, 2, 5] is s² + 2s + 5. Starts from rest.', dim: (c, b, v) => c.tf(v),
      run: p => {
        let nu = asList(p.num), de = asList(p.den);
        while (de.length > 1 && de[0] === 0) de.shift(); while (nu.length > 1 && nu[0] === 0) nu.shift();
        if (!de[0]) throw new Error('The denominator can’t be 0.');
        if (nu.length > de.length) throw new Error('The numerator has a higher power of s than the denominator: such a system can’t be simulated.');
        const n = de.length - 1, a = de.map(x => x / de[0]), c = Array(n + 1 - nu.length).fill(0).concat(nu).map(x => x / de[0]), D0 = c[0];
        const C = a.slice(1).map((x, i) => c[i + 1] - x * D0);       // y = Σ C_i x_i + D0 u, x_1 the highest derivative
        return { nx: n, x0: Array(n).fill(0), ff: D0 !== 0, out: (t, u, X, k) => { let y = D0 ? D0 * u[0] : 0; for (let i = 0; i < n; i++) y += C[i] * X[k + i]; return y; },
          der: (t, u, X, k, D) => { let s = u[0]; for (let i = 0; i < n; i++) { s -= a[i + 1] * X[k + i]; if (i) D[k + i] = X[k + i - 1]; } if (n) D[k] = s; } };
      } },
    ss: { name: 'State space', ins: 1, params: [P('A', 'A', '[0, 1; -5, -2]'), P('Bm', 'B', '[0; 1]'), P('C', 'C', '[1, 0]'), P('D', 'D', '0'), P('x0', 'Start state', '[0; 0]')], help: 'ẋ = A·x + B·u, y = C·x + D·u with one input and one output, in plain SI numbers.', dim: () => 0,
      run: p => { const A = asMat(p.A), Bv = asList(p.Bm), C = asList(p.C), D0 = asList(p.D)[0], n = A.length, x0 = asList(p.x0);
        if (A.some(r => r.length !== n) || Bv.length !== n || C.length !== n || x0.length !== n) throw new Error('A must be n×n, and B, C and the start state must have n values.');
        return { nx: n, x0, ff: D0 !== 0, out: (t, u, X, k) => { let y = D0 ? D0 * u[0] : 0; for (let i = 0; i < n; i++) y += C[i] * X[k + i]; return y; }, der: (t, u, X, k, D) => { for (let i = 0; i < n; i++) { let s = Bv[i] * u[0]; for (let j = 0; j < n; j++) s += A[i][j] * X[k + j]; D[k + i] = s; } } }; } },
    pid: { name: 'PID controller', ins: 1, params: [P('Kp', 'Proportional K_p', '2'), P('Ki', 'Integral K_i', '1'), P('Kd', 'Derivative K_d', '0'), P('Tf', 'Derivative filter', '0.01 s', TIME), P('lo', 'Lowest output', '-inf'), P('hi', 'Highest output', 'inf')], help: 'K_p·e + K_i·∫e dt + K_d·de/dt. With output limits the integral waits while the output is at a limit (anti-windup).',
      dim: c => { c.gain(c.I[0], c.O, c.P('Kp')); c.same(c.O, c.P('lo'), c.P('hi')); },
      run: p => { const N = p.Tf > 0 ? 1 / p.Tf : 1000, raw = (u, X, k) => p.Kp * u[0] + X[k] + (p.Kd ? p.Kd * N * (u[0] - X[k + 1]) : 0);
        return { nx: 2, x0: [0, 0], ini: (u, X, k) => { X[k + 1] = u[0]; }, out: (t, u, X, k) => clamp(raw(u, X, k), p.lo, p.hi),
          der: (t, u, X, k, D) => { const y = raw(u, X, k), di = p.Ki * u[0]; D[k] = (y > p.hi && di > 0) || (y < p.lo && di < 0) ? 0 : di; D[k + 1] = p.Kd ? N * (u[0] - X[k + 1]) : 0; }, zc: (t, u, X, k) => { const y = raw(u, X, k), z = []; if (p.hi < Infinity) z.push(y - p.hi); if (p.lo > -Infinity) z.push(y - p.lo); return z; } }; } },
    delay: { name: 'Time delay', ins: 1, params: [P('Td', 'Delay', '1 s', TIME), P('y0', 'Output before that', '0')], help: 'The input a fixed time ago, like flow through a long pipe.', dim: c => c.same(c.O, c.I[0], c.P('y0')),
      run: p => { if (!(p.Td > 0)) throw new Error('The delay must be above 0.'); const H = [], V = []; let a = 0; return { ff: false, hmax: p.Td,
        out: t => { const x = t - p.Td; if (x < 0 || !H.length) return p.y0; let i = Math.min(a, H.length - 1); while (i > 0 && H[i] > x) i--; while (i < H.length - 1 && H[i + 1] <= x) i++; a = i; if (i >= H.length - 1) return V[H.length - 1]; return V[i] + (V[i + 1] - V[i]) * (x - H[i]) / (H[i + 1] - H[i]); },
        upd: (t, u) => { const n = H.length; if (n && t <= H[n - 1]) V[n - 1] = u[0]; else { H.push(t); V.push(u[0]); } return false; }, late: p.Td }; } },

    /* nonlinear */
    sat: { name: 'Limit', ins: 1, params: [P('lo', 'Lowest', '-1'), P('hi', 'Highest', '1')], help: 'Keeps the signal between two values, like a valve that is fully open or closed.', dim: c => c.same(c.O, c.I[0], c.P('lo'), c.P('hi')), run: p => ({ out: (t, u) => clamp(u[0], p.lo, p.hi), zc: (t, u) => [u[0] - p.lo, u[0] - p.hi].map(x => isFinite(x) ? x : 1) }) },
    dead: { name: 'Dead zone', ins: 1, params: [P('lo', 'From', '-0.5'), P('hi', 'To', '0.5')], help: 'No output between the two values; outside them, the distance to the nearest one.', dim: c => c.same(c.O, c.I[0], c.P('lo'), c.P('hi')), run: p => ({ out: (t, u) => u[0] > p.hi ? u[0] - p.hi : u[0] < p.lo ? u[0] - p.lo : 0, zc: (t, u) => [u[0] - p.lo, u[0] - p.hi] }) },
    relay: { name: 'Relay', ins: 1, params: [P('on', 'Switches on at', '0.5'), P('off', 'Switches off at', '-0.5'), P('a', 'Output on', '1'), P('b', 'Output off', '0'), SEL('s', 'Starts', 'off', [['off', 'Off'], ['on', 'On']])], help: 'On and off with hysteresis, like a thermostat.', dim: c => { c.same(c.I[0], c.P('on'), c.P('off')); c.same(c.O, c.P('a'), c.P('b')); },
      run: p => { let on = p.s === 'on'; if (p.off > p.on) throw new Error('A relay must switch off at a lower value than it switches on at.'); return { ff: false, out: () => on ? p.a : p.b, upd: (t, u) => { const w = on; if (u[0] >= p.on) on = true; else if (u[0] <= p.off) on = false; return w !== on; }, zc: (t, u) => [on ? u[0] - p.off : u[0] - p.on] }; } },
    rate: { name: 'Rate limit', ins: 1, params: [P('up', 'Fastest rise (per second)', '1'), P('dn', 'Fastest fall (per second)', '1')], help: 'The output follows the input, but never faster than this.', dim: c => { c.same(c.O, c.I[0]); c.shift(c.P('up'), c.O, T1); c.shift(c.P('dn'), c.O, T1); },
      run: p => { let y0 = null, t0 = 0; const f = (t, u) => y0 === null ? u[0] : clamp(u[0], y0 - Math.abs(p.dn) * (t - t0), y0 + p.up * (t - t0)); return { out: f, upd: (t, u) => { y0 = f(t, u); t0 = t; return false; } }; } },
    back: { name: 'Backlash', ins: 1, params: [P('w', 'Play', '0.2')], help: 'The output moves only once the input has taken up the play, as between gear teeth.', dim: c => c.same(c.O, c.I[0], c.P('w')), run: p => { let y0 = 0; const f = (t, u) => clamp(y0, u[0] - p.w / 2, u[0] + p.w / 2); return { out: f, upd: (t, u) => { y0 = f(t, u); return false; } }; } },
    quant: { name: 'Quantize', ins: 1, params: [P('q', 'Step size', '0.1')], help: 'Rounds to the nearest whole number of steps, like an A/D converter.', dim: c => c.same(c.O, c.I[0], c.P('q')), run: p => ({ out: (t, u) => p.q > 0 ? p.q * Math.round(u[0] / p.q) : u[0] }) },
    lut: { name: 'Lookup table', ins: 1, params: [P('x', 'Inputs', '[0, 1, 2]'), P('y', 'Outputs', '[0, 1, 4]'), SEL('e', 'Outside the table', 'hold', [['hold', 'Hold the end value'], ['line', 'Continue the end line']])], help: 'Straight lines between points, for a measured characteristic.', dim: c => { c.same(c.I[0], c.P('x')); c.same(c.O, c.P('y')); }, run: p => { const [xs, ys] = table(p.x, p.y, 'The inputs and outputs'); return { out: (t, u) => interp1(xs, ys, u[0], p.e) }; } },

    /* logic */
    cmp: { name: 'Compare', ins: 2, params: [SEL('m', 'Gives 1 when', '>', [['>', 'first > second'], ['>=', 'first ≥ second'], ['<', 'first < second'], ['<=', 'first ≤ second']])], help: '1 when the comparison is true, else 0.', dim: c => { c.same(...c.I); c.none(c.O); }, run: p => { const f = { '>': (a, b) => a > b, '>=': (a, b) => a >= b, '<': (a, b) => a < b, '<=': (a, b) => a <= b }[p.m]; return { out: (t, u) => +f(u[0], u[1]), zc: (t, u) => [u[0] - u[1]] }; } },
    cmpc: { name: 'Compare with a value', ins: 1, params: [SEL('m', 'Gives 1 when the input is', '>', [['>', 'above'], ['<', 'below']]), P('c', 'Value', '0')], help: '1 when the comparison is true, else 0.', dim: c => { c.same(c.I[0], c.P('c')); c.none(c.O); }, run: p => ({ out: (t, u) => +(p.m === '<' ? u[0] < p.c : u[0] > p.c), zc: (t, u) => [u[0] - p.c] }) },
    logic: { name: 'And, or', ins: b => nOf(b, 2), params: [SEL('m', 'Gives 1 when', 'and', [['and', 'all inputs are on (and)'], ['or', 'any input is on (or)'], ['xor', 'an odd number are on (xor)']]), NIN('2')], help: 'An input counts as on when it is above 0.5.', dim: NONE, run: p => ({ out: (t, u) => { const n = u.filter(x => x > 0.5).length; return +(p.m === 'and' ? n === u.length : p.m === 'or' ? n > 0 : n % 2 === 1); } }) },
    not: { name: 'Not', ins: 1, params: [], help: '1 when the input is off (0.5 or less), else 0.', dim: NONE, run: f1(x => x > 0.5 ? 0 : 1) },
    switch: { name: 'Switch', ins: 3, inl: ['1', '?', '2'], params: [P('th', 'Passes the first when ? is at least', '0.5')], help: 'Passes the first input or the last one, chosen by the one in the middle.', dim: c => { c.same(c.O, c.I[0], c.I[2]); c.same(c.I[1], c.P('th')); }, run: p => ({ out: (t, u) => u[1] >= p.th ? u[0] : u[2], zc: (t, u) => [u[1] - p.th] }) },
    stop: { name: 'Stop the simulation', ins: 1, out: false, params: [], help: 'Ends the simulation when the input rises above 0, for example when something hits the ground.', dim: () => 0, run: () => ({ out: (t, u) => u[0], zc: (t, u) => [u[0]], stop: u => u[0] > 0 }) },

    /* discrete */
    zoh: { name: 'Sample and hold', ins: 1, params: [P('Ts', 'Sample time', '0.1 s', TIME)], help: 'Reads the input at every sample and holds the value until the next one.', dim: SAME, run: p => { let y = 0; return { ts: p.Ts, brk: every(p.Ts, 0, 'The sample time'), out: (t, u, X, k, mj, hit) => { if (mj && hit) y = u[0]; return y; } }; } },
    z1: { name: 'Unit delay', ins: 1, params: [P('Ts', 'Sample time', '0.1 s', TIME), P('y0', 'Start value', '0')], help: 'The input one sample ago (1/z).', dim: c => c.same(c.O, c.I[0], c.P('y0')), run: p => { let y = p.y0, nx = p.y0; return { ts: p.Ts, ff: false, brk: every(p.Ts, 0, 'The sample time'), out: (t, u, X, k, mj, hit) => { if (mj && hit) y = nx; return y; }, upd: (t, u, X, k, hit) => { if (hit) nx = u[0]; return false; } }; } },
    dint: { name: 'Discrete integrator', ins: 1, params: [P('Ts', 'Sample time', '0.1 s', TIME), P('y0', 'Start value', '0')], help: 'Adds the input times the sample time at every sample.', dim: c => { c.shift(c.O, c.I[0], T1.map(x => -x)); c.same(c.O, c.P('y0')); }, run: p => { let y = p.y0, nx = p.y0; return { ts: p.Ts, ff: false, brk: every(p.Ts, 0, 'The sample time'), out: (t, u, X, k, mj, hit) => { if (mj && hit) y = nx; return y; }, upd: (t, u, X, k, hit) => { if (hit) nx = y + p.Ts * u[0]; return false; } }; } },

    /* signals and results */
    scope: { name: 'Scope', ins: b => nOf(b, 1), out: false, params: [NIN('1'), P('un', 'Shown in', '', { kind: 'text', hint: 'A unit, like mm; empty: chosen by itself' })], help: 'Shows signals against time while you build and check the model. Plots for the document are made in CalcGineer from the results.', dim: () => 0, run: () => ({ out: () => 0 }) },
    xy: { name: 'XY scope', ins: 2, inl: ['x', 'y'], out: false, params: [], help: 'Shows the second signal against the first, such as speed against position.', dim: () => 0, run: () => ({ out: () => 0 }) },
    disp: { name: 'Display', ins: 1, out: false, params: [], help: 'Shows the value at the end of the simulation.', dim: () => 0, run: () => ({ out: (t, u) => u[0] }) },
    out: { name: 'To the sheet', ins: 1, out: false, params: [P('v', 'Name on the sheet', 'x', { kind: 'name' }), SEL('w', 'Gives', 'all', [['all', 'The whole signal'], ['end', 'The value at the end'], ['max', 'The largest value'], ['min', 'The smallest value']]), P('un', 'Unit', '', { kind: 'text', hint: 'For plain numbers: the unit they get on the sheet' })], help: 'Gives the signal to the sheet under this name.', dim: () => 0, run: () => ({ out: (t, u) => u[0] }) },
    goto: { name: 'Send to label', ins: 1, out: false, params: [P('tag', 'Label', 'A', { kind: 'text' })], help: 'Sends the signal to every From label block with the same label, without a line.', route: 1 },
    from: { name: 'From label', ins: 0, params: [P('tag', 'Label', 'A', { kind: 'text' })], help: 'The signal of the Send to label block with this label.', route: 1 },
    note: { name: 'Text', ins: 0, out: false, params: [P('tx', 'Text', 'Note', { kind: 'text' })], help: 'A note in the diagram.', route: 1 }
  };
  Object.keys(B).forEach(t => { const d = B[t]; d.t = t; if (d.alias) { const o = B[d.alias]; B[t] = Object.assign({}, o, d, { t: d.alias, own: t }); } });
  function signs(b) { const s = String(b.p && b.p.s != null ? b.p.s : '++').replace(/[−–]/g, '-').replace(/[^+-]/g, ''); return (s || '++').slice(0, 10).split(''); }
  function ops(b) { const s = String(b.p && b.p.s != null ? b.p.s : '**').replace(/[·×]/g, '*').replace(/÷/g, '/').replace(/[^*/]/g, ''); return (s || '**').slice(0, 10).split(''); }
  const defOf = b => B[b.t] || null;
  const insOf = b => { const d = defOf(b); return !d ? 0 : typeof d.ins === 'function' ? d.ins(b) : d.ins; };
  const hasOut = b => { const d = defOf(b); return !!d && d.out !== false; };
  const label = b => (b.n || '').trim() || (defOf(b) || { name: b.t }).name;
  const fnArgs = (b, q) => typeof q.args === 'function' ? q.args(b) : q.args;

  // the library: sections, and groups in them
  const LIB = [
    ['Sources', [['Basic', ['const', 'step', 'ramp', 'clock']], ['Periodic', ['sine', 'pulse', 'saw', 'chirp']], ['From the sheet', ['ft', 'data']], ['Random', ['noise']]]],
    ['Math', [['Arithmetic', ['sum', 'sub', 'mul', 'div', 'gain', 'bias', 'neg']], ['Functions', ['fu', 'fun', 'sq', 'sqrt', 'pow', 'atan2']], ['Size and choice', ['abs', 'sign', 'minmax']]]],
    ['Continuous', [['Calculus', ['int', 'der']], ['Dynamic systems', ['lag', 'osc', 'tf', 'ss', 'delay']], ['Control', ['pid']]]],
    ['Nonlinear', [['Limits', ['sat', 'rate', 'dead']], ['Switching and play', ['relay', 'back', 'quant']], ['Tables', ['lut']]]],
    ['Logic', [['Compare', ['cmp', 'cmpc']], ['Combine', ['logic', 'not', 'switch']], ['Simulation', ['stop']]]],
    ['Discrete time', [['Sampling', ['zoh', 'z1', 'dint']]]],
    ['Results and signals', [['Look at', ['scope', 'xy', 'disp']], ['To the document', ['out']], ['Diagram', ['goto', 'from', 'note']]]]
  ];

  /* ---------- the diagram as a list of calculations ---------- */
  function link(model) {
    const byId = new Map(model.blocks.map(b => [b.id, b]));
    const inW = new Map(); (model.wires || []).forEach(w => { if (byId.has(w.a) && byId.has(w.b)) inW.set(w.b + '#' + w.i, w.a); });
    const tags = new Map(), warn = [];
    model.blocks.forEach(b => { if (b.t === 'goto') tags.set(String(b.p && b.p.tag || 'A').trim(), b); });
    const src = (id, i, seen) => {
      const a = inW.get(id + '#' + i); if (a == null) return null;
      const b = byId.get(a); if (b.t !== 'from') return a;
      const g = tags.get(String(b.p && b.p.tag || 'A').trim());
      if (!g) { warn.push({ id: a, msg: label(b) + ': no Send to label block has the label ' + (b.p && b.p.tag || 'A') + '.' }); return null; }
      seen = seen || new Set(); if (seen.has(g.id)) return null; seen.add(g.id);
      return src(g.id, 0, seen);
    };
    const nodes = model.blocks.filter(b => defOf(b) && !defOf(b).route).map(b => ({ b, d: defOf(b), src: Array.from({ length: insOf(b) }, (_, i) => src(b.id, i)) }));
    const at = new Map(nodes.map((n, i) => [n.b.id, i]));
    nodes.forEach(n => { n.in = n.src.map(s => s == null || !at.has(s) ? -1 : at.get(s)); n.in.forEach((x, i) => { if (x < 0) warn.push({ id: n.b.id, msg: label(n.b) + ': input ' + (i + 1) + ' has no line, so it counts as 0.' }); }); });
    return { nodes, at, warn };
  }

  // The kind of quantity of every signal, worked out from the units of the parameters through the diagram, both ways.
  // pd(block, key): a parameter's dimensions, or null when it fits anything (0, no limit)
  function dims(model, pd, pv, fdims) {
    const { nodes, at } = link(model), D = nodes.map(() => null), bad = new Map();
    let changed = true;
    const acc = i => i < 0 ? { g: () => null, s: () => 0 } : { g: () => D[i], s: v => { if (!D[i]) { D[i] = v; changed = true; } } };
    const clash = (n, a, b) => { if (!bad.has(n.b.id)) bad.set(n.b.id, { id: n.b.id, a, b }); };
    const run = (n, i) => {
      const put = (x, v) => { const g = x.g(); if (!g) x.s(v); else if (!dSame(g, v)) clash(n, g, v); };
      const I = n.in.map(acc), O = acc(i);
      const c = { I, O, P: k => { const v = pd(n.b, k); return { g: () => v, s: () => 0 }; }, F: k => fdims(n, k, I.map(x => x.g())),
        same(...l) { const f = l.map(x => x.g()).find(Boolean); if (f) l.forEach(x => put(x, f)); }, is(x, v) { if (v) put(x, v); }, none(x) { put(x, ZERO); },
        shift(a, b, dl) { const x = a.g(), y = b.g(); if (x) put(b, dAdd(x, dl)); else if (y) a.s(dAdd(y, dl, -1)); },
        gain(a, b, k) { const x = a.g(), y = b.g(), g = k.g(); if (!g) return; if (x) put(b, dAdd(x, g)); else if (y) a.s(dAdd(y, g, -1)); },
        pow(e) { const x = I[0].g(), y = O.g(); if (x) put(O, x.map(v => v * e)); else if (y && e) I[0].s(y.map(v => v / e)); },
        prod(s) { const known = I.map(x => x.g()), miss = known.map((x, j) => x ? -1 : j).filter(j => j >= 0); let t = ZERO; known.forEach((x, j) => { if (x) t = dAdd(t, x, s[j]); }); if (!miss.length) put(O, t); else if (miss.length === 1 && O.g() && n.in[miss[0]] >= 0) I[miss[0]].s(dAdd(O.g(), t, -1).map(v => v * s[miss[0]])); },
        tf(v) { const a = pd(n.b, 'num'), b = pd(n.b, 'den'), z = a && b ? dAdd(a, b, -1) : null, k = asList(v.den).length - asList(v.num).length; const g = !z || dSame(z, ZERO) ? ZERO : dAdd(z, T1, k); c.gain(I[0], O, { g: () => g }); } };
      if (n.d.dim) n.d.dim(c, n.b, pv(n));
    };
    for (let k = 0; k < 3 * nodes.length + 5 && changed; k++) { changed = false; nodes.forEach(run); }
    const sig = id => at.has(id) ? D[at.get(id)] : null;
    return { of: sig, input: (id, i) => { const n = nodes[at.get(id)]; return n && n.in[i] >= 0 ? D[n.in[i]] : null; }, bad: [...bad.values()] };
  }

  // the order to work the blocks out in; a loop where every block needs its input at once can't be worked out
  function order(R, nodes) {
    const st = new Uint8Array(nodes.length), out = [], path = [];
    const go = i => {
      if (st[i] === 2) return;
      if (st[i] === 1) {
        const loop = path.slice(path.indexOf(i)).map(j => label(nodes[j].b));
        const e = new Error('The loop ' + loop.concat(loop[0]).join(' → ') + ' has no block that remembers (an algebraic loop). Put an Integrate, First-order lag or Unit delay block in it.');
        e.blocks = path.slice(path.indexOf(i)).map(j => nodes[j].b.id); throw e;
      }
      st[i] = 1; path.push(i);
      if (R[i].ff !== false) nodes[i].in.forEach(j => { if (j >= 0) go(j); });
      path.pop(); st[i] = 2; out.push(i);
    };
    nodes.forEach((n, i) => { if (R[i].ff === false) go(i); });
    nodes.forEach((n, i) => go(i));
    return out;
  }

  /* ---------- the solvers ---------- */
  const DP = { c: [0, 1 / 5, 3 / 10, 4 / 5, 8 / 9, 1, 1], a: [[], [1 / 5], [3 / 40, 9 / 40], [44 / 45, -56 / 15, 32 / 9], [19372 / 6561, -25360 / 2187, 64448 / 6561, -212 / 729], [9017 / 3168, -355 / 33, 46732 / 5247, 49 / 176, -5103 / 18656], [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84]],
    e: [71 / 57600, 0, -71 / 16695, 71 / 1920, -17253 / 339200, 22 / 525, -1 / 40] };
  const FIX = { euler: { c: [0], a: [[]], b: [1] }, heun: { c: [0, 1], a: [[], [1]], b: [0.5, 0.5] }, rk4: { c: [0, 0.5, 0.5, 1], a: [[], [0.5], [0, 0.5], [0, 0, 1]], b: [1 / 6, 1 / 3, 1 / 3, 1 / 6] } };
  const SOLVERS = [['rk45', 'RK45 (variable step)'], ['stiff', 'Rosenbrock 2/3 (stiff)'], ['rk4', 'RK4 (fixed step)'], ['heun', 'Heun (fixed step)'], ['euler', 'Euler (fixed step)']];

  function lu(A) {
    const n = A.length, p = Array.from({ length: n }, (_, i) => i);
    for (let k = 0; k < n; k++) {
      let m = k; for (let i = k + 1; i < n; i++) if (Math.abs(A[i][k]) > Math.abs(A[m][k])) m = i;
      if (m !== k) { [A[m], A[k]] = [A[k], A[m]]; [p[m], p[k]] = [p[k], p[m]]; }
      if (!A[k][k]) A[k][k] = 1e-300;
      for (let i = k + 1; i < n; i++) { const f = A[i][k] /= A[k][k]; if (f) for (let j = k + 1; j < n; j++) A[i][j] -= f * A[k][j]; }
    }
    return b => { const x = p.map(i => b[i]); for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) x[i] -= A[i][j] * x[j]; for (let i = n - 1; i >= 0; i--) { for (let j = i + 1; j < n; j++) x[i] -= A[i][j] * x[j]; x[i] /= A[i][i]; } return x; };
  }

  function simulate(model, val, opt) {
    const T = opt.T, tic = Date.now(), budget = opt.budget || 8000;
    if (!(T > 0) || !isFinite(T)) throw new Error('The simulation time must be above 0.');
    const { nodes, at, warn } = link(model), nb = nodes.length;
    if (!nb) throw new Error('The model has no blocks yet.');
    const R = nodes.map(n => {
      const p = {}; n.d.params.forEach(q => { p[q.k] = val(n.b, q.k); });
      try { return n.d.run(p, n.b, { T }); } catch (e) { e.message = label(n.b) + ': ' + e.message; e.blocks = [n.b.id]; throw e; }
    });
    const ord = order(R, nodes);
    // the states
    const off = []; let nx = 0; R.forEach((r, i) => { off[i] = nx; nx += r.nx || 0; });
    let X = new Float64Array(nx); R.forEach((r, i) => { for (let j = 0; j < (r.nx || 0); j++) X[off[i] + j] = r.x0[j]; });
    const Y = new Float64Array(nb), U = nodes.map(n => new Array(n.in.length).fill(0));
    const hitAt = (r, t) => { if (!r.ts) return false; const q = t / r.ts; return Math.abs(q - Math.round(q)) < 1e-6; };
    const fill = i => { const u = U[i], a = nodes[i].in; for (let j = 0; j < a.length; j++) u[j] = a[j] < 0 ? 0 : Y[a[j]]; return u; };
    let evals = 0;
    const outs = (t, x, major) => { evals++; for (let q = 0; q < nb; q++) { const i = ord[q], r = R[i]; Y[i] = r.out(t, r.ff === false ? U[i] : fill(i), x, off[i], major, major && hitAt(r, t)); } for (let i = 0; i < nb; i++) fill(i); };
    const withDer = R.map((r, i) => r.der ? i : -1).filter(i => i >= 0);
    const F = (t, x, D) => { outs(t, x, false); for (const i of withDer) R[i].der(t, U[i], x, off[i], D); return D; };
    const upd = t => { let ch = false; for (let i = 0; i < nb; i++) if (R[i].upd && R[i].upd(t, U[i], X, off[i], hitAt(R[i], t))) ch = true; return ch; };
    const zcs = R.map((r, i) => r.zc ? i : -1).filter(i => i >= 0);
    const zc = (t, x) => { const z = []; for (const i of zcs) z.push(...R[i].zc(t, U[i], x, off[i])); return z; };
    const stops = R.map((r, i) => r.stop ? i : -1).filter(i => i >= 0);
    // times the steps must end at: jumps and samples, and (variable step) the times of the results
    const fixed = FIX[opt.solver], N = Math.max(2, Math.min(20000, Math.round(opt.N || 500)));
    let h0 = opt.h, every1 = 1;
    if (fixed) {
      if (!(h0 > 0)) h0 = T / 1000;
      if (T / h0 > 2e6) throw new Error('The step is very short for this simulation time (more than 2 million steps).');
      every1 = Math.max(1, Math.round(T / h0 / N));
    }
    const eps = 1e-10 * T, grid = [];
    if (fixed) for (let i = 0; i * h0 * every1 < T - eps; i++) grid.push(i * h0 * every1); else for (let i = 0; i < N; i++) grid.push(T * i / N);
    grid.push(T);
    const jumps = []; R.forEach((r, i) => { if (r.brk) try { r.brk(T).forEach(t => { if (t > eps && t <= T + eps) jumps.push(Math.min(t, T)); }); } catch (e) { e.message = label(nodes[i].b) + ': ' + e.message; e.blocks = [nodes[i].b.id]; throw e; } });
    const ev = grid.map(t => [t, 1, 0]).concat(jumps.map(t => [t, 0, 1])).sort((a, b) => a[0] - b[0]), E = [];
    ev.forEach(e => { const l = E[E.length - 1]; if (l && e[0] - l[0] <= eps) { l[1] |= e[1]; l[2] |= e[2]; } else E.push(e.slice()); });
    let hmax = opt.hmax > 0 ? opt.hmax : T / 50; R.forEach(r => { if (r.hmax) hmax = Math.min(hmax, r.hmax); });
    // what is kept: every step of every signal for the scopes (thinned when there are very many), the results at their times
    const rec = { t: [], y: nodes.map(() => []) }, res = { t: [], y: nodes.map(() => []) };
    let thin = 1, cnt = 0; const cap = Math.max(1500, Math.min(20000, Math.round(1.5e6 / nb)));
    const keep = (t, force) => {
      if (!force && cnt++ % thin) return;
      rec.t.push(t); for (let i = 0; i < nb; i++) rec.y[i].push(Y[i]);
      if (rec.t.length > cap) { const half = a => a.filter((_, i) => !(i & 1) || i === a.length - 1); rec.t = half(rec.t); rec.y = rec.y.map(half); thin *= 2; }
    };
    const result = t => { res.t.push(t); for (let i = 0; i < nb; i++) res.y[i].push(Y[i]); };
    const bads = (t, x) => { for (let i = 0; i < nx; i++) if (!isFinite(x[i])) return true; for (let i = 0; i < nb; i++) if (Number.isNaN(Y[i]) || Math.abs(Y[i]) === Infinity) return true; return false; };
    const blow = t => { let i = Y.findIndex(v => !isFinite(v)); if (i < 0) i = off.findIndex((o, j) => R[j].nx && !isFinite(X[o])); const e = new Error((i >= 0 ? label(nodes[i].b) + ' has no finite value' : 'A signal has no finite value') + ' at t = ' + (+t.toPrecision(4)) + ' s. The model grows without bound there, or divides by 0.'); if (i >= 0) e.blocks = [nodes[i].b.id]; return e; };

    let t = 0, ei = 0, steps = 0, zcLeft = 5000, ended = false;
    // the start: derivatives begin at the slope 0, so their memory takes the input's first value
    outs(0, X, true);
    const inis = R.map((r, i) => r.ini ? i : -1).filter(i => i >= 0);
    for (let k = 0; k < (inis.length ? inis.length + 1 : 0); k++) { inis.forEach(i => R[i].ini(U[i], X, off[i])); outs(0, X, true); }
    if (bads(0, X)) throw blow(0);
    const finish = isGrid => { if (upd(t)) { keep(t, true); outs(t, X, false); if (upd(t)) outs(t, X, false); keep(t, true); } else keep(t, isGrid && rec.t.length < cap / 2); if (stops.some(i => R[i].stop(U[i]))) ended = true; if (isGrid || ended) result(t); };
    finish(true); ei = 1;
    let z0 = zc(t, X), h = fixed ? h0 : Math.min(hmax, T / 1000);
    const K = Array.from({ length: 7 }, () => new Float64Array(nx)), Z = new Float64Array(nx), rtol = opt.rtol > 0 ? opt.rtol : 1e-6, atol = opt.atol > 0 ? opt.atol : 1e-9;
    const norm = (er, xn) => { let m = 0; for (let i = 0; i < nx; i++) m = Math.max(m, Math.abs(er[i]) / (atol + rtol * Math.max(Math.abs(X[i]), Math.abs(xn[i])))); return m; };
    let k0 = 0;   // fixed steps are counted, so that they don't drift
    while (t < T - eps && !ended) {
      if (Date.now() - tic > budget) { const e = new Error('The simulation was stopped at t = ' + (+t.toPrecision(3)) + ' s: it took more than ' + Math.round(budget / 1000) + ' s. ' + (fixed ? 'Use a longer step.' : 'Try the stiff solver, a larger tolerance or a shorter time.')); throw e; }
      while (E[ei][0] <= t + eps) ei++;
      const te = E[ei][0];
      let want = fixed ? Math.max((k0 + 1) * h0 - t, eps) : Math.min(h, hmax), xn = null, tn, cut = false, tries = 0, H = want;
      if (t + H >= te - eps) { H = te - t; cut = true; }
      const cutE = cut;
      for (;;) {
        const lim = cut && E[ei][2] ? te - eps : Infinity, tm = c => Math.min(t + c * H, lim);
        xn = new Float64Array(nx); let err = 0;
        if (!nx) { /* nothing to integrate */ }
        else if (fixed) {
          const m = fixed; for (let s = 0; s < m.b.length; s++) { for (let i = 0; i < nx; i++) { let v = X[i]; for (let j = 0; j < s; j++) v += H * (m.a[s][j] || 0) * K[j][i]; Z[i] = v; } F(tm(m.c[s]), Z, K[s]); }
          for (let i = 0; i < nx; i++) { let v = X[i]; for (let s = 0; s < m.b.length; s++) v += H * m.b[s] * K[s][i]; xn[i] = v; }
        } else if (opt.solver === 'stiff') {
          const d = 1 / (2 + Math.SQRT2), e32 = 6 + Math.SQRT2, f0 = F(t, X, new Float64Array(nx)), W = Array.from({ length: nx }, () => new Float64Array(nx)), ft = new Float64Array(nx), x = Float64Array.from(X), dt = Math.min(1e-6 * T, H * 0.01);
          F(Math.min(t + dt, lim), x, ft); const Tt = ft.map((v, i) => (v - f0[i]) / dt), fj = new Float64Array(nx);
          for (let j = 0; j < nx; j++) { const dx = 1.5e-8 * Math.max(Math.abs(X[j]), 1e-3); x[j] = X[j] + dx; F(t, x, fj); for (let i = 0; i < nx; i++) W[i][j] = (i === j ? 1 : 0) - H * d * (fj[i] - f0[i]) / dx; x[j] = X[j]; }
          const S = lu(W), k1 = S(f0.map((v, i) => v + H * d * Tt[i])), f1 = F(tm(0.5), X.map((v, i) => v + 0.5 * H * k1[i]), new Float64Array(nx)), k2 = S(f1.map((v, i) => v - k1[i])).map((v, i) => v + k1[i]);
          for (let i = 0; i < nx; i++) xn[i] = X[i] + H * k2[i];
          const f2 = F(tm(1), xn, new Float64Array(nx)), k3 = S(f2.map((v, i) => v - e32 * (k2[i] - f1[i]) - 2 * (k1[i] - f0[i]) + H * d * Tt[i]));
          err = norm(k1.map((v, i) => H / 6 * (v - 2 * k2[i] + k3[i])), xn);
        } else {
          for (let s = 0; s < 7; s++) { const a = DP.a[s]; for (let i = 0; i < nx; i++) { let v = X[i]; for (let j = 0; j < s; j++) v += H * a[j] * K[j][i]; Z[i] = v; } F(tm(DP.c[s]), Z, K[s]); }
          xn.set(Z); const er = new Float64Array(nx); for (let i = 0; i < nx; i++) { let v = 0; for (let s = 0; s < 7; s++) v += DP.e[s] * K[s][i]; er[i] = H * v; }
          err = norm(er, xn);
        }
        tn = cutE && cut ? te : t + H;
        if (fixed) break;
        if (Number.isNaN(err)) err = 1e9;
        if (nx && err > 1) {
          if (H < 1e-13 * T || ++tries > 60) { X = xn; outs(tn, X, false); if (bads(tn, X)) throw blow(tn); throw new Error('The solver can’t get past t = ' + (+t.toPrecision(4)) + ' s: something changes too fast there. Try the stiff solver.'); }
          H *= Math.max(0.1, 0.9 * Math.pow(err, opt.solver === 'stiff' ? -1 / 3 : -0.2)); h = H; cut = false; continue;
        }
        // does something switch inside the step? then the step ends just there
        if (zcs.length && zcLeft > 0 && H > 1e-9 * T) {
          outs(cut && E[ei][2] ? te - eps : tn, xn, false);
          const z1 = zc(tn, xn); let fr = 1;
          for (let i = 0; i < z1.length; i++) if (z0[i] * z1[i] < 0) fr = Math.min(fr, z0[i] / (z0[i] - z1[i]));
          if (fr < 1) { zcLeft--; H = Math.max(1e-9 * T, H * clamp(fr, 0.02, 0.98)); cut = false; continue; }
        }
        if (nx && !(cutE && !cut)) { const g = clamp(err ? 0.9 * Math.pow(err, opt.solver === 'stiff' ? -1 / 3 : -0.2) : 5, 0.2, 5); if (!cutE || g < 1) h = Math.min(hmax, Math.max(H * g, 1e-12 * T)); else h = Math.min(hmax, Math.max(h, H * g)); }
        else if (!nx) h = hmax;
        break;
      }
      // the value just before a jump, so that it is drawn upright
      if (cutE && cut && E[ei][2]) { outs(te - eps, xn, false); if (!bads(te, xn)) keep(te - eps, true); }
      t = tn; X = xn; steps++;
      if (fixed && Math.abs(t - (k0 + 1) * h0) <= eps * 10) k0++;
      outs(t, X, true);
      if (bads(t, X)) throw blow(t);
      finish(cutE && cut && !!E[ei][1]);
      z0 = zc(t, X);
    }
    return { t: res.t, all: rec.t, sig: id => at.has(id) ? { y: res.y[at.get(id)], all: rec.y[at.get(id)] } : null, input: (id, i) => { const n = nodes[at.get(id)]; const j = n ? n.in[i] : -1; return j >= 0 ? { y: res.y[j], all: rec.y[j], id: nodes[j].b.id } : null; },
      end: res.t[res.t.length - 1], stopped: ended && t < T - eps, steps, evals, ms: Date.now() - tic, warn };
  }
  return { B, LIB, SOLVERS, FIX, simulate, dims, link, insOf, hasOut, defOf, label, signs, ops, fnArgs, ZERO, T1, dSame };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = SM;
