/* CalcGineer module: Machine elements (standard tables).
   Runs as function (CG) { … }. Adds the region type Standard table: one of the tables below, shown on the sheet and
   given a name, so formulas read it by names: threads["M10", "As"], bolts["8.8", "Re"],
   lookup(keys, "d_max", d, "b"), bearings["6205", "C"], materials["S355J2", "Re"].

   A region's data: { table: 'threads', name: '' (the table's own name when empty), show: 'all' | 'few' }

   The values: ISO metric coarse threads worked out from ISO 724 (d2 = d − 0.6495 P, d3 = d − 1.2269 P,
   As = π/4 ((d2 + d3)/2)²), clearance holes ISO 273 medium, widths across flats ISO 4014; property classes
   ISO 898-1 (nominal); parallel keys DIN 6885-1 / ISO 773; deep groove ball bearings: dimensions ISO 15, load
   ratings typical catalogue values; materials: typical minimum values for small sections. Tables for learning and
   first sizing: check the standard or the manufacturer before building. */
const r3 = v => Math.round(v * 1000) / 1000;
const thread = (d, P, dh, s) => { const d2 = d - 0.649519 * P, d3 = d - 1.226869 * P; return ['M' + d, d, P, r3(d2), r3(d3), +(Math.PI / 4 * Math.pow((d2 + d3) / 2, 2)).toPrecision(3), dh, s]; };
const TABLES = {
  threads: {
    title: 'ISO metric threads, coarse pitch', name: 'threads',
    note: 'd nominal, P pitch, d2 pitch diameter, d3 root diameter, As stress area, dh clearance hole (ISO 273 medium), s width across flats (ISO 4014). M14, M18, M22 and M27 are second choice.',
    cols: [['size', ''], ['d', 'mm'], ['P', 'mm'], ['d2', 'mm'], ['d3', 'mm'], ['As', 'mm^2'], ['dh', 'mm'], ['s', 'mm']],
    rows: [[3, 0.5, 3.4, 5.5], [4, 0.7, 4.5, 7], [5, 0.8, 5.5, 8], [6, 1, 6.6, 10], [8, 1.25, 9, 13], [10, 1.5, 11, 16], [12, 1.75, 13.5, 18], [14, 2, 15.5, 21], [16, 2, 17.5, 24],
      [18, 2.5, 20, 27], [20, 2.5, 22, 30], [22, 2.5, 24, 34], [24, 3, 26, 36], [27, 3, 30, 41], [30, 3.5, 33, 46], [36, 4, 39, 55]].map(a => thread(...a)),
    ex: ['A_s := threads["M10", "As"]', 'lookup(threads, "As", 60 mm^2, "size")']
  },
  bolts: {
    title: 'Bolt property classes (ISO 898-1, nominal)', name: 'bolts',
    note: 'Rm tensile strength, Re yield strength (lower yield or 0.2 % proof stress), nominal values: the first number × 100 is Rm, × the second / 10 gives Re.',
    cols: [['class', ''], ['Rm', 'MPa'], ['Re', 'MPa']],
    rows: [['4.6', 400, 240], ['4.8', 400, 320], ['5.6', 500, 300], ['5.8', 500, 400], ['6.8', 600, 480], ['8.8', 800, 640], ['9.8', 900, 720], ['10.9', 1000, 900], ['12.9', 1200, 1080]],
    ex: ['R_e := bolts["8.8", "Re"]', 'F := bolts["10.9", "Re"] * threads["M12", "As"]']
  },
  keys: {
    title: 'Parallel keys (DIN 6885-1, ISO 773)', name: 'keys',
    note: 'For a shaft diameter over d_min up to d_max: key width b and height h, keyway depth t1 in the shaft and t2 in the hub.',
    cols: [['d_max', 'mm'], ['d_min', 'mm'], ['b', 'mm'], ['h', 'mm'], ['t1', 'mm'], ['t2', 'mm']],
    rows: [[8, 6, 2, 2, 1.2, 1], [10, 8, 3, 3, 1.8, 1.4], [12, 10, 4, 4, 2.5, 1.8], [17, 12, 5, 5, 3, 2.3], [22, 17, 6, 6, 3.5, 2.8], [30, 22, 8, 7, 4, 3.3], [38, 30, 10, 8, 5, 3.3], [44, 38, 12, 8, 5, 3.3],
      [50, 44, 14, 9, 5.5, 3.8], [58, 50, 16, 10, 6, 4.3], [65, 58, 18, 11, 7, 4.4], [75, 65, 20, 12, 7.5, 4.9], [85, 75, 22, 14, 9, 5.4], [95, 85, 25, 14, 9, 5.4]],
    ex: ['b := lookup(keys, "d_max", 32 mm, "b")', 'h := lookup(keys, "d_max", d, "h")']
  },
  bearings: {
    title: 'Deep groove ball bearings, single row', name: 'bearings',
    note: 'Bore d, outside diameter D, width B (ISO 15); basic dynamic load rating C and static C0: typical catalogue values, which differ a little between manufacturers.',
    cols: [['type', ''], ['d', 'mm'], ['D', 'mm'], ['B', 'mm'], ['C', 'kN'], ['C0', 'kN']],
    rows: [['6000', 10, 26, 8, 4.75, 1.96], ['6001', 12, 28, 8, 5.4, 2.36], ['6002', 15, 32, 9, 5.85, 2.85], ['6003', 17, 35, 10, 6.37, 3.25], ['6004', 20, 42, 12, 9.95, 5], ['6005', 25, 47, 12, 11.9, 6.55],
      ['6006', 30, 55, 13, 13.8, 8.3], ['6007', 35, 62, 14, 16.8, 10.2], ['6008', 40, 68, 15, 17.8, 11], ['6009', 45, 75, 16, 22.1, 14.6], ['6010', 50, 80, 16, 22.9, 16],
      ['6200', 10, 30, 9, 5.4, 2.36], ['6201', 12, 32, 10, 7.28, 3.1], ['6202', 15, 35, 11, 8.06, 3.75], ['6203', 17, 40, 12, 9.95, 4.75], ['6204', 20, 47, 14, 13.5, 6.55], ['6205', 25, 52, 15, 14.8, 7.8],
      ['6206', 30, 62, 16, 20.3, 11.2], ['6207', 35, 72, 17, 27, 15.3], ['6208', 40, 80, 18, 32.5, 19], ['6209', 45, 85, 19, 35.1, 21.6], ['6210', 50, 90, 20, 37.1, 23.2],
      ['6300', 10, 35, 11, 8.52, 3.4], ['6301', 12, 37, 12, 10.1, 4.15], ['6302', 15, 42, 13, 11.9, 5.4], ['6303', 17, 47, 14, 14.3, 6.55], ['6304', 20, 52, 15, 16.8, 7.8], ['6305', 25, 62, 17, 23.4, 11.6],
      ['6306', 30, 72, 19, 29.6, 16], ['6307', 35, 80, 21, 35.1, 19], ['6308', 40, 90, 23, 42.3, 24], ['6309', 45, 100, 25, 55.3, 31.5], ['6310', 50, 110, 27, 65, 38]],
    ex: ['C := bearings["6205", "C"]', 'L_10 := (C / P)^3', 'lookup(bearings, "C", 20 kN, "type", ">=", "d", 30 mm)']
  },
  materials: {
    title: 'Materials: typical minimum strengths', name: 'materials',
    note: 'Re yield strength (or 0.2 % proof stress), Rm tensile strength, E modulus of elasticity, rho density. Typical minimum values for small sections (about 16 to 40 mm); they fall with size, so check the material standard. Grey cast iron has no yield point.',
    cols: [['material', ''], ['Re', 'MPa'], ['Rm', 'MPa'], ['E', 'GPa'], ['rho', 'kg/m^3']],
    rows: [['S235JR', 235, 360, 210, 7850], ['S275JR', 275, 410, 210, 7850], ['S355J2', 355, 470, 210, 7850], ['E295', 295, 470, 210, 7850], ['E335', 335, 570, 210, 7850], ['E360', 360, 670, 210, 7850],
      ['C45+N', 340, 620, 210, 7850], ['42CrMo4+QT', 750, 1000, 210, 7850], ['34CrNiMo6+QT', 900, 1100, 210, 7850], ['X5CrNi18-10', 190, 500, 200, 7900],
      ['EN-GJL-250', null, 250, 110, 7200], ['EN-GJS-500-7', 320, 500, 169, 7100], ['EN AW-6082 T6', 260, 310, 70, 2700]],
    ex: ['R_e := materials["S355J2", "Re"]', 'sigma_allow := materials["C45+N", "Re"] / 1.5']
  },
  gear_m: {
    title: 'Gear modules (ISO 54, series I)', name: 'gear_m',
    note: 'The preferred modules for spur and helical gears.',
    cols: [['m', 'mm']],
    rows: [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 16, 20].map(m => [m]),
    ex: ['m := lookup(gear_m, "m", 2.3 mm, "m")']
  }
};
// the tables as the sheet's data tables take them (the same object each time, so they are filled only once)
const DATA = {};
Object.keys(TABLES).forEach(k => { const T = TABLES[k]; DATA[k] = { name: T.name, mode: 'table', cols: T.cols.map(c => ({ name: c[0], unit: c[1] })), rows: T.rows }; });
const pick = d => TABLES[d && d.table] ? d.table : 'threads';
const nameOf = d => { const n = String(d && d.name || '').trim(); return n && CG.validName(n) ? n : TABLES[pick(d)].name; };

