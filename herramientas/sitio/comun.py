# -*- coding: utf-8 -*-
"""Lo que comparten la aplicación de GitHub Pages (construir_sitio.py) y las páginas
estáticas (paginas.py): de dónde sale cada imagen y a qué tamaño.

Las dos piden las MISMAS miniaturas de Commons (1280 px en cuadrículas, 1920 px en grande),
así que lo que el navegador ya descargó en una sirve en la otra."""
import io, json, os, re, shutil, subprocess, unicodedata, urllib.parse

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BUILD = os.path.join(RAIZ, "build")
SITIO = os.path.join(BUILD, "sitio")
URL_SITIO = "https://sebastiancordoba.github.io/biblioteca-visual/"
ENL = json.load(io.open(os.path.join(RAIZ, "herramientas", "artefacto", "datos", "enlaces.json"),
                        encoding="utf-8"))
REJILLA, VISOR, LADO_PROPIO = 1280, 1920, 2560


def es_tiff(lk):
    return lk["original"].lower().endswith((".tif", ".tiff"))


def miniatura(lk, ancho):
    """URL de la miniatura de Commons a `ancho` px, o el original si no es más grande.
    Commons da error si se pide una miniatura mayor que el archivo."""
    if lk["w"] <= ancho and not es_tiff(lk):
        return lk["original"]
    base, nombre = lk["original"].rsplit("/", 1)
    # thumb/5/5b/<nombre>/1280px-<nombre>: el nombre va dos veces. Salvo si pasa de 160
    # bytes: entonces MediaWiki llama a la miniatura «1280px-thumbnail.<ext>». La otra forma
    # también responde hoy, pero no es la que da la API y no conviene depender de ella.
    # herramientas/sitio/verificar_miniaturas.py compara todas contra la API.
    real = urllib.parse.unquote(nombre)
    final = ("thumbnail." + real.rsplit(".", 1)[1]) if len(real.encode("utf-8")) > 160 else nombre
    # Un TIFF no lo muestra ningún navegador: Commons lo sirve convertido a JPEG con este nombre.
    if es_tiff(lk):
        # y si además el nombre pasa de 160 bytes, «thumbnail.tif»: lossy-page1-1920px-thumbnail.tif.jpg
        final = (f"lossy-page1-{ancho}px-thumbnail.{real.rsplit('.', 1)[1]}.jpg" if len(real.encode("utf-8")) > 160
                 else f"lossy-page1-{ancho}px-{nombre}.jpg")
        return (base.replace("/wikipedia/commons/", "/wikipedia/commons/thumb/", 1) + f"/{nombre}/{final}")
    return (base.replace("/wikipedia/commons/", "/wikipedia/commons/thumb/", 1)
            + f"/{nombre}/{ancho}px-{final}")


def ascii_(s):
    return unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode()


def medidas(ruta):
    s = subprocess.run(["sips", "-g", "pixelWidth", "-g", "pixelHeight", ruta], capture_output=True, text=True).stdout
    return [int(n) for n in re.findall(r"pixel(?:Width|Height): (\d+)", s)] or [10 ** 6]


def propia(rel):
    """Imagen que no está en Commons: se sirve como archivo del sitio. Devuelve su ruta
    relativa a la raíz del sitio y la crea si falta. Los retratos se copian tal cual (ya
    son de 640 px); las obras, en copia reducida: la colección en disco no se toca."""
    rel = rel[2:] if rel.startswith("./") else rel
    # Los retratos van a retratos/, NO a Autores/: en el Mac «Autores» y «autores» (las
    # páginas de autor) son la misma carpeta, git lo subió todo como Autores/ y en GitHub,
    # que distingue mayúsculas, /autores/behzad/ daba 404.
    destino = ("retratos/" + rel.split("/", 1)[1]) if rel.startswith("Autores/") \
        else "img/" + ascii_(rel.replace("/", "__"))
    dst = os.path.join(SITIO, destino)
    if not os.path.exists(dst):
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        # sips -Z también AGRANDA: una imagen que ya cabe en LADO_PROPIO se copia tal cual.
        if rel.startswith("Autores/") or max(medidas(os.path.join(RAIZ, rel))) <= LADO_PROPIO:
            shutil.copyfile(os.path.join(RAIZ, rel), dst)
        else:
            subprocess.run(["sips", "-Z", str(LADO_PROPIO), "-s", "format", "jpeg",
                            "-s", "formatOptions", "85", os.path.join(RAIZ, rel), "--out", dst],
                           check=True, capture_output=True)
    return destino


def imagen(rel, ancho=REJILLA):
    """(url, es_propia). La url es absoluta si viene de Commons y relativa a la raíz del
    sitio si es un archivo propio."""
    rel = rel[2:] if rel.startswith("./") else rel
    lk = ENL.get(rel)
    if lk:
        return miniatura(lk, ancho), False
    return propia(rel), True
