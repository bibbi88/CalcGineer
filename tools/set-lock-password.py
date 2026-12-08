# Sets the teachers' password (Settings → Exam files and copies of CalcGineer) in src/app.html.
# Only a salted hash is stored (SHA-256, LOCK_ROUNDS rounds), never the password itself.
#   python3 tools/set-lock-password.py            (asks for the password)
import getpass, hashlib, os, re, secrets, sys
ROUNDS = 100000
def lock_hash(pw, salt, rounds=ROUNDS):
    h = hashlib.sha256((salt + pw).encode('utf-8')).digest()
    for _ in range(rounds - 1): h = hashlib.sha256(h).digest()
    return h.hex()
if __name__ == '__main__':
    pw = sys.argv[1] if len(sys.argv) > 1 else getpass.getpass('New password: ')
    if len(pw) < 8: sys.exit('Use at least 8 characters.')
    salt = secrets.token_hex(16)
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'app.html')
    s = open(p, encoding='utf-8').read()
    s, n = re.subn(r"const LOCK = \{[^}]*\};", "const LOCK = { salt: '%s', rounds: %d, hash: '%s' };" % (salt, ROUNDS, lock_hash(pw, salt)), s)
    if n != 1: sys.exit('LOCK not found in src/app.html')
    open(p, 'w', encoding='utf-8').write(s)
    print('Password set. Build again (python3 build.py).')
