"""Peças do servidor: rotas, validação, permissões e entrega de ficheiros."""
import gzip
import json
import re
import secrets
import time
from collections import defaultdict, deque
from http.cookies import SimpleCookie
from urllib.parse import parse_qs

from .base import ANEXOS, FOTOS, RAIZ, agora, ligar, novo_codigo, resumo_chave

PUBLICO = RAIZ / "publico"
TIPOS = {".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
         ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".mp4": "video/mp4",
         ".json": "application/json", ".webmanifest": "application/manifest+json", ".pdf": "application/pdf", ".woff2": "font/woff2", ".bin": "application/octet-stream"}
MAX_CORPO = 6 * 1024 * 1024
EQUIPA = ("tecnico", "admin")

SEGURANCA = [
    ("X-Content-Type-Options", "nosniff"), ("X-Frame-Options", "DENY"),
    ("Referrer-Policy", "strict-origin-when-cross-origin"),
    ("Content-Security-Policy",
     "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
     "img-src 'self' data: blob: https://tile.openstreetmap.org; connect-src 'self' https://api.open-meteo.com; object-src 'none'; base-uri 'self'; "
     "form-action 'self'; frame-ancestors 'none'"),
]


class Erro(Exception):
    def __init__(self, estado, mensagem):
        super().__init__(mensagem)
        self.estado, self.mensagem = estado, mensagem


class Ficheiro:
    def __init__(self, dados, tipo, cabecalhos=(), estado=200):
        self.dados, self.tipo, self.cabecalhos, self.estado = dados, tipo, list(cabecalhos), estado


ROTAS = []


def rota(metodo, padrao, papeis=None):
    """papeis: None = aberta, "conta" = qualquer conta, ou uma lista de papéis."""
    def decorar(f):
        ROTAS.append((metodo, re.compile("^" + padrao + "$"), papeis, f))
        return f
    return decorar


class Pedido:
    def __init__(self, env):
        self.env = env
        self.metodo = env["REQUEST_METHOD"]
        self.caminho = env.get("PATH_INFO", "/").encode("latin-1").decode("utf-8", "replace")
        self.q = {k: v[0] for k, v in parse_qs(env.get("QUERY_STRING", "")).items()}
        self.ip = env.get("REMOTE_ADDR", "")
        self.cabecalhos = []
        self.con = None
        self.eu = None

    def corpo(self):
        try:
            n = int(self.env.get("CONTENT_LENGTH") or 0)
        except ValueError:
            n = 0
        if n > MAX_CORPO:
            raise Erro(413, "O ficheiro é demasiado grande. O limite é 5 MB.")
        return self.env["wsgi.input"].read(n) if n else b""

    def json(self):
        try:
            d = json.loads(self.corpo() or b"{}")
        except ValueError:
            raise Erro(400, "Pedido inválido.")
        if not isinstance(d, dict):
            raise Erro(400, "Pedido inválido.")
        return d

    def cookie(self, valor, segundos):
        seguro = "; Secure" if self.env.get("wsgi.url_scheme") == "https" else ""
        self.cabecalhos.append(("Set-Cookie", f"sessao={valor}; Path=/; HttpOnly; SameSite=Lax; Max-Age={segundos}{seguro}"))


TENTATIVAS = defaultdict(deque)


def limitar(p, nome, maximo, segundos, extra=""):
    fila, t = TENTATIVAS[(nome, p.ip, extra)], time.monotonic()
    while fila and fila[0] < t - segundos:
        fila.popleft()
    if len(fila) >= maximo:
        raise Erro(429, "Demasiadas tentativas. Espere alguns minutos e tente de novo.")
    fila.append(t)


def texto(d, nome, rotulo, maximo=300, obrigatorio=True):
    v = str(d.get(nome) or "").strip()
    if obrigatorio and not v:
        raise Erro(400, f"Preencha o campo: {rotulo}.")
    if len(v) > maximo:
        raise Erro(400, f"O campo «{rotulo}» é demasiado longo.")
    return v


