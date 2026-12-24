# -*- coding: utf-8 -*-
"""Fecha de alta de cada obra: cuándo entró en la colección.

La portada ordena «Todas las obras» por ella, las más nuevas primero. No se escribe a mano:
es la fecha del primer commit cuyo index.html trae la obra («./<Carpeta>/NN_…»), y una obra
que todavía no está en el historial recibe el momento en que inject.py la ve por primera vez.
Lo ya averiguado se guarda en artefacto/datos/fechas_alta.json (UTC), por «libro:número», y no
se recalcula: construir no depende de tener el historial completo.

inject.py la llama solo. Para rehacer el registro entero desde git: --rehacer
"""
import io, json, os, re, subprocess, sys
from datetime import datetime, timezone

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RUTA = os.path.join(RAIZ, "herramientas", "artefacto", "datos", "fechas_alta.json")
SRC = re.compile(r'"\./([^/"]+)/(\d+)_[^"]*"')


def _git(*args):
    r = subprocess.run(["git", "-C", RAIZ, *args], capture_output=True)
    return r.stdout.decode("utf-8", "replace") if r.returncode == 0 else ""


def _iso(segundos):
    return datetime.fromtimestamp(segundos, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def del_historial():
    """(carpeta, número) -> fecha del primer commit que publica la obra en index.html."""
    vistas = {}
    for linea in _git("log", "--reverse", "--format=%H %at", "--", "index.html").splitlines():
        commit, t = linea.split()
        for clave in set(SRC.findall(_git("show", f"{commit}:index.html"))):
            vistas.setdefault(clave, _iso(int(t)))
    return vistas


def fechas(obras, rehacer=False):
    """obras: [(libro, carpeta, número)]. Devuelve {«libro:número»: fecha} y guarda las nuevas."""
    reg = {}
    if os.path.exists(RUTA) and not rehacer:
        reg = json.load(io.open(RUTA, encoding="utf-8"))
    faltan = [o for o in obras if f"{o[0]}:{o[2]}" not in reg]
    if faltan:
        historial, ahora = del_historial(), _iso(datetime.now(timezone.utc).timestamp())
        for libro, carpeta, num in faltan:
            reg[f"{libro}:{num}"] = historial.get((carpeta, num), ahora)
        with io.open(RUTA, "w", encoding="utf-8") as f:
            json.dump(reg, f, ensure_ascii=False, indent=1, sort_keys=True)
            f.write("\n")
        print(f"fechas de alta: {len(faltan)} nuevas")
    return reg


if __name__ == "__main__":
    sys.path.insert(0, os.path.join(RAIZ, "herramientas"))
    from libros import todos
    obras = [(l["id"], l["carpeta"], re.match(r"\d+", e["files"][0]).group(0)) for l, es in todos() for e in es]
    r = fechas(obras, rehacer="--rehacer" in sys.argv)
    dias = {}
    for k in r: dias[r[k][:10]] = dias.get(r[k][:10], 0) + 1
    print(len(r), "obras;", ", ".join(f"{d}: {n}" for d, n in sorted(dias.items())))
