// The engine on its own (no browser): every worked example in the help is calculated, must give no errors, and the
// values named under "What to check" must be among its results.            node test_engine.js   (after build.py)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const HERE = __dirname;
const ctx = { console, setTimeout, clearTimeout, performance, Date, Math, Intl };
ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(HERE, '.deps/node_modules/mathjs/lib/browser/math.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(HERE, 'src/engine.js'), 'utf8') + '\n;window.createEngine = createEngine;', ctx);
const eng = ctx.createEngine(ctx.math);
const unent = s => s.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCharCode(+d)).replace(/&amp;/g, '&');
const help = fs.readFileSync(path.join(HERE, 'src/help.html'), 'utf8');
const show = process.argv.includes('--show');
let bad = 0, n = 0, nums = 0;
// values under "What to check" that aren't results of the example as it stands (another setting, an input value)
const IGNORE = { 'Significant digits and decimals': [3.33] };
// examples that need a module or a file: not worked out here
const SKIP = /PropsSI|HAPropsSI|Props1SI|PhaseSI|tbl__|READ/;
const re = /<h2[^>]*>([^<]*)<\/h2>|<div class="snippet"><pre>([\s\S]*?)<\/pre>[\s\S]*?(?:<p><b>What to check:<\/b>([\s\S]*?)<\/p>|(?=<div class="snippet">|<h2|$))/g;
let m, topic = '';
while ((m = re.exec(help))) {
  if (m[1] !== undefined) { topic = unent(m[1]); continue; }
  const src = unent(m[2]), check = m[3] ? unent(m[3]) : '';
  const lines = src.split('\n').filter(l => l.trim());
  if (SKIP.test(src)) continue;
  n++;
  let res;
  try { res = eng.evaluateSheet(lines, 4); } catch (e) { console.log('FAIL ' + topic + ': the engine threw ' + e.message); bad++; continue; }
  const errs = res.map((r, i) => r.kind === 'error' && !r.soft ? (i + 1) + ': ' + lines[i] + ' → ' + r.message : null).filter(Boolean);
  // the numbers as shown (from the result's LaTeX: 1.5\times 10^{3} counts as 1500)
  const texNums = t => { const out = []; String(t || '').replace(/\\,|\{,\}/g, '').replace(/(-?\d+(?:\.\d+)?)(?:\s*\\times\s*10\^\{(-?\d+)\})?/g, (_, a, e) => { out.push(+a * (e ? Math.pow(10, +e) : 1)); return _; }); return out; };
  // also the full values (a check may give more digits than the display), and math inside text
  const full = r => { const out = []; [r.shown, r.value].concat(r.values || []).forEach(v => { if (typeof v === 'number') out.push(v); else if (v && ctx.math.isUnit(v) && typeof v.toNumber === 'function') { try { out.push(v.toNumber()); } catch (e) {} } }); return out; };
  const shown = [].concat(...res.map(r => texNums(r.valTex).concat(full(r), [].concat(...(r.parts || []).map(p => texNums(p.tex))))));
  const out = res.map(r => r.valTex || '').join(' | ');
  // the values named under "What to check" (numbers with a decimal point or a unit/percent after them)
  const wanted = [];
  const isUnit = w => { try { return ctx.math.isUnit(ctx.math.unit('1 ' + w)); } catch (e) { return false; } };
  check.replace(/(^|[\s(≈=])(-?\d+(?:\.\d+)?)(?=(\s*)(%|[A-Za-zµΩ°²³\/^]+|[,.;)]|$|and\b))/g, (all, pre, a, sp, after, at, str) => {
    if (pre === '(' && /[A-Za-z_]$/.test(str.slice(0, at))) return all;            // an argument, as in F(1)
    if (/^[A-Za-zµΩ°]/.test(after) && !/^(and|or)$/.test(after) && !isUnit(after.replace(/[²³]/g, m => m === '²' ? '^2' : '^3'))) return all;   // "3 fixed decimals"
    wanted.push(+a); return all; });
  (IGNORE[topic] || []).forEach(x => { const k = wanted.indexOf(x); if (k >= 0) wanted.splice(k, 1); });
  const near = (a, b) => a === b || Math.abs(a - b) <= 5e-4 * Math.max(Math.abs(a), Math.abs(b)) + 1e-12 || Math.abs(Math.abs(a) - Math.abs(b) * 100) < 0.05 * Math.abs(a);
  const missing = wanted.filter(w => !shown.some(v => near(v, w)));
  nums += wanted.length;
  if (missing.length) { console.log('FAIL ' + topic + ': under What to check, ' + missing.join(', ') + ' isn’t among the results (' + shown.slice(0, 12).join(', ') + ')'); bad++; }
  if (show) console.log('\n## ' + topic + '\n' + lines.join('\n') + '\n-> ' + out.slice(0, 400) + '\nCHECK: ' + check.slice(0, 300) + (errs.length ? '\nERR: ' + errs.join('; ') : ''));
  if (errs.length) { console.log('FAIL ' + topic + ': ' + errs.join('; ')); bad++; }
}
// a few more, written here: units, rounding, solve blocks and the time limit
const EXTRA = [
  ['units and rounding', ['d := 20 mm', 'A := pi*d^2/4 = mm^2', 'F := 10 kN', 'sigma := F/A = MPa'], { 2: 314.159, 4: 31.831 }],
  ['a time in another unit', ['t := 5400 s', 't = h'], { 2: 1.5 }],
  ['solve block', ['x := 1', 'Given', 'x^2 == 2', 'x_r := find(x) ='], { 4: 1.41421 }],
  ['odesolve: a bare 0 on one side is 0 in any unit', ['m := 2 kg', 'c := 3 N*s/m', 'k := 50 N/m', 'Given', "m*y''(t)+c*y'(t)+k*y(t) == 0", 'y(0 s) == 0.1 m', "y'(0 s) == 0 m/s", 'y_s := odesolve(y(t), 5 s)', 'y_s(1 s) = mm'], { 9: 3.8406 }],
  ['find: a bare 0 on one side; another plain number still differs', ['x := 1 m', 'Given', 'x^2 - 4 m^2 == 0', 'x_s := find(x) =', 'Given', 'x^2 - 4 m^2 == 3', 'x_t := find(x)'], { 4: 2 }, r => r[6].kind === 'error' && /units differ/.test(r[6].short || '')],
  ['time limit: a slow line stops, the next is worked out', ['s := Sum(Sum(i*j, j, 1, 1000000), i, 1, 1000) =', 'c := 5 ='], { 2: 5 }, r => r[0].kind === 'error' && r[0].short === 'took too long']
];
for (const [what, lines, want, extra] of EXTRA) {
  n++;
  const t0 = Date.now(), res = eng.evaluateSheet(lines, 4), ms = Date.now() - t0;
  const fails = [];
  Object.entries(want).forEach(([i, v]) => { const r = res[+i - 1]; const got = [].concat(r.values || [], [r.shown, r.value]).map(x => typeof x === 'number' ? x : x && ctx.math.isUnit(x) ? x.toNumber() : NaN);
    if (!got.some(g => Math.abs(g - v) <= 5e-5 * Math.abs(v))) fails.push('line ' + i + ' should be ' + v + ', got ' + (r.message || got.join(', '))); });
  if (extra && !extra(res)) fails.push('the check on the results didn’t hold');
  if (/time limit/.test(what) && ms > 7000) fails.push('it took ' + ms + ' ms');
  if (fails.length) { console.log('FAIL ' + what + ': ' + fails.join('; ')); bad++; } else console.log('ok   ' + what + (ms > 1000 ? ' (' + (ms / 1000).toFixed(1) + ' s)' : ''));
}
console.log('\n' + n + ' examples, ' + nums + ' values checked' + (bad ? ', ' + bad + ' FAILED' : ', ALL PASSED'));
process.exit(bad ? 1 : 0);
