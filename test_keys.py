# The same keystrokes in the text editor and the typeset editor give the same line.  python3 test_keys.py
import asyncio, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_typeset import setup, sheet, texts, type_at
from playwright.async_api import async_playwright

CASES = [   # (name, keys, expected line with spaces removed)
    ('colon gives :=, = after it steps over', ['z_k', '{ArrowRight}', ':', '=', '5'], 'z_k:=5'),
    ('colon in an index stays a colon (whole row)', ['M[1,:]'], 'M[1,:]'),
    ('colon in an index, then := after it', ['M[:,0]', '{ArrowRight}', ':5'], 'M[:,0]:=5'),
    ('operator replaces operator', ['y_k', '{ArrowRight}', ':2+*3'], 'y_k:=2*3'),
    ('Ctrl+G makes the letter Greek', ['x_k', '{ArrowRight}', ':', 'a', '{Control+g}'], 'x_k:=alpha'),
    ('Ctrl and + is the bold equals', ['a_k', '{ArrowRight}', '{Control+=}', 'b_k'], 'a_k==b_k'),
    ('Ctrl+1 transposes', ['T_k', '{ArrowRight}', ':', 'M_k', '{ArrowRight}', '{Control+1}'], 'T_k:=M_kᵀ'),
    ('Ctrl+Shift+U: the unit', ['w_k', '{ArrowRight}', ':5m', '{Control+Shift+U}'], 'w_k:=5$m'),
    ('Greek panel', ['r_k', '{ArrowRight}', ':', '{Control+Shift+G}', 'rho', '{Enter}'], 'r_k:=rho'),
    ('name suggestion (Ctrl+↓)', ['s_k', '{ArrowRight}', ':', 'Lon', '{Control+ArrowDown}', '{Enter}'], 's_k:=Long_k'),
    ('function suggestion (Ctrl+↓)', ['u_k', '{ArrowRight}', ':', 'sqr', '{Control+ArrowDown}', '{Enter}', '9'], 'u_k:=sqrt(9)'),
    ('Shift+Space then ( wraps the part', ['c_k', '{ArrowRight}', ':a_k', '{ArrowRight}', '+b_k', '{ArrowRight}', '{Shift+Space}', '('], 'c_k:=a_k+(b_k)'),
    ('Ctrl+F7 types the prime', ['d_k', '{ArrowRight}', ':f', '{Control+F7}', '(2)'], "d_k:=f'(2)"),
    ('Ctrl+M matrix', ['m_k', '{ArrowRight}', ':', '{Control+m}', '{Enter}', '1', '{Tab}', '2', '{Tab}', '3', '{Tab}', '4'], 'm_k:=[1,2;3,4]'),
]

async def run(pg, typeset):
    out = []
    for name, keys, want in CASES:
        await sheet(pg, '@40,40 Long_k := 2\n@40,100 M_k := [1, 2; 3, 4]\n@40,160 b_k := 1')
        # in the text editor → after a subscript isn't needed; it just moves the cursor (at the end: nothing)
        await type_at(pg, 50, 260, keys)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(120)
        t = await texts(pg)
        line = next((x for x in t if x.replace(' ', '').startswith(want.split(':')[0].split('=')[0][:3])), '')
        out.append((name, line, want))
    return out

async def main():
    async with async_playwright() as p:
        b, pg, errs = await setup(p)
        bad = 0
        from test_typeset import set_editor
        await set_editor(pg, 'text')
        a = await run(pg, False)
        await set_editor(pg, 'typeset')
        c = await run(pg, True)
        for (name, l1, want), (_, l2, _w) in zip(a, c):
            norm = lambda x: x.replace(' ', '').replace('′', "'")
            ok1 = norm(l1) == want; ok2 = norm(l2) == want
            bad += (not ok1) + (not ok2)
            print(('ok  ' if ok1 and ok2 else 'FAIL'), name, '' if ok1 and ok2 else '   text: %r  typeset: %r  want %r' % (l1, l2, want))
        if errs: print('FAIL script errors:', errs[:3]); bad += 1
        await b.close()
        print('\nALL PASSED' if not bad else '\n%d FAILED' % bad)
        sys.exit(1 if bad else 0)
if __name__ == '__main__': asyncio.run(main())
