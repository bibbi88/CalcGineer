# Smoke test for dist/calcgineer.html: loads it in Chromium (Playwright), types a small sheet through
# "Edit as text", and checks the results and that no script errors happened.
# Run: python3 build.py && python3 test.py      (needs internet for math.js and KaTeX from the CDN)
import asyncio, os, re, sys
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
PAGE = 'file://' + os.path.join(HERE, 'dist', 'calcgineer.html')

SHEET = '\n'.join([
    '@40,20 p_g := 6 bar',
    '@40,60 D_b := 50 mm',
    '@40,100 F := p_g * pi * D_b^2 / 4 = N',
    '@40,140 F_2 := 5 bar * 10 mm^2 =',
    '@40,180 T_1 := 20 degC',
    '@40,220 T_2 := T_1 * 2.512 = degC',
    '@40,260 f(x) := x^2',
    '@40,300 A := integral(f, 0, 3) =',
    '@40,340 R := 4.7kΩ = Omega',
    '@40,380 W := 2 kg * g = N',
    '@40,420 r_c == (V_D + V_C) / V_C',
    '@40,460 u := 1',
    '@40,500 Given',
    '@40,540 u^2 == 2 * u + 3',
    '@40,580 u_s := find(u) =',
    '@40,620 Phi := 10 kW',
    '@40,660 mdot := Phi == mdot * 4.18 kJ/(kg*K) * 20 K, solve, mdot = kg/h',
    '@600,20 dT_t := 50 degC - 40 degC =',
    '@600,60 T_t := 40 degC + 5 DeltaC = degC',
    '@600,100 eta_t := 3 kW / 4 kW = %',
    '@600,140 F_t := 200 N * 15% =',
    '@600,180 x_r := 0 to 10 in 21',
    '@600,240 y_r := 2 * x_r =',
    '@600,700 s_r := 0 to 1 step 0.25',
    '@600,740 ~{"num":"s4"} W_o := 2 kg * g =',
    '@40,780 f_d(x) := x^3 + 2*x',
    '@40,820 fd_2 := f_d\'(2) =',
    '@40,860 M := [2, 1; 1, 3]',
    '@40,900 M_01 := M[0, 1] =',
    '@40,940 M_det := |M| =',
    '@1000,1300 u_x := [1; 2; 3]',
    '@1000,1380 v_x := [4; 5; 6]',
    '@1000,1460 c_x := u_x \u2a2f v_x =',
    '@1000,1540 c_y := cross(u_x, v_x) =',
    '@1000,1620 M_inv := inv(M) =',
    '@1000,1700 R_ow := M[1, :] =',
    '@1000,1780 C_ol := M[:, 0] =',
    '@1000,1860 V_t := u_x[1:] =',
    '@40,980 Given',
    '@40,1020 y\'\'(t) + y(t) == 0',
    '@40,1060 y(0) == 1',
    '@40,1100 y\'(0) == 0',
    '@40,1140 y_s := odesolve(y(t), 10)',
    '@40,1180 y_1 := y_s(1) =',
    '@600,880 t_h := 1 h 30 min = min',
    '@1000,20 I_x := integral(x^2, x, 0, 3) =',
    '@1000,60 x_d := 2',
    '@1000,100 D_x := diff(x_d^3, x_d) =',
    '@1000,140 S_i := Sum(i^2, i, 1, 10) =',
    '@1000,180 W_s := integral(2 N/m * s_q, s_q, 0 m, 2 m) = J',
    '@1000,220 F_y(x) := integrate(x^2 * sin(x), x)',
    '@1000,280 F_v := F_y(1) =',
    '@1000,320 v_d(t) := derivative(3*t^2 + 2*t, t)',
    '@1000,360 v_v := v_d(2) =',
    '@600,920 t_s := 5000 s = h min s',
    '@600,800 h := 2 s',
    '@600,840 s_u := 10 m/s * h =',
    '@1400,20 M_g := [1, 2, 3; 4, 5, 6]',
    '@1400,80 n_rw := rows(M_g) =',
    '@1400,120 A_ug := augment([2, 1; 1, 3], [3; 5]) =',
    '@1400,200 S_mx := submatrix(M_g, 0, 1, 1, 2) =',
    '@1400,280 L_ev := eigenvals([2, 1; 1, 3]) =',
    '@1400,360 V_r := 150 m^3',
    '@1400,400 c_r := 0.0005 gm/m^3',
    '@1400,440 q_r := 10 m^3/min',
    "@1400,480 y_c(t) := [y_c'(t) == c_r*q_r - y_c(t)/V_r*q_r; y_c(0 min) == 0.002 gm/m^3*V_r], solve, y_c",
    '@1400,560 t_c := y_c(t) == 0.001 gm/m^3*V_r, solve, t = min',
    '@40,700 " Pressure {p_n: 6 bar}, diameter {D_n: 50 mm =}, force {F_n: p_n * pi * D_n^2 / 4 ?= N} or {F_n = kN} (see notes).',
    # indexing, element definitions, a range shown as a table
    '@2000,4020 x_q := 0 to 10 step 2',
    '@2000,4060 y_q := x_q^2',
    '@2000,4100 y_i := y_q[2] =',
    '@2000,4140 i_q := 0 to 3',
    '@2000,4180 w_q[i_q] := i_q^2 * 1 m',
    '@2000,4220 w_s := sum(w_q) =',
    '@2000,4260 ~{"tbl":1} y_t := y_q + 1 =',
    # a unit written once, at the end of a range or after a bracketed range
    '@2000,4300 k_a := 0 to 10 step 1 bar',
    '@2000,4340 k_s := max(k_a) =',
    '@2000,4380 k_p := (0 to 10 step 2)*bar',
    '@2000,4420 k_m := sum(k_p) =',
    '@2000,4460 k_n := 0 to 4 mm',
    '@2000,4480 k_l := sum(k_n) =',
    # constraints and minerr in solve blocks
    '@2000,4500 r_v := [1, 2, 3] =',
    '@2000,4540 c_v := r_v\' =',
    '@2000,4600 x_c := -1',
    '@2000,4640 Given',
    '@2000,4680 x_c^2 == 4',
    '@2000,4720 x_c > 0',
    '@2000,4760 x_k := find(x_c) =',
    '@2000,4820 a_e := 1',
    '@2000,4860 b_e := 1',
    '@2000,4900 Given',
    '@2000,4940 a_e + b_e == 2',
    '@2000,4980 a_e - b_e == 1',
    '@2000,5020 a_e + 2*b_e == 4',
    '@2000,5060 a_n, b_n := minerr(a_e, b_e) =',
])
# region text that must appear (spaces removed) for each check
EXPECT = [('𝐹≔', '1178.097N'), ('𝐹2≔', '=5N'), ('𝑇2≔', '463.2'), ('𝐴≔', '=9'), ('𝑅≔', '4700Ω'), ('𝑊≔', '19.613N'), ('𝑢s≔find', '=3'), ('solve', '430.622kg/h'), ('Pressure', '=50mm'), ('Pressure', '=6bar⋅𝜋⋅'), ('Pressure', '1.178kN'), ('50∘C−40∘C', '=10K'), ('5Δ∘C', '=45∘C'), ('4kW', '=75%'), ('15%=', '30N'), ('21values', 'step0.5'), ('step0.25', '5values'), ('𝑊o≔', '=19.61N'), ('𝑓𝑑2≔', '=14'), ('𝑀01≔', '=1'), ('𝑀det≔', '=5'), ('𝑦1≔', '=0.54'), ('𝑠u≔', '=20m'), ('𝑡h≔', '=90min'), ('𝑡s≔', '=1h23min20s'), ('𝐼x≔', '=9'), ('𝐷x≔', '=12'), ('𝑆i≔', '=385'), ('𝑊s≔', '=4J'), ('𝐹v≔', '=2.223'), ('𝑣v≔', '=14'), ('𝑛rw≔', '=2'), ('𝐴ug≔', '213135'), ('𝑆mx≔', '2356'), ('𝐿ev≔', '1.3823.618'), ('𝑦c(𝑡)≔', '0.225gm'), ('𝑡c≔', '16.479min'),
          ('𝑦i≔', '=16'), ('𝑤s≔', '=14m'), ('𝑥k≔', '=2'), ('minerr', '1.7140.929'), ('𝑦t≔', '101'), ('𝑦t≔', '6values'), ('𝑐x≔𝑢x×𝑣x=', '−36−3'), ('𝑐y≔𝑢x×𝑣x=', '−36−3'), ('𝑀inv≔𝑀−1=', '0.6'), ('𝑅ow≔𝑀1,:=', '13'), ('𝐶ol≔𝑀⟨0⟩=', '21'), ('𝑉t≔𝑢x1:=', '23'), ('𝑘s≔', '=10bar'), ('𝑘m≔', '=30bar'), ('𝑘l≔', '=10mm'), ('𝑘p≔', 'bar')]