function lines(d) {
  const k = pick(d);
  return [nameOf(d) + ' := ' + CG.table(k, DATA[k])];
}
const unitHtml = u => u ? ' <span class="mt-u">[' + CG.esc(u.replace('^2', '²').replace('^3', '³')) + ']</span>' : '';
function render(d, ctx) {
  const k = pick(d), T = TABLES[k], W = Math.max(280, ctx.w || 560);
  const few = d.show === 'few' && T.rows.length > 7, rows = few ? T.rows.slice(0, 6) : T.rows;
  const cell = v => v == null ? '–' : typeof v === 'number' ? String(v) : CG.esc(v);
  const head = '<tr>' + T.cols.map(c => '<th>' + CG.esc(c[0]) + unitHtml(c[1]) + '</th>').join('') + '</tr>';
  const body = rows.map(r => '<tr>' + r.map((v, j) => '<td' + (typeof v === 'string' ? ' class="mt-k"' : '') + '>' + cell(v) + '</td>').join('') + '</tr>').join('') +
    (few ? '<tr><td class="mt-more" colspan="' + T.cols.length + '">… ' + (T.rows.length - rows.length) + ' more rows (all of them can be read)</td></tr>' : '');
  const errs = ctx.errors && ctx.errors.length ? '<div class="mt-err">' + ctx.errors.map(CG.esc).join('<br>') + '</div>' : '';
  return '<div class="mt-box" style="width:' + W + 'px"><div class="mt-head"><b>' + CG.nameHtml(nameOf(d)) + '</b> · ' + CG.esc(T.title) + '</div>' +
    '<table class="mt-tab"><thead>' + head + '</thead><tbody>' + body + '</tbody></table><div class="mt-note">' + CG.esc(T.note) + '</div>' + errs + '</div>';
}
function inspector(d, box, api) {
  const U = CG.ui(d, box, api), k = pick(d), T = TABLES[k];
  box.innerHTML = '';
  U.help('A standard table on the sheet. Formulas below it read it by row and column names.');
  U.section('Table');
  // another table: its own name again
  const sel = U.select('table', Object.keys(TABLES).map(x => [x, TABLES[x].title]), 'threads');
  sel.addEventListener('change', () => { d.name = ''; }, true);
  U.row('Table', sel);
  U.row('Name on the sheet', U.field('name', T.name, 'The name formulas use for the table'));
  U.row('Show', U.select('show', [['all', 'All ' + T.rows.length + ' rows'], ['few', 'The first rows']], 'all'));
  U.section('Reading it');
  const n = nameOf(d);
  U.help(T.ex.map(e => '<code>' + CG.esc(e.split(T.name + '[').join(n + '[').split('(' + T.name + ',').join('(' + n + ',')) + '</code>').join('<br>'));
  U.help('<code>' + CG.esc(n) + '["row", "column"]</code> reads one value (the row by its first column), <code>lookup</code> finds the first row at or above a value, <code>interp</code> reads between rows. The columns: ' +
    T.cols.map(c => '<code>' + CG.esc(c[0]) + '</code>').join(', ') + '.');
  U.help(CG.esc(T.note) + ' For learning and first sizing: check the standard or the manufacturer’s catalogue before building.');
}

CG.region({
  kind: 'mtable',
  name: 'Standard table',
  desc: 'Threads, bolts, keys, bearings, materials: read by name',
  width: 560,
  create: () => ({ table: 'threads', name: '', show: 'all' }),
  lines,
  render,
  inspector,
  key: d => [pick(d), nameOf(d), d.show]
});
