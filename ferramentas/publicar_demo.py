"""Gera a versão de demonstração, que abre por um endereço sem servidor (GitHub Pages).

Uso:  python ferramentas/publicar_demo.py [pasta de saída]
O portal verdadeiro não muda. Aqui o mesmo servidor corre no navegador de quem visita, com dados de exemplo.
"""
import hashlib
import io
import json
import os
import re
import shutil
import sys
import tempfile
import zipfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
BASE = "/portal-municipe-belas"
SITIO = "https://nielsloguer-png.github.io" + BASE
SAIDA = Path(sys.argv[1] if len(sys.argv) > 1 else RAIZ / "site").resolve()
TITULO = "Portal de Belas: proposta em demonstração"
RESUMO = "Serviços, juventude e o dia-a-dia dos bairros de Belas, Luanda. Demonstração, não é o site oficial."

temporaria = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
os.environ["PORTAL_DADOS"] = temporaria.name
sys.path.insert(0, str(RAIZ))
from app.base import preparar  # noqa: E402
from app.portal import aplicacao  # noqa: E402

preparar()


def api(caminho):
    r = []
    saida = b"".join(aplicacao({"REQUEST_METHOD": "GET", "PATH_INFO": caminho, "wsgi.input": io.BytesIO(b"")}, lambda e, c: r.append(e)))
    assert r[0].startswith("200"), (caminho, r)
    return saida


def zipar():
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w", zipfile.ZIP_DEFLATED) as z:
        for f in sorted([*(RAIZ / "app").glob("*.py"), RAIZ / "app/esquema.sql", *(RAIZ / "municipios").rglob("*.json")]):
            z.writestr(zipfile.ZipInfo(f.relative_to(RAIZ).as_posix(), (2026, 1, 1, 0, 0, 0)), f.read_bytes(), zipfile.ZIP_DEFLATED)
    return b.getvalue()


def trocar(s, pares, nome):
    for a, b in pares:
        assert a in s, f"{nome}: já não existe «{a[:70]}»"
        s = s.replace(a, b)
    return s


for velho in SAIDA.iterdir() if SAIDA.exists() else ():
    if velho.name not in (".git", "v"):
        shutil.rmtree(velho) if velho.is_dir() else velho.unlink()
shutil.copytree(RAIZ / "publico", SAIDA, dirs_exist_ok=True, ignore=lambda d, _: ("js", "estilo.css") if Path(d) == RAIZ / "publico" else ())
pacote = zipar()
VERSAO = hashlib.sha256(pacote + b"".join(f.read_bytes() for f in sorted((RAIZ / "ferramentas/demo").iterdir()))
                        + b"".join(f.read_bytes() for f in [*sorted((RAIZ / "publico/js").iterdir()), RAIZ / "publico/estilo.css", Path(__file__)])).hexdigest()[:10]
# Cada versão vive na sua pasta e as duas anteriores ficam: quem tem a página antiga em memória não mistura ficheiros.
(SAIDA / "v").mkdir(exist_ok=True)
for antiga in sorted((SAIDA / "v").iterdir(), key=lambda d: d.stat().st_mtime)[:-2]:
    shutil.rmtree(antiga)
codigo, demo = SAIDA / "v" / VERSAO, SAIDA / "v" / VERSAO / "demo"
shutil.rmtree(codigo, ignore_errors=True)
shutil.copytree(RAIZ / "publico/js", codigo / "js")
demo.mkdir()
(demo / "servidor.zip").write_bytes(pacote)
for nome in ("inicio", "publico"):
    (demo / f"{nome}.json").write_bytes(api("/api/" + nome))
for nome in ("servidor.js", "demo.js"):
    (demo / nome).write_text((RAIZ / "ferramentas/demo" / nome).read_text("utf-8").replace("@BASE@", BASE).replace("@VERSAO@", VERSAO), "utf-8")

