# Turns this checkout into a "CalcGineer Dev" build that installs beside the normal CalcGineer:
# another name, app id, install folder, Start-menu entry and data folder (%APPDATA%\CalcGineer Dev), no .cgcl association (sheets
# stay with the normal program; .cgfl libraries open in Dev too), and a prerelease version <version>-dev.<n>, so it updates
# from the dev builds (GitHub prereleases) and the normal program never sees them.
#   python3 ci/make-dev.py <n>          (run before build.py)
import json, os, sys
n = sys.argv[1] if len(sys.argv) > 1 else '0'
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'electron', 'package.json')
d = json.load(open(p, encoding='utf-8'))
base = d['version'].split('-')[0]
d['version'] = '%s-dev.%s' % (base, n)
d['name'] = 'calcgineer-dev'
d['productName'] = 'CalcGineer Dev'
b = d['build']
b['appId'] = 'fi.calcgineer.dev'
b['productName'] = 'CalcGineer Dev'
# only formula and sketch libraries (.cgfl, .cgsl), so they can be tried from the Dev program; sheets stay with the normal one
b['fileAssociations'] = [x for x in b.get('fileAssociations', []) if x.get('ext') in ('cgfl', 'cgsl')]
b['win']['target'] = ['nsis']
b['nsis']['artifactName'] = 'CalcGineer-Dev-Setup-${version}.${ext}'
b['nsis']['shortcutName'] = 'CalcGineer Dev'
b.setdefault('linux', {})['executableName'] = 'calcgineer-dev'
b['appImage'] = {'artifactName': 'CalcGineer-Dev-${version}-x86_64.${ext}'}
# its update files are dev.yml / dev-linux.yml (the normal program reads latest.yml)
for pub in b.get('publish') or []: pub['channel'] = 'dev'
json.dump(d, open(p, 'w', encoding='utf-8'), indent=2, ensure_ascii=False)
print(d['version'])
