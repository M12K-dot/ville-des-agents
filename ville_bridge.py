"""Pont local entre la Ville 3D des agents (sur claude.ai) et ce PC.
Lance :  python ville_bridge.py
Puis, dans la ville, bouton « Se connecter au PC ».

Lecture :
- GET  /health                 -> { ok: true }
- GET  /projects               -> [ { name, statut, one } ]      (vault SecondBrain)
- GET  /project/detail?name=   -> { statut, one, chemin, todos[], journal[] }
- GET  /proc                   -> état de chaque projet pilotable (service / web / aucun)
- GET  /status?id=CALL_ID      -> statut d'un appel Bland

Écriture (toujours réversible, liste blanche) :
- POST /project/status { name, statut }  -> écrit le statut du projet dans le vault
- POST /project/task   { name, task }    -> ajoute une tâche « à faire » dans la note du projet
- POST /proc           { id, action }    -> démarre / arrête un service local connu (liste blanche)
- POST /call           { number, task, first, go } -> appel Bland (go=true = vrai appel)

N'écoute QUE sur 127.0.0.1 (ta machine). Aucune commande n'est reçue de la page : la page envoie
seulement un identifiant de projet ; le pont le fait correspondre à une commande FIXE de la liste
blanche ci-dessous. La clé Bland reste dans .env, jamais exposée.
"""
import json, re, socket, subprocess, sys
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse, parse_qs

HERE = Path(__file__).resolve().parent
CALL = HERE / "call.py"
HOME = Path.home()
VAULT = HOME / "SecondBrain" / "01 - Projets"
PORT = 8777
ALLOW_ORIGINS = ("https://claude.ai", "https://www.claude.ai")
IS_WIN = sys.platform.startswith("win")

# Statuts autorises a l'ecriture (liste blanche)
ALLOWED_STATUTS = ("actif", "en pause", "en reflexion", "termine", "archive")

# Services/sites connus, par identifiant de la ville. AUCUNE commande ne vient de la page :
# la page envoie seulement l'id, le pont lit la commande FIXE ici.
#   kind "service" : app locale qu'on peut demarrer/arreter (cmd fixe + port verifiable)
#   kind "web"     : deja en ligne (Vercel) -> on l'ouvre, rien a lancer en local
PROC = {
    "tiktok": {"kind": "service", "cwd": str(HOME / "Videos" / "tiktok_webapp"), "cmd": "python main.py", "port": 8000, "label": "TikTok AutoPoster"},
    "book":   {"kind": "service", "cwd": str(HOME / "bookautomator"), "cmd": "npm run dev", "port": 3001, "label": "bookautomator"},
    "nova":   {"kind": "service", "cwd": str(HOME / "wabot"), "cmd": "python panel.py", "port": 8080, "label": "NOVA (panneau) — démarrage parfois instable", "beta": True},
    "prepa":  {"kind": "web", "url": "https://prepa-cm.vercel.app", "label": "Prépa CM"},
    "parle":  {"kind": "web", "url": "https://parle-web-beta.vercel.app", "label": "Parlé"},
    "skills": {"kind": "web", "url": "https://skillshub-gamma.vercel.app", "label": "Skills Hub"},
}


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
    """Fichier .md dont le stem correspond exactement : on ne construit jamais un chemin
    depuis l'entree, on ne balaye que les notes du vault."""
    if not name or not VAULT.exists():
        return None
    want = str(name).strip().lower()
    for f in VAULT.glob("*.md"):
        if f.stem.lower() == want:
            return f
    return None


def project_detail(name):
    f = find_note(name)
    if not f:
        return {"ok": False, "error": "projet introuvable : " + str(name)}
    txt = f.read_text(encoding="utf-8", errors="ignore")
    g = lambda pat: (re.search(pat, txt, re.M).group(1).strip() if re.search(pat, txt, re.M) else "")
    todos = re.findall(r"^- \[ \] (.+)$", txt, re.M)[:8]
    journal = re.findall(r"^- (20\d\d-\d\d-\d\d.*)$", txt, re.M)[-4:]
    return {"ok": True, "name": f.stem, "statut": g(r"^statut:\s*(.+)$"),
            "one": g(r"^> En une phrase[^:]*:\s*(.+)$"), "chemin": g(r"^chemin:\s*'?([^'\n]+)'?$"),
            "todos": todos, "journal": journal}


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
        new = re.sub(r"^---\n", "---\nstatut: " + statut + "\n", txt, count=1)
    else:
        new = "statut: " + statut + "\n" + txt
    stamp = datetime.now().strftime("%Y-%m-%d %H:%M")
    new = new.rstrip() + "\n\n> " + stamp + " — statut change depuis la Ville des agents : " + old + " -> " + statut + "\n"
    f.write_text(new, encoding="utf-8")
    return {"ok": True, "name": f.stem, "old": old, "statut": statut}


