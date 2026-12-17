"""Configuração do município, base de dados e contas."""
import hashlib
import hmac
import json
import os
import secrets
import sqlite3
from datetime import datetime
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
MUNICIPIO = os.environ.get("PORTAL_MUNICIPIO", "belas")
PASTA_MUNICIPIO = RAIZ / "municipios" / MUNICIPIO
DADOS = Path(os.environ.get("PORTAL_DADOS", RAIZ / "dados" / MUNICIPIO))
BD = DADOS / "portal.db"
ANEXOS = DADOS / "anexos"
FOTOS = DADOS / "fotos"

CONFIG = json.loads((PASTA_MUNICIPIO / "municipio.json").read_text(encoding="utf-8"))

ESQUEMA = (RAIZ / "app" / "esquema.sql").read_text(encoding="utf-8")


def agora():
    return datetime.now().isoformat(timespec="seconds")


def ligar():
    con = sqlite3.connect(BD, timeout=10)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys=ON")
    return con


def cifrar(senha):
    sal = secrets.token_bytes(16)
    r = hashlib.scrypt(senha.encode(), salt=sal, n=2**14, r=8, p=1)
    return sal.hex() + "$" + r.hex()


def confere(senha, guardada):
    sal, r = guardada.split("$")
    calc = hashlib.scrypt(senha.encode(), salt=bytes.fromhex(sal), n=2**14, r=8, p=1)
    return hmac.compare_digest(calc.hex(), r)


def resumo_chave(chave):
    return hashlib.sha256(chave.encode()).hexdigest()


def nova_ref(pedido_id):
    return f"{CONFIG['prefixo']}-{datetime.now().year}-{pedido_id:05d}"


def novo_codigo():
    alfabeto = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
    c = "".join(secrets.choice(alfabeto) for _ in range(12))
    return f"{c[:4]}-{c[4:8]}-{c[8:]}"


def config(con):
    """Configuração do município com as alterações feitas na área de administração."""
    c = json.loads(json.dumps(CONFIG))
    for chave, v in con.execute("SELECT chave,valor FROM definicoes"):
        grupo, _, campo = chave.partition(".")
        if campo:
            c.setdefault(grupo, {})[campo] = v
        else:
            c[grupo] = v
    return c


def preparar():
    """Cria as pastas, as tabelas e o conteúdo inicial, se ainda não existirem."""
    for p in (DADOS, ANEXOS, FOTOS):
        p.mkdir(parents=True, exist_ok=True)
    con = ligar()
    con.execute("PRAGMA journal_mode=WAL")
    con.executescript(ESQUEMA)
    # Bases de dados criadas antes destas colunas existirem.
    colunas = {c[1] for c in con.execute("PRAGMA table_info(fazendas)")}
    for nome, tipo in (("tipo", "TEXT DEFAULT ''"), ("entrega", "TEXT DEFAULT ''"), ("rega", "INTEGER NOT NULL DEFAULT 0"), ("criado", "TEXT DEFAULT ''")):
        if nome not in colunas:
            con.execute(f"ALTER TABLE fazendas ADD COLUMN {nome} {tipo}")
    con.execute("DELETE FROM sessoes WHERE expira < ?", (agora(),))
    if not con.execute("SELECT 1 FROM servicos").fetchone():
        semear(con)
    con.commit()
    con.close()


def semear(con):
    conteudo = json.loads((PASTA_MUNICIPIO / "conteudo.json").read_text(encoding="utf-8"))
    for tabela, linhas in conteudo.items():
        for linha in linhas:
            linha = {k: json.dumps(v, ensure_ascii=False) if isinstance(v, list) else v for k, v in linha.items()}
            con.execute(f"INSERT INTO {tabela}({', '.join(linha)}) VALUES({', '.join('?' * len(linha))})", list(linha.values()))

    contas = [("Administrador do portal", "900000001", "admin", "")]
    if CONFIG.get("dados_exemplo"):
        contas += [("Técnico de atendimento", "900000002", "tecnico", ""), ("Maria Exemplo", "900000003", "municipe", "")]
    linhas = ["Acessos criados na primeira execução. Mude as palavras-passe antes de usar a sério.", ""]
    ids = {}
    for nome, tel, papel, area in contas:
        senha = secrets.token_urlsafe(8)
        ids[papel] = con.execute(
            "INSERT INTO utilizadores(nome,telefone,bairro,senha,papel,departamento,exemplo,criado) VALUES(?,?,?,?,?,?,?,?)",
            (nome, tel, "Centro", cifrar(senha), papel, area, int(papel == "municipe"), agora())).lastrowid
        linhas.append(f"{papel:9} telefone {tel}   palavra-passe {senha}")
    (DADOS / "acessos.txt").write_text("\n".join(linhas) + "\n", encoding="utf-8")

    if CONFIG.get("dados_exemplo"):
        from . import exemplos
        exemplos.semear(con, ids)