def numero(v, rotulo):
    if v in (None, ""):
        return None
    try:
        n = float(str(v).replace(",", "."))
    except ValueError:
        raise Erro(400, f"O campo «{rotulo}» tem de ser um número.")
    if n != n or abs(n) > 1e12:
        raise Erro(400, f"O campo «{rotulo}» não é válido.")
    return n


def telefone(v):
    n = re.sub(r"\D", "", str(v or ""))
    if len(n) == 12 and n.startswith("244"):
        n = n[3:]
    if not re.fullmatch(r"9\d{8}", n):
        raise Erro(400, "Escreva um número de telefone angolano com 9 algarismos, por exemplo 923 000 000.")
    return n


def coordenadas(d):
    lat, lng = numero(d.get("lat"), "latitude"), numero(d.get("lng"), "longitude")
    if lat is None or lng is None:
        return None, None
    if not (-90 <= lat <= 90 and -180 <= lng <= 180):
        raise Erro(400, "A localização não é válida.")
    return lat, lng


def linhas(cur):
    return [dict(x) for x in cur.fetchall()]


def eu_publico(u):
    return u and {k: u[k] for k in ("id", "nome", "telefone", "email", "bi", "bairro", "papel", "departamento")}


def notificar(p, uid, texto_, url=""):
    if uid:
        p.con.execute("INSERT INTO notificacoes(utilizador_id,texto,url,criado) VALUES(?,?,?,?)", (uid, texto_, url, agora()))


def anotar(p, accao, alvo=""):
    """Registo de actividade da equipa: quem fez o quê e quando."""
    p.con.execute("INSERT INTO registo(autor,accao,alvo,criado) VALUES(?,?,?,?)", (p.eu["nome"], accao, str(alvo), agora()))


def tipo_real(dados):
    if dados.startswith(b"%PDF-"):
        return ".pdf"
    if dados.startswith(b"\xff\xd8\xff"):
        return ".jpg"
    if dados.startswith(b"\x89PNG\r\n\x1a\n"):
        return ".png"
    if dados[:4] == b"RIFF" and dados[8:12] == b"WEBP":
        return ".webp"
    return None


def guardar(dados, pasta, aceites, mensagem):
    """Guarda um ficheiro enviado, com nome novo, depois de confirmar pelo conteúdo que é do tipo certo."""
    ext = tipo_real(dados)
    if ext not in aceites:
        raise Erro(400, mensagem)
    nome = secrets.token_hex(16) + ext
    (pasta / nome).write_bytes(dados)
    return nome, TIPOS[ext]


# ---------- Servir ----------

COMPRIMIDOS = {}


def ficheiro_estatico(p):
    caminho = p.caminho
    base, rel = (FOTOS, caminho[7:]) if caminho.startswith("/fotos/") else (PUBLICO, caminho.lstrip("/"))
    alvo = (base / rel).resolve() if rel else base
    if not (alvo.is_relative_to(base.resolve()) and alvo.is_file()):
        if "." in caminho.rsplit("/", 1)[-1]:
            raise Erro(404, "Não encontrado.")
        alvo = PUBLICO / "index.html"
    ext, info = alvo.suffix.lower(), alvo.stat()
    marca = f'"{info.st_mtime_ns:x}-{info.st_size:x}"'
    cab = [("ETag", marca), ("Cache-Control", "no-cache" if ext in (".html", ".js", ".css", ".json", ".svg") else "public, max-age=86400")]
    if p.env.get("HTTP_IF_NONE_MATCH") == marca:
        return Ficheiro(b"", TIPOS.get(ext, "application/octet-stream"), cab, 304)
    # Os vídeos são pedidos aos bocados.
    m = re.fullmatch(r"bytes=(\d+)-(\d*)", p.env.get("HTTP_RANGE", ""))
    if m and int(m[1]) < info.st_size:
        ini, fim = int(m[1]), min(int(m[2] or info.st_size - 1), info.st_size - 1)
        with alvo.open("rb") as f:
            f.seek(ini)
            dados = f.read(fim - ini + 1)
        return Ficheiro(dados, TIPOS.get(ext, "application/octet-stream"),
                        cab + [("Accept-Ranges", "bytes"), ("Content-Range", f"bytes {ini}-{fim}/{info.st_size}")], 206)
    if ext in (".html", ".js", ".css", ".json", ".svg", ".bin") and "gzip" in p.env.get("HTTP_ACCEPT_ENCODING", ""):
        if COMPRIMIDOS.get(alvo, ("",))[0] != marca:
            COMPRIMIDOS[alvo] = (marca, gzip.compress(alvo.read_bytes(), 6))
        return Ficheiro(COMPRIMIDOS[alvo][1], TIPOS[ext], cab + [("Content-Encoding", "gzip"), ("Vary", "Accept-Encoding")])
    return Ficheiro(alvo.read_bytes(), TIPOS.get(ext, "application/octet-stream"), cab + [("Accept-Ranges", "bytes")])


