# Makes the built-in STIX Two fonts (deps-src/stix-two/*.woff2) from the full fonts (SIL Open Font License 1.1):
# STIX Two Math for formulas on the sheet, STIX Two Text (regular, italic) for the typeset editor (MathLive), so both
# draw formulas in the same letters on every computer. Kept to Latin, Greek and the mathematical signs.
#   pip install fonttools brotli; python3 tools/mkstix.py STIXTwoMath-Regular.ttf STIXTwoText-Regular.ttf STIXTwoText-Italic.ttf
import sys, subprocess, os
RANGES = ('U+0000-024F,U+02B0-02FF,U+0300-036F,U+0370-03FF,U+1E00-1EFF,U+2000-206F,U+2070-209F,U+20A0-20CF,U+20D0-20FF,'
          'U+2100-214F,U+2150-218F,U+2190-21FF,U+2200-22FF,U+2300-23FF,U+2460-24FF,U+2500-257F,U+25A0-25FF,U+2600-26FF,'
          'U+27C0-27EF,U+27F0-27FF,U+2900-297F,U+2980-29FF,U+2A00-2AFF,U+2B00-2BFF,U+1D400-1D7FF')
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'deps-src', 'stix-two')
for src, name in zip(sys.argv[1:4], ('STIXTwoMath-Regular', 'STIXTwoText-Regular', 'STIXTwoText-Italic')):
    subprocess.check_call(['pyftsubset', src, '--unicodes=' + RANGES, '--layout-features=*', '--flavor=woff2',
                           '--no-hinting', '--desubroutinize', '--output-file=' + os.path.join(out, name + '.woff2')])
    print(name, os.path.getsize(os.path.join(out, name + '.woff2')))