# ---------- O site passa a viver dentro de uma pasta, e não na raiz do endereço ----------
CAMINHO = f"(location.pathname.startsWith('{BASE}') ? location.pathname.slice({len(BASE)}) || '/' : location.pathname)"
TROCAS = {
    "nucleo.js": [
        ("valor(v[i]) : '')", "valor(daBase(x, v[i])) : '')"),
        ("export const html = ", f"const daBase = (antes, v) => typeof v === 'string' && v[0] === '/' && v[1] !== '/' && !v.startsWith('{BASE}/') && /(?:href|src|poster)=\"$/.test(antes) ? '{BASE}' + v : v;\nexport const html = "),
        ("await fetch('/api' + caminho, op)", "await window.demoPedir('/api' + caminho, op)"),
        ("ir = u => { history.pushState(null, '', u);", f"ir = u => {{ history.pushState(null, '', u[0] === '/' && !u.startsWith('{BASE}/') ? '{BASE}' + u : u);"),
    ],
    "principal.js": [
        ("location.pathname", CAMINHO), ("a.pathname", f"a.pathname.slice({len(BASE)})"),
        ("| ${estado.municipio.nome}`", "| Demonstração do portal de ${estado.municipio.nome}`"),
    ],
    "gestao.js": [("location.pathname", CAMINHO)],
    "conta.js": [("${location.origin}/verificar", "${location.origin}" + BASE + "/verificar"), ("${location.host}/verificar", "${location.host}" + BASE + "/verificar")],
    "publico.js": [("fetch('/creditos.json')", f"fetch('{BASE}/creditos.json')")],
}
for f in (codigo / "js").glob("*.js"):
    s = trocar(f.read_text("utf-8"), TROCAS.get(f.name, ()), f.name)
    s = re.sub(r"""(?<!startsWith\()(['"`( ])/(img|video|mapa|lib|letras)/""", rf"\1{BASE}/\2/", s)
    s = re.sub(r'(href|src)="/(?!/|portal-)', rf'\1="{BASE}/', s)
    f.write_text(s, "utf-8")
(codigo / "estilo.css").write_text((RAIZ / "publico/estilo.css").read_text("utf-8").replace("url(/letras/", f"url({BASE}/letras/") + (RAIZ / "ferramentas/demo/demo.css").read_text("utf-8"), "utf-8")
p = SAIDA / "portal.webmanifest"
p.write_text(trocar(p.read_text("utf-8"), [('"start_url": "/"', f'"start_url": "{BASE}/"'), ('"/img/', f'"{BASE}/img/'), ('"Portal de Belas"', f'"{TITULO}"')], p.name), "utf-8")

pagina = (SAIDA / "index.html").read_text("utf-8")
pagina = re.sub(r'(href|src)="/', rf'\1="{BASE}/', pagina)
pagina = trocar(pagina, [
    ("<title>Belas</title>", f"<title>{TITULO}</title>"),
    ("Serviços, juventude, água e luz no bairro, notícias e turismo do município de Belas, em Luanda.", RESUMO),
    ("/estilo.css", f"/v/{VERSAO}/estilo.css"), ("/js/principal.js", f"/v/{VERSAO}/js/principal.js"),
    ('<link rel="icon"', f'<meta name="robots" content="noindex">\n<meta property="og:title" content="{TITULO}">\n<meta property="og:description" content="{RESUMO}">\n'
     f'<meta property="og:image" content="{SITIO}/img/partilha.jpg">\n<meta property="og:type" content="website">\n<link rel="icon"'),
    ('<script type="module"', f'<script src="{BASE}/v/{VERSAO}/demo/demo.js"></script>\n<script type="module"'),
], "index.html")
publico = json.loads((demo / "publico.json").read_text("utf-8"))
rotas = re.findall(r"\['(/[\w-]+)', '", (RAIZ / "publico/js/principal.js").read_text("utf-8")) + ["/entrar", "/registar", "/conta", "/gestao", "/talentos/novo", "/privacidade", "/creditos", "/en"]
rotas += [f"/{n}/{x['id']}" for n, t in (("noticia", "noticias"), ("local", "locais"), ("servico", "servicos")) for x in publico[t]]
for r in rotas:
    d = SAIDA / r.strip("/")
    d.mkdir(parents=True, exist_ok=True)
    (d / "index.html").write_text(pagina, "utf-8")
for nome in ("index.html", "404.html"):
    (SAIDA / nome).write_text(pagina, "utf-8")
(SAIDA / ".nojekyll").touch()

restos = [f"{f.name}: {m}" for f in (codigo / "js").glob("*.js") for m in re.findall(r"""(?:href|src)="/(?!portal-).{0,30}|fetch\('/(?!portal-).{0,20}""", f.read_text("utf-8"))]
assert not restos, restos
print(f"Demonstração {VERSAO} em {SAIDA}: {len(rotas) + 2} páginas")
