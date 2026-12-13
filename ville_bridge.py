"""Pont local entre la Ville 3D des agents (sur claude.ai) et ce PC.
Lance :  python ville_bridge.py
Puis, dans la ville, bouton « Se connecter au PC ».
- GET  /health            -> { ok: true }
- GET  /projects          -> [ { name, statut, one } ]  (lus depuis SecondBrain)
- GET  /status?id=CALL_ID -> statut d'un appel Bland
- POST /call  { number, task, first, go }  -> simulation, ou vrai appel si go=true
- POST /project/status { name, statut }     -> ecrit le vrai statut du projet dans le vault
N'ecoute que sur 127.0.0.1 (ta machine uniquement). La cle Bland reste dans .env, jamais exposee.
"""
import json, re, subprocess, sys
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse, parse_qs

HERE = Path(__file__).resolve().parent
CALL = HERE / "call.py"
VAULT = Path.home() / "SecondBrain" / "01 - Projets"
PORT = 8777
ALLOW_ORIGINS = ("https://claude.ai", "https://www.claude.ai")
# Statuts autorises a l'ecriture (liste blanche : aucune autre valeur n'est ecrite dans le vault)
ALLOWED_STATUTS = ("actif", "en pause", "en reflexion", "termine", "archive")


def read_projects():
    out = []
    if not VAULT.exists():
        return out
    for f in sorted(VAULT.glob("*.md")):
        if f.stem.lower() == "projets":
            continue
        txt = f.read_text(encoding="utf-8", errors="ignore")
        m = re.search(r"^statut:\s*(.+)$", txt, re.M)
        statut = (m.group(1).strip() if m else "?")
        o = re.search(r"^> En une phrase[^:]*:\s*(.+)$", txt, re.M)
        one = (o.group(1).strip() if o else "")
        out.append({"name": f.stem, "statut": statut, "one": one[:160]})
    return out


def find_note(name):
    """Retourne le fichier .md dont le nom (stem) correspond exactement, sans jamais
    construire un chemin a partir de l'entree : on ne balaye que les notes du vault."""
    if not name or not VAULT.exists():
        return None
    want = str(name).strip().lower()
    for f in VAULT.glob("*.md"):
        if f.stem.lower() == want:
            return f
    return None


def write_status(name, statut):
    statut = (statut or "").strip().lower()
    if statut not in ALLOWED_STATUTS:
        return {"ok": False, "error": "statut non autorise : " + statut}
    f = find_note(name)
    if not f:
        return {"ok": False, "error": "projet introuvable : " + str(name)}
    txt = f.read_text(encoding="utf-8", errors="ignore")
    m = re.search(r"^statut:\s*(.+)$", txt, re.M)
    old = (m.group(1).strip() if m else "?")
    if m:
        new = txt[:m.start()] + "statut: " + statut + txt[m.end():]
    elif txt.startswith("---"):
        # insere la ligne statut dans le front matter YAML existant
        new = re.sub(r"^---\n", "---\nstatut: " + statut + "\n", txt, count=1)
    else:
        new = "statut: " + statut + "\n" + txt
    # journal : trace horodatee depuis la ville
    stamp = datetime.now().strftime("%Y-%m-%d %H:%M")
    new = new.rstrip() + "\n\n> " + stamp + " — statut change depuis la Ville des agents : " + old + " -> " + statut + "\n"
    f.write_text(new, encoding="utf-8")
    return {"ok": True, "name": f.stem, "old": old, "statut": statut}


def run_call(number, task, first, go):
    if not number or not task:
        return {"ok": False, "error": "number et task requis"}
    cmd = [sys.executable, str(CALL), str(number), str(task)]
    if first:
        cmd += ["--first", str(first)]
    if go:
        cmd += ["--go"]
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=60)
        return {"ok": r.returncode == 0, "go": bool(go), "output": (r.stdout or r.stderr)[:4000]}
    except Exception as e:
        return {"ok": False, "error": str(e)}


def run_status(call_id):
    try:
        r = subprocess.run([sys.executable, str(CALL), "--status", str(call_id)],
                           capture_output=True, text=True, timeout=30)
        return {"ok": r.returncode == 0, "output": (r.stdout or r.stderr)[:4000]}
    except Exception as e:
        return {"ok": False, "error": str(e)}


class H(BaseHTTPRequestHandler):
    def _cors(self):
        origin = self.headers.get("Origin", "")
        self.send_header("Access-Control-Allow-Origin", origin if origin in ALLOW_ORIGINS else "https://claude.ai")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "content-type")
        self.send_header("Access-Control-Allow-Private-Network", "true")
        self.send_header("Vary", "Origin")

    def _send(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self._cors()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self):
        u = urlparse(self.path)
        if u.path == "/health":
            self._send(200, {"ok": True, "name": "ville-bridge", "projects_dir": str(VAULT)})
        elif u.path == "/projects":
            self._send(200, {"ok": True, "projects": read_projects()})
        elif u.path == "/status":
            cid = (parse_qs(u.query).get("id") or [""])[0]
            self._send(200, run_status(cid))
        else:
            self._send(404, {"ok": False, "error": "route inconnue"})

    def _body(self):
        try:
            n = int(self.headers.get("Content-Length", 0))
            return json.loads(self.rfile.read(n) or b"{}")
        except Exception:
            return {}

    def do_POST(self):
        u = urlparse(self.path)
        if u.path == "/call":
            data = self._body()
            self._send(200, run_call(data.get("number"), data.get("task"), data.get("first"), bool(data.get("go"))))
        elif u.path == "/project/status":
            data = self._body()
            self._send(200, write_status(data.get("name"), data.get("statut")))
        else:
            self._send(404, {"ok": False, "error": "route inconnue"})

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    print(f"Pont de la ville sur http://127.0.0.1:{PORT}  (Ctrl+C pour arreter)")
    print(f"Projets lus/ecrits dans : {VAULT}")
    ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever()