EXPECT_JS = [("[...document.querySelectorAll('.region')].find(r => /^.?𝑟v≔/.test(r.innerText.replace(/\\s+/g, '').replace('⠿', '')))", 'row', 'typed vector [1, 2, 3] shown as a row'),
             ("[...document.querySelectorAll('.region')].find(r => /^.?𝑐v≔/.test(r.innerText.replace(/\\s+/g, '').replace('⠿', '')))", 'col', 'its transpose shown as a column')]   # names are typeset in math italics

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        await pg.add_init_script("window.__cgSplashMin = 0; try { localStorage.setItem('calcgineer:termsAccepted', '1') } catch (e) {}")  # the terms of use are agreed to
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        # Without internet: serve the CDN libraries from .deps/node_modules (npm install mathjs@13.2.0 katex@0.16.11 jspdf@2.5.1)
        deps = os.path.join(HERE, '.deps', 'node_modules')
        if os.path.isdir(deps):
            async def from_npm(route):
                m = re.search(r'/npm/([^@/]+)@[^/]+/(.+)$', route.request.url)
                path = m and os.path.join(deps, m.group(1), m.group(2))
                if path and os.path.isfile(path):
                    await route.fulfill(path=path)
                elif route.request.resource_type in ('font', 'stylesheet', 'image'):
                    await route.fulfill(status=200, body='')
                else:
                    await route.continue_()
            await pg.route('https://cdn.jsdelivr.net/**', from_npm)
            await pg.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(status=200, content_type='text/css', body=''))
            await pg.route('https://fonts.gstatic.com/**', lambda r: r.fulfill(status=200, body=''))
        await pg.goto(PAGE)
        await pg.wait_for_function("window.__cgStarted === true", timeout=20000)
        await pg.evaluate("document.getElementById('btnText').click()")
        await pg.fill('#srcArea', SHEET)
        await pg.click('#srcApply')
        await pg.wait_for_timeout(600)
        texts = await pg.evaluate("[...document.querySelectorAll('.region')].map(r => r.innerText.replace(/\\s+/g, ''))")
        if os.environ.get('SHOW'): print(texts)
        bad = 0
        for key, want in EXPECT:
            hit = [t for t in texts if key in t]
            ok = any(want in t for t in hit)
            bad += not ok
            print(('ok  ' if ok else 'FAIL'), key, '→', want, '' if ok else '   got: ' + str(hit[:1]))
        eq = await pg.evaluate("document.querySelectorAll('.region .eq').length")
        print(('ok  ' if eq else 'FAIL'), 'bold-equals equation rendered'); bad += not eq
        uv = await pg.evaluate("document.querySelectorAll('.region .uv-tag').length")
        print(('ok  ' if uv else 'FAIL'), 'variable-after-* tag shown'); bad += not uv
        if os.environ.get('SHOT'): await pg.screenshot(path=os.environ['SHOT'], full_page=True)
        for find, want, what in EXPECT_JS:
            # the last matrix in the region: a row has one mtr with three mtd, a column three mtr
            shape = await pg.evaluate("(() => { const r = " + find + "; if (!r) return null; const ms = r.querySelectorAll('.res mtable'); const m = ms[ms.length - 1]; if (!m) return null; const tr = m.querySelectorAll('mtr'); return tr.length === 1 ? 'row' : tr.length > 1 && tr[0].querySelectorAll('mtd').length === 1 ? 'col' : 'other'; })()")
            print(('ok  ' if shape == want else 'FAIL'), what, '' if shape == want else shape); bad += shape != want
        tb = await pg.evaluate("document.querySelectorAll('.region table.rtable tbody tr').length")
        print(('ok  ' if tb == 6 else 'FAIL'), 'range shown as a table (6 rows)', '' if tb == 6 else tb); bad += tb != 6
        await pg.evaluate("document.getElementById('btnAbout').click()")
        nl = await pg.evaluate("document.querySelectorAll('#dlgAbout details.lic-item').length")
        print(('ok  ' if nl >= 8 else 'FAIL'), 'About & licences lists the software', '' if nl >= 8 else nl); bad += nl < 8
        await pg.evaluate("document.getElementById('dlgAbout').close()")
        errors = await pg.evaluate("[...document.querySelectorAll('.region.error')].length")
        print(('ok  ' if not errors else 'FAIL'), 'no regions with errors'); bad += bool(errors)
        if errs: print('FAIL script errors:', errs[:3]); bad += 1
        await b.close()
        print('\nALL PASSED' if not bad else '\n%d FAILED' % bad)
        sys.exit(1 if bad else 0)

asyncio.run(main())