def tratar(p):
    if not p.caminho.startswith("/api/"):
        if p.metodo not in ("GET", "HEAD"):
            raise Erro(405, "Método não permitido.")
        return ficheiro_estatico(p)
    # Este cabeçalho só pode vir das páginas do próprio portal: protege contra pedidos forjados noutros sites.
    if p.metodo != "GET" and p.env.get("HTTP_X_PORTAL") != "1":
        raise Erro(403, "Pedido recusado.")
    p.con = ligar()
    cookies = SimpleCookie(p.env.get("HTTP_COOKIE", ""))
    p.chave = resumo_chave(cookies["sessao"].value) if "sessao" in cookies and cookies["sessao"].value else None
    if p.chave:
        p.eu = p.con.execute("SELECT u.* FROM sessoes s JOIN utilizadores u ON u.id=s.utilizador_id WHERE s.chave=? AND s.expira>?",
                             (p.chave, agora())).fetchone()
    for metodo, padrao, papeis, f in ROTAS:
        m = padrao.match(p.caminho)
        if m and metodo == p.metodo:
            if papeis and not p.eu:
                raise Erro(401, "Entre na sua conta para continuar.")
            if papeis and papeis != "conta" and p.eu["papel"] not in papeis:
                raise Erro(403, "A sua conta não tem acesso a esta área.")
            r = f(p, *m.groups())
            p.con.commit()
            return r
    raise Erro(404, "Não encontrado.")


FRASES = {200: "OK", 206: "Partial Content", 304: "Not Modified", 400: "Bad Request", 401: "Unauthorized", 403: "Forbidden", 404: "Not Found", 405: "Method Not Allowed",
          409: "Conflict", 413: "Payload Too Large", 429: "Too Many Requests", 500: "Internal Server Error"}


def aplicacao(env, responder):
    p, estado = Pedido(env), 200
    try:
        r = tratar(p)
        estado = r.estado if isinstance(r, Ficheiro) else 200
    except Erro as e:
        estado, r = e.estado, {"erro": e.mensagem}
    except Exception:
        import traceback
        traceback.print_exc()
        estado, r = 500, {"erro": "Algo correu mal do nosso lado. Tente de novo."}
    finally:
        if p.con:
            p.con.close()
    if not isinstance(r, Ficheiro):
        r = Ficheiro(json.dumps(r, ensure_ascii=False).encode(), "application/json; charset=utf-8", [("Cache-Control", "no-store")])
    responder(f"{estado} {FRASES[estado]}", [("Content-Type", r.tipo), ("Content-Length", str(len(r.dados))),
                                             *r.cabecalhos, *p.cabecalhos, *SEGURANCA])
    return [b"" if p.metodo == "HEAD" else r.dados]
