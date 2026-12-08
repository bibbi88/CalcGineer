#!/usr/bin/env python3
"""Run the test suites in three sizes, several at a time.

  python3 run_tests.py quick            the smoke test and the newest round's tests (under a minute)
  python3 run_tests.py quick lib units  … plus the suites whose names contain "lib" or "units"
  python3 run_tests.py medium           everything except the three slowest suites (about 3–4 min)
  python3 run_tests.py full             every suite (before a delivery; about 11 min)

Options: -j N runs N suites at the same time (default 3; each one is its own browser, and most of a suite's time is
waiting, so 3 is faster than 1 even on 2 cores). --list shows which suites a mode would run, with their last times.
--build runs build.py first. The desktop tests (test_electron_*.py) need Xvfb and an unpacked Electron
(see test_electron_drag.py); they run only with --electron.

Each suite's output goes to test-out/o_<suite>.txt and its time to test-out/timings.json, which the next run uses to
start the slowest suites first. A suite fails when it exits with an error or prints a line starting with FAIL.
"""
import json, os, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor, as_completed

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'test-out')
TIMES = os.path.join(OUT, 'timings.json')

# the smoke test and the tests of the newest work: always in quick
QUICK = ['test.py', 'test_round15.py']
# the slowest suites (several minutes each): left out of medium
SLOW = ['test_palette.py', 'test_typeset.py', 'test_libfile.py']
TIMEOUT = 1500   # s, one suite


def suites():
    return sorted(f for f in os.listdir(HERE) if f.startswith('test') and f.endswith('.py') and f != 'test.py') + ['test.py']


def pick(mode, words, electron):
    every = [s for s in suites() if electron or not s.startswith('test_electron')]
    if mode == 'quick':
        chosen = [s for s in QUICK if s in every]
        chosen += [s for s in every if s not in chosen and any(w.lower() in s.lower() for w in words)]
        return chosen
    if mode == 'medium':
        chosen = [s for s in every if s not in SLOW]
        return chosen + [s for s in every if s in SLOW and any(w.lower() in s.lower() for w in words)]
    return every


def load_times():
    try:
        with open(TIMES) as f: return json.load(f)
    except Exception: return {}


def run_one(s):
    t0 = time.time()
    path = os.path.join(OUT, 'o_' + s + '.txt')
    try:
        with open(path, 'w') as f:
            r = subprocess.run([sys.executable, s], cwd=HERE, stdout=f, stderr=subprocess.STDOUT, timeout=TIMEOUT)
        code = r.returncode
    except subprocess.TimeoutExpired:
        code = 'timeout'
    dt = time.time() - t0
    with open(path, errors='replace') as f: text = f.read()
    fails = [l for l in text.splitlines() if l.startswith('FAIL')]
    ok = code == 0 and not fails
    return s, ok, dt, code, fails


def main():
    args = sys.argv[1:]
    mode = args[0] if args and args[0] in ('quick', 'medium', 'full') else None
    if not mode:
        print(__doc__); sys.exit(2)
    rest = args[1:]
    jobs, words, electron, listing, build = 3, [], False, False, False
    i = 0
    while i < len(rest):
        a = rest[i]
        if a == '-j': jobs = int(rest[i + 1]); i += 2; continue
        if a.startswith('-j') and a[2:].isdigit(): jobs = int(a[2:])
        elif a == '--electron': electron = True
        elif a == '--list': listing = True
        elif a == '--build': build = True
        else: words.append(a)
        i += 1
    os.makedirs(OUT, exist_ok=True)
    times = load_times()
    chosen = pick(mode, words, electron)
    # the slowest first, so the run doesn't end waiting for one long suite
    chosen.sort(key=lambda s: -times.get(s, 120))
    if listing:
        for s in chosen: print('%-24s %s' % (s, ('%.0f s' % times[s]) if s in times else '?'))
        est = max(max([times.get(s, 120) for s in chosen] or [0]), sum(times.get(s, 120) for s in chosen) / max(1, jobs) * 1.3)
        print('%d suites, about %.0f min with -j %d' % (len(chosen), est / 60, jobs)); return
    if build:
        r = subprocess.run([sys.executable, 'build.py'], cwd=HERE, stdout=subprocess.DEVNULL)
        if r.returncode: print('build.py failed'); sys.exit(1)
    print('%s: %d suites, %d at a time' % (mode, len(chosen), jobs), flush=True)
    t0, bad, flaky = time.time(), [], []
    with ThreadPoolExecutor(max_workers=jobs) as ex:
        futs = [ex.submit(run_one, s) for s in chosen]
        for fu in as_completed(futs):
            s, ok, dt, code, fails = fu.result()
            times[s] = round(dt, 1)
            print('%s %-24s %5.0f s%s' % ('ok  ' if ok else 'FAIL', s, dt, '' if ok else '   (exit %s, %d FAIL lines: test-out/o_%s.txt)' % (code, len(fails), s)), flush=True)
            for l in fails[:5]: print('       ' + l[:200])
            if not ok: bad.append(s)
    # a suite that failed while others ran beside it is run once more on its own: some typing tests are timing-sensitive
    if bad and jobs > 1:
        again = []
        for s in bad:
            s_, ok, dt, code, fails = run_one(s)
            print('%s %-24s %5.0f s  (again, on its own)%s' % ('ok  ' if ok else 'FAIL', s, dt, '' if ok else '   (test-out/o_%s.txt)' % s), flush=True)
            if not ok: again.append(s)
            else: flaky.append(s)
        bad = again
    with open(TIMES, 'w') as f: json.dump(times, f, indent=1, sort_keys=True)
    print('%s in %.1f min: %s' % (mode, (time.time() - t0) / 60, 'ALL PASSED' if not bad else '%d FAILED (%s)' % (len(bad), ', '.join(bad)))
          + (' (passed on its own: %s)' % ', '.join(flaky) if flaky else ''))
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