def write_task(name, task):
    task = re.sub(r"\s+", " ", str(task or "")).strip()
    if not task:
        return {"ok": False, "error": "tache vide"}
    if len(task) > 300:
        task = task[:300]
    f = find_note(name)
    if not f:
        return {"ok": False, "error": "projet introuvable : " + str(name)}
    txt = f.read_text(encoding="utf-8", errors="ignore")
    stamp = datetime.now().strftime("%Y-%m-%d %H:%M")
    line = "- [ ] " + task + "  _(ajouté depuis la Ville le " + stamp + ")_"
    m = re.search(r"^##+\s*Prochaines actions\s*$", txt, re.M)
    if m:
        # insere juste apres le titre de la section
        i = txt.index("\n", m.end()) + 1 if "\n" in txt[m.end():] else len(txt)
        new = txt[:i] + line + "\n" + txt[i:]
    else:
        new = txt.rstrip() + "\n\n## Prochaines actions\n" + line + "\n"
    f.write_text(new, encoding="utf-8")
    return {"ok": True, "name": f.stem, "task": task}


def port_open(p):
    if not p:
        return False
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    s.settimeout(0.35)
    try:
        s.connect(("127.0.0.1", int(p)))
        return True
    except Exception:
        return False
    finally:
        s.close()


def proc_list():
    out = []
    for pid, p in PROC.items():
        row = {"id": pid, "kind": p["kind"], "label": p.get("label", pid), "beta": bool(p.get("beta"))}
        if p["kind"] == "service":
            row["port"] = p["port"]
            row["running"] = port_open(p["port"])
            row["cwd_ok"] = Path(p["cwd"]).exists()
        else:
            row["url"] = p.get("url", "")
        out.append(row)
    return {"ok": True, "procs": out}


def pids_on_port(p):
    try:
        r = subprocess.run("netstat -ano -p tcp" if IS_WIN else "lsof -ti tcp:%d" % int(p),
                           shell=True, capture_output=True, text=True, timeout=15)
    except Exception:
        return []
    pids = set()
    if IS_WIN:
        for ln in r.stdout.splitlines():
            if (":" + str(p)) in ln and "LISTENING" in ln:
                parts = ln.split()
                if parts and parts[-1].isdigit():
                    pids.add(parts[-1])
    else:
        pids = {x for x in r.stdout.split() if x.isdigit()}
    return list(pids)


def proc_action(pid, action):
    p = PROC.get(pid)
    if not p or p["kind"] != "service":
        return {"ok": False, "error": "service inconnu ou non lancable : " + str(pid)}
    if action == "start":
        if not Path(p["cwd"]).exists():
            return {"ok": False, "error": "dossier introuvable : " + p["cwd"]}
        if port_open(p["port"]):
            return {"ok": True, "already": True, "running": True, "msg": "déjà démarré"}
        try:
            flags = 0
            if IS_WIN:
                flags = 0x00000008 | 0x00000200  # DETACHED_PROCESS | CREATE_NEW_PROCESS_GROUP
            subprocess.Popen(p["cmd"], cwd=p["cwd"], shell=True, creationflags=flags,
                             stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                             close_fds=not IS_WIN)
            return {"ok": True, "started": True, "running": False, "msg": "lancé, patiente quelques secondes"}
        except Exception as e:
            return {"ok": False, "error": str(e)}
    if action == "stop":
        killed = []
        for k in pids_on_port(p["port"]):
            try:
                if IS_WIN:
                    subprocess.run("taskkill /F /T /PID " + k, shell=True, capture_output=True, timeout=15)
                else:
                    subprocess.run("kill -9 " + k, shell=True, capture_output=True, timeout=15)
                killed.append(k)
            except Exception:
                pass
        return {"ok": True, "stopped": True, "running": port_open(p["port"]), "killed": killed}
    return {"ok": False, "error": "action inconnue : " + str(action)}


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
        q = parse_qs(u.query)
        if u.path == "/health":
            self._send(200, {"ok": True, "name": "ville-bridge", "projects_dir": str(VAULT)})
        elif u.path == "/projects":
            self._send(200, {"ok": True, "projects": read_projects()})
        elif u.path == "/project/detail":
            self._send(200, project_detail((q.get("name") or [""])[0]))
        elif u.path == "/proc":
            self._send(200, proc_list())
        elif u.path == "/status":
            self._send(200, run_status((q.get("id") or [""])[0]))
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
        d = self._body()
        if u.path == "/call":
            self._send(200, run_call(d.get("number"), d.get("task"), d.get("first"), bool(d.get("go"))))
        elif u.path == "/project/status":
            self._send(200, write_status(d.get("name"), d.get("statut")))
        elif u.path == "/project/task":
            self._send(200, write_task(d.get("name"), d.get("task")))
        elif u.path == "/proc":
            self._send(200, proc_action(d.get("id"), d.get("action")))
        else:
            self._send(404, {"ok": False, "error": "route inconnue"})

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    print(f"Pont de la ville sur http://127.0.0.1:{PORT}  (Ctrl+C pour arreter)")
    print(f"Projets lus/ecrits dans : {VAULT}")
    print(f"Services pilotables : {', '.join(k for k, v in PROC.items() if v['kind'] == 'service')}")
    ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever()
