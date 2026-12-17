"""Páginas públicas, contas, pedidos e tudo o que o munícipe faz no portal."""
import gzip
import json
import re
import secrets
from datetime import date, datetime, timedelta
from urllib.parse import quote

from . import assistente
from .base import ANEXOS, FOTOS, agora, cifrar, confere, config, nova_ref, novo_codigo, resumo_chave
from .web import (EQUIPA, Erro, Ficheiro, aplicacao, coordenadas, eu_publico, guardar, limitar, linhas, notificar, numero,
                  rota, telefone, texto)

__all__ = ["aplicacao"]
HORAS = [f"{h:02d}:{m}" for h in range(8, 15) for m in ("00", "30")]
DOCUMENTOS = (".pdf", ".jpg", ".png", ".webp")
CATEGORIAS_OCORRENCIA = ("Água", "Iluminação e energia", "Estradas e pontes", "Lixo e limpeza", "Chuva, valas e ravinas", "Saúde pública",
                         "Segurança", "Construção ilegal", "Ruído", "Praia e ambiente", "Outro")


# ---------- Informação pública ----------

@rota("GET", "/api/inicio")
def inicio(p):
    por_ler = p.con.execute("SELECT COUNT(*) FROM notificacoes WHERE utilizador_id=? AND lida=0", (p.eu["id"],)).fetchone()[0] if p.eu else 0
    return {"municipio": config(p.con), "eu": eu_publico(p.eu), "por_ler": por_ler}


PUBLICO = {
    "avisos": "SELECT * FROM avisos WHERE ate='' OR ate>=date('now','localtime') ORDER BY id DESC",
    "servicos": "SELECT id,nome,categoria,area,descricao,documentos,prazo,taxa,palavras,campos FROM servicos WHERE activo=1 ORDER BY rowid",
    "noticias": "SELECT * FROM noticias ORDER BY data DESC, id DESC LIMIT 60",
    "eventos": "SELECT * FROM eventos WHERE data>=date('now','localtime') ORDER BY data LIMIT 60",
    "obras": "SELECT * FROM obras ORDER BY actualizado DESC, id",
    "documentos": "SELECT * FROM documentos ORDER BY data DESC, id",
    "oportunidades": "SELECT * FROM oportunidades WHERE prazo='' OR prazo>=date('now','localtime') ORDER BY prazo='', prazo, id",
    "locais": "SELECT * FROM locais ORDER BY ordem, id",
    "lugares": "SELECT * FROM lugares ORDER BY tipo, nome",
    "direcao": "SELECT * FROM direcao ORDER BY ordem, id",
    # O contacto dos produtores não é público: os interessados escrevem pelo portal.
    "fazendas": "SELECT id,nome,localidade,area_ha,produtos,descricao,lat,lng,foto,fonte,tipo,entrega,rega FROM fazendas WHERE estado='publicada' ORDER BY nome",
    "ofertas": "SELECT id,produto,quantidade,preco,localidade,descricao,criado FROM ofertas WHERE estado='publicada' ORDER BY id DESC LIMIT 100",
    "empresas": "SELECT id,nome,actividade,morada,lat,lng,licenca FROM estabelecimentos WHERE estado='licenciado' AND exemplo=0 ORDER BY nome",
    "propostas": "SELECT p.id,p.titulo,p.descricao,p.bairro,p.categoria,p.estado,p.resposta,p.criado,"
                 "(SELECT COUNT(*) FROM apoios a WHERE a.proposta_id=p.id) apoios FROM propostas p "
                 "WHERE p.estado NOT IN ('por_aprovar','oculta') ORDER BY apoios DESC, p.id DESC LIMIT 100",
}


@rota("GET", "/api/publico")
def publico(p):
    d = {nome: linhas(p.con.execute(sql)) for nome, sql in PUBLICO.items()}
    for s in d["servicos"]:
        s["campos"] = json.loads(s["campos"])
    com_producoes(p, d["fazendas"])
    d["inqueritos"] = [inquerito(p, i) for i in p.con.execute("SELECT * FROM inqueritos WHERE activo=1 ORDER BY id DESC").fetchall()]
    d.update(cidade.dados_publicos(p))
    dados, cab = json.dumps(d, ensure_ascii=False).encode(), [("Cache-Control", "no-store")]
    if "gzip" in p.env.get("HTTP_ACCEPT_ENCODING", ""):
        dados, cab = gzip.compress(dados, 5), cab + [("Content-Encoding", "gzip")]
    return Ficheiro(dados, "application/json; charset=utf-8", cab)


def inquerito(p, i):
    votos = dict(p.con.execute("SELECT opcao,COUNT(*) FROM votos WHERE inquerito_id=? GROUP BY opcao", (i["id"],)).fetchall())
    return {"id": i["id"], "pergunta": i["pergunta"], "total": sum(votos.values()),
            "opcoes": [{"texto": o, "votos": votos.get(o, 0)} for o in i["opcoes"].split("\n") if o]}


@rota("POST", "/api/assistente")
def perguntar(p):
    limitar(p, "assistente", 60, 300)
    d = p.json()
    return assistente.responder(p.con, texto(d, "pergunta", "pergunta", 500), p.eu, str(d.get("contexto") or ""))


@rota("GET", "/api/verificar")
def verificar(p):
    limitar(p, "verificar", 30, 600)
    c = re.sub(r"[^A-Z0-9]", "", p.q.get("codigo", "").upper())
    c = "-".join((c[:4], c[4:8], c[8:]))
    x = p.con.execute("SELECT p.ref,p.actualizado,s.nome servico,u.nome FROM pedidos p JOIN servicos s ON s.id=p.servico_id "
                      "JOIN utilizadores u ON u.id=p.utilizador_id WHERE p.codigo=? AND p.estado='concluido'", (c,)).fetchone()
    if not x:
        return cidade.verificar_passe(p, c) or {"valido": False}
    nomes = x["nome"].split()
    titular = nomes[0] + (" " + nomes[-1][0] + "." if len(nomes) > 1 else "")
    return {"valido": True, "ref": x["ref"], "servico": x["servico"], "data": x["actualizado"], "titular": titular}


# ---------- Agricultura e mercado ----------

UNIDADES = ("kg", "toneladas", "sacos de 50 kg", "caixas", "cachos", "molhos", "litros", "unidades", "cabeças")
TIPOS_FAZENDA = ("Lavra familiar", "Fazenda", "Cooperativa", "Empresa", "Aquicultura", "Criação de animais")
ENTREGAS = ("O comprador vem buscar", "Entrego no município", "Entrego na província", "Entrego noutras províncias")


def com_producoes(p, fazendas):
    """Junta a cada fazenda o que tem para vender."""
    por = {f["id"]: f.setdefault("producoes", []) for f in fazendas}
    for x in linhas(p.con.execute("SELECT * FROM producoes ORDER BY imediata DESC, id")):
        if x["fazenda_id"] in por:
            por[x.pop("fazenda_id")].append(x)
    return fazendas


def ler_producoes(d):
    """Confirma a lista de produtos enviada pelo produtor."""
    ls = d.get("producoes")
    if not isinstance(ls, list) or not all(isinstance(x, dict) for x in ls):
        raise Erro(400, "Diga o que produz.")
    if not 1 <= len(ls) <= 20:
        raise Erro(400, "Indique entre 1 e 20 produtos.")
    saida, vistos = [], set()
    for x in ls:
        produto = texto(x, "produto", "produto", 60).replace(",", " ")
        produto = produto[0].upper() + produto[1:]
        if produto.lower() in vistos:
            raise Erro(400, f"O produto «{produto}» está repetido.")
        vistos.add(produto.lower())
        quantidade, preco = numero(x.get("quantidade"), "quantidade"), numero(x.get("preco"), "preço")
        if (quantidade is not None and quantidade <= 0) or (preco is not None and preco < 0):
            raise Erro(400, f"Confirme a quantidade e o preço de «{produto}».")
        unidade = str(x.get("unidade") or "kg")
        if unidade not in UNIDADES:
            raise Erro(400, "Unidade inválida.")
        imediata = bool(x.get("imediata")) and x.get("imediata") not in ("0", "false")
        if imediata and quantidade is None:
            raise Erro(400, f"Diga que quantidade de «{produto}» tem para entregar já.")
        quando = "" if imediata else str(x.get("disponivel") or "")
        if quando:
            try:
                quando = date.fromisoformat(quando).isoformat()
            except ValueError:
                raise Erro(400, f"A data de «{produto}» não é válida.")
        saida.append((produto, quantidade, unidade, preco, int(imediata), quando))
    return saida


def gravar_producoes(p, fid, ls):
    p.con.execute("DELETE FROM producoes WHERE fazenda_id=?", (fid,))
    p.con.executemany("INSERT INTO producoes(fazenda_id,produto,quantidade,unidade,preco,imediata,disponivel,actualizado) VALUES(?,?,?,?,?,?,?,?)",
                      [(fid, *x, agora()) for x in ls])
    p.con.execute("UPDATE fazendas SET produtos=? WHERE id=?", (", ".join(x[0] for x in ls), fid))


def ler_fazenda(d):
    lat, lng = coordenadas(d)
    area = numero(d.get("area_ha"), "área")
    if area is not None and area < 0:
        raise Erro(400, "A área não pode ser negativa.")
    tipo, entrega = str(d.get("tipo") or ""), str(d.get("entrega") or "")
    if tipo and tipo not in TIPOS_FAZENDA or entrega and entrega not in ENTREGAS:
        raise Erro(400, "Pedido inválido.")
    return {"nome": texto(d, "nome", "nome da fazenda", 120), "localidade": texto(d, "localidade", "localidade", 120), "area_ha": area,
            "descricao": texto(d, "descricao", "descrição", 1500, False), "contacto": texto(d, "contacto", "contacto", 120),
            "lat": lat, "lng": lng, "tipo": tipo, "entrega": entrega, "rega": int(str(d.get("rega") or "0") in ("1", "true", "True"))}


def minha_fazenda(p, fid):
    f = p.con.execute("SELECT * FROM fazendas WHERE id=? AND utilizador_id=?", (fid, p.eu["id"])).fetchone()
    if not f:
        raise Erro(404, "Fazenda não encontrada.")
    return f


@rota("POST", "/api/fazendas", "conta")
def propor_fazenda(p):
    limitar(p, "fazenda", 10, 3600)
    d = p.json()
    producoes, v = ler_producoes(d), ler_fazenda(d)
    v.update(produtos="", estado="por_aprovar", utilizador_id=p.eu["id"], criado=agora())
    fid = p.con.execute(f"INSERT INTO fazendas({','.join(v)}) VALUES({','.join('?' * len(v))})", list(v.values())).lastrowid
    gravar_producoes(p, fid, producoes)
    return {"ok": True, "id": fid}


@rota("GET", "/api/fazendas", "conta")
def minhas_fazendas(p):
    fs = com_producoes(p, linhas(p.con.execute("SELECT * FROM fazendas WHERE utilizador_id=? ORDER BY id DESC", (p.eu["id"],))))
    for f in fs:
        f["interesses"] = linhas(p.con.execute("SELECT assunto,nome,contacto,mensagem,criado FROM interesses WHERE fazenda_id=? ORDER BY id DESC LIMIT 50", (f["id"],)))
    return fs


@rota("POST", r"/api/fazendas/(\d+)", "conta")
def editar_fazenda(p, fid):
    """Mudar o nome, o sítio ou o texto volta a pedir aprovação. Mudar só as quantidades, não."""
    f, v = minha_fazenda(p, fid), ler_fazenda(p.json())
    visivel = ("nome", "localidade", "area_ha", "descricao", "lat", "lng", "tipo")
    estado = "por_aprovar" if f["estado"] == "publicada" and any((f[c] or "") != (v[c] or "") for c in visivel) else f["estado"]
    p.con.execute(f"UPDATE fazendas SET {','.join(c + '=?' for c in v)},estado=? WHERE id=?", [*v.values(), estado, fid])
    return {"ok": True, "estado": estado}


@rota("POST", r"/api/fazendas/(\d+)/producao", "conta")
def actualizar_producao(p, fid):
    minha_fazenda(p, fid)
    gravar_producoes(p, fid, ler_producoes(p.json()))
    return {"ok": True}


@rota("POST", r"/api/fazendas/(\d+)/foto", "conta")
def foto_fazenda(p, fid):
    limitar(p, "foto-fazenda", 20, 3600)
    f = minha_fazenda(p, fid)
    nome, _ = guardar(p.corpo(), FOTOS, DOCUMENTOS[1:], "A fotografia tem de ser JPG, PNG ou WEBP.")
    p.con.execute("UPDATE fazendas SET foto=?,estado=? WHERE id=?",
                  ("/fotos/" + nome, "por_aprovar" if f["estado"] == "publicada" else f["estado"], fid))
    return {"foto": "/fotos/" + nome}


@rota("DELETE", r"/api/fazendas/(\d+)", "conta")
def retirar_fazenda(p, fid):
    minha_fazenda(p, fid)
    p.con.execute("DELETE FROM fazendas WHERE id=?", (fid,))
    return {"ok": True}


@rota("GET", "/api/ofertas", "conta")
def minhas_ofertas(p):
    return linhas(p.con.execute("SELECT id,produto,quantidade,preco,estado,criado FROM ofertas WHERE utilizador_id=? ORDER BY id DESC", (p.eu["id"],)))


@rota("POST", "/api/ofertas", "conta")
def criar_oferta(p):
    limitar(p, "oferta", 15, 3600)
    d = p.json()
    p.con.execute("INSERT INTO ofertas(utilizador_id,produto,quantidade,preco,localidade,descricao,criado) VALUES(?,?,?,?,?,?,?)",
                  (p.eu["id"], texto(d, "produto", "produto", 80), texto(d, "quantidade", "quantidade", 80), texto(d, "preco", "preço", 80, False),
                   texto(d, "localidade", "localidade", 120), texto(d, "descricao", "descrição", 1000, False), agora()))
    return {"ok": True}


@rota("DELETE", r"/api/ofertas/(\d+)", "conta")
def retirar_oferta(p, oid):
    p.con.execute("DELETE FROM ofertas WHERE id=? AND utilizador_id=?", (oid, p.eu["id"]))
    return {"ok": True}


@rota("POST", "/api/interesse")
def interesse(p):
    limitar(p, "interesse", 8, 3600)
    d = p.json()
    fazenda = oferta = dono = None
    assunto = texto(d, "assunto", "assunto", 200, False) or "Investimento"
    if d.get("fazenda"):
        x = p.con.execute("SELECT id,nome,utilizador_id FROM fazendas WHERE id=? AND estado='publicada'", (str(d["fazenda"]),)).fetchone()
        if not x:
            raise Erro(404, "Fazenda não encontrada.")
        fazenda, assunto, dono = x["id"], x["nome"], x["utilizador_id"]
        pedido = " ".join(x for x in (texto(d, "quantidade", "quantidade", 60, False), texto(d, "produto", "produto", 60, False)) if x)
        assunto += f": {pedido}" if pedido else ""
    elif d.get("oferta"):
        x = p.con.execute("SELECT id,produto,utilizador_id FROM ofertas WHERE id=? AND estado='publicada'", (str(d["oferta"]),)).fetchone()
        if not x:
            raise Erro(404, "Esta oferta já não está disponível.")
        oferta, assunto, dono = x["id"], x["produto"], x["utilizador_id"]
    nome, contacto = texto(d, "nome", "nome", 120), texto(d, "contacto", "telefone ou email", 120)
    p.con.execute("INSERT INTO interesses(fazenda_id,oferta_id,assunto,nome,contacto,mensagem,criado) VALUES(?,?,?,?,?,?,?)",
                  (fazenda, oferta, assunto, nome, contacto, texto(d, "mensagem", "mensagem", 1500), agora()))
    notificar(p, dono, f"{nome} tem interesse em {assunto}. Contacto: {contacto}", "/minhas-fazendas" if fazenda else "")
    return {"ok": True}


# ---------- Participação ----------

@rota("POST", "/api/propostas", "conta")
def propor(p):
    limitar(p, "proposta", 5, 3600)
    d = p.json()
    p.con.execute("INSERT INTO propostas(utilizador_id,titulo,descricao,bairro,categoria,criado) VALUES(?,?,?,?,?,?)",
                  (p.eu["id"], texto(d, "titulo", "título", 120), texto(d, "descricao", "descrição", 2000), texto(d, "bairro", "bairro", 80),
                   texto(d, "categoria", "tema", 60, False), agora()))
    return {"ok": True}


@rota("POST", r"/api/propostas/(\d+)/apoiar", "conta")
def apoiar(p, pid):
    if not p.con.execute("SELECT 1 FROM propostas WHERE id=? AND estado NOT IN ('por_aprovar','oculta')", (pid,)).fetchone():
        raise Erro(404, "Proposta não encontrada.")
    novo = p.con.execute("INSERT OR IGNORE INTO apoios VALUES(?,?)", (pid, p.eu["id"])).rowcount
    if not novo:
        p.con.execute("DELETE FROM apoios WHERE proposta_id=? AND utilizador_id=?", (pid, p.eu["id"]))
    return {"apoia": bool(novo), "apoios": p.con.execute("SELECT COUNT(*) FROM apoios WHERE proposta_id=?", (pid,)).fetchone()[0]}


@rota("POST", r"/api/inqueritos/(\d+)", "conta")
def votar(p, iid):
    i = p.con.execute("SELECT * FROM inqueritos WHERE id=? AND activo=1", (iid,)).fetchone()
    opcao = str(p.json().get("opcao") or "")
    if not i or opcao not in i["opcoes"].split("\n"):
        raise Erro(400, "Escolha uma das opções.")
    p.con.execute("INSERT INTO votos VALUES(?,?,?) ON CONFLICT(inquerito_id,utilizador_id) DO UPDATE SET opcao=excluded.opcao", (iid, p.eu["id"], opcao))
    return inquerito(p, i)


# ---------- Contas ----------

def abrir_sessao(p, uid):
    chave = secrets.token_urlsafe(32)
    expira = (datetime.now() + timedelta(days=7)).isoformat(timespec="seconds")
    p.con.execute("INSERT INTO sessoes VALUES(?,?,?)", (resumo_chave(chave), uid, expira))
    p.cookie(chave, 7 * 86400)


@rota("POST", "/api/registar")
def registar(p):
    limitar(p, "registar", 10, 3600)
    d = p.json()
    senha = str(d.get("senha") or "")
    if not 8 <= len(senha) <= 200:
        raise Erro(400, "A palavra-passe precisa de pelo menos 8 caracteres.")
    if not d.get("aceito"):
        raise Erro(400, "Para criar a conta, tem de aceitar o uso dos seus dados.")
    tel = telefone(d.get("telefone"))
    if p.con.execute("SELECT 1 FROM utilizadores WHERE telefone=?", (tel,)).fetchone():
        raise Erro(409, "Já existe uma conta com este telefone. Entre com a sua palavra-passe.")
    uid = p.con.execute(
        "INSERT INTO utilizadores(nome,telefone,email,bi,bairro,senha,criado) VALUES(?,?,?,?,?,?,?)",
        (texto(d, "nome", "nome completo", 120), tel, texto(d, "email", "email", 120, False), texto(d, "bi", "BI", 30, False),
         texto(d, "bairro", "bairro", 80), cifrar(senha), agora())).lastrowid
    abrir_sessao(p, uid)
    return eu_publico(p.con.execute("SELECT * FROM utilizadores WHERE id=?", (uid,)).fetchone())


SENHA_FALSA = cifrar("nenhuma")


@rota("POST", "/api/entrar")
def entrar(p):
    d = p.json()
    tel = telefone(d.get("telefone"))
    limitar(p, "entrar", 10, 600, tel)
    u = p.con.execute("SELECT * FROM utilizadores WHERE telefone=?", (tel,)).fetchone()
    if not confere(str(d.get("senha") or "")[:200], u["senha"] if u else SENHA_FALSA) or not u:
        raise Erro(401, "O telefone ou a palavra-passe não estão certos.")
    abrir_sessao(p, u["id"])
    return eu_publico(u)


@rota("POST", "/api/sair")
def sair(p):
    if p.chave:
        p.con.execute("DELETE FROM sessoes WHERE chave=?", (p.chave,))
    p.cookie("", 0)
    return {"ok": True}


@rota("POST", "/api/perfil", "conta")
def mudar_perfil(p):
    d = p.json()
    p.con.execute("UPDATE utilizadores SET nome=?,email=?,bi=?,bairro=? WHERE id=?",
                  (texto(d, "nome", "nome completo", 120), texto(d, "email", "email", 120, False), texto(d, "bi", "BI", 30, False),
                   texto(d, "bairro", "bairro", 80), p.eu["id"]))
    return {"ok": True}


@rota("POST", "/api/senha", "conta")
def mudar_senha(p):
    limitar(p, "senha", 10, 600)
    d = p.json()
    nova = str(d.get("nova") or "")
    if not confere(str(d.get("actual") or "")[:200], p.eu["senha"]):
        raise Erro(400, "A palavra-passe actual não está certa.")
    if not 8 <= len(nova) <= 200:
        raise Erro(400, "A palavra-passe nova precisa de pelo menos 8 caracteres.")
    p.con.execute("UPDATE utilizadores SET senha=? WHERE id=?", (cifrar(nova), p.eu["id"]))
    p.con.execute("DELETE FROM sessoes WHERE utilizador_id=? AND chave<>?", (p.eu["id"], p.chave))
    return {"ok": True}


@rota("GET", "/api/notificacoes", "conta")
def notificacoes(p):
    r = linhas(p.con.execute("SELECT id,texto,url,lida,criado FROM notificacoes WHERE utilizador_id=? ORDER BY id DESC LIMIT 40", (p.eu["id"],)))
    p.con.execute("UPDATE notificacoes SET lida=1 WHERE utilizador_id=?", (p.eu["id"],))
    return r


# ---------- Pedidos ----------

def validar_campos(campos, dados):
    limpos = {}
    for nome, rotulo, tipo, obrig, *op in campos:
        v = texto(dados, nome, rotulo, 2000 if tipo == "area" else 300, obrig)
        if v and tipo == "numero" and numero(v, rotulo) < 0:
            raise Erro(400, f"O campo «{rotulo}» não pode ser negativo.")
        if v and tipo == "opcoes" and v not in op[0]:
            raise Erro(400, f"Escolha uma das opções em «{rotulo}».")
        if v and tipo == "data":
            try:
                date.fromisoformat(v)
            except ValueError:
                raise Erro(400, f"A data em «{rotulo}» não é válida.")
        limpos[nome] = v
    return limpos


def evento(p, pid, estado, nota):
    p.con.execute("INSERT INTO pedido_eventos(pedido_id,estado,nota,autor,criado) VALUES(?,?,?,?,?)",
                  (pid, estado, nota, p.eu["nome"], agora()))


def abrir_pedido(p, utilizador, d, origem):
    """Cria o pedido em nome do utilizador dado. Serve o portal e o balcão."""
    s = p.con.execute("SELECT * FROM servicos WHERE id=? AND activo=1", (str(d.get("servico")),)).fetchone()
    if not s:
        raise Erro(404, "Este serviço não está disponível.")
    dados = validar_campos(json.loads(s["campos"]), d.get("dados") if isinstance(d.get("dados"), dict) else {})
    q, limite = agora(), (date.today() + timedelta(days=s["prazo_dias"])).isoformat()
    pid = p.con.execute("INSERT INTO pedidos(utilizador_id,servico_id,dados,limite,origem,criado,actualizado) VALUES(?,?,?,?,?,?,?)",
                        (utilizador["id"], s["id"], json.dumps(dados, ensure_ascii=False), limite, origem, q, q)).lastrowid
    ref = nova_ref(pid)
    p.con.execute("UPDATE pedidos SET ref=? WHERE id=?", (ref, pid))
    evento(p, pid, "submetido", "Pedido feito no balcão." if origem == "balcao" else "")
    if s["id"] == "regularizar-negocio":
        # Quem pede para regularizar entra logo na lista da fiscalização.
        p.con.execute("INSERT INTO estabelecimentos(nome,actividade,area_m2,responsavel,telefone,morada,pedido_id,exemplo,criado) VALUES(?,?,?,?,?,?,?,?,?)",
                      (dados["estabelecimento"], dados["actividade"], numero(dados["area_m2"], "área"), utilizador["nome"],
                       utilizador["telefone"], dados["morada"], pid, utilizador["exemplo"], q))
    return ref


@rota("POST", "/api/pedidos", "conta")
def criar_pedido(p):
    limitar(p, "pedido", 20, 3600)
    return {"ref": abrir_pedido(p, p.eu, p.json(), "portal")}


def ve_area(p, area):
    """Um técnico com departamento só vê os processos desse departamento."""
    return p.eu["papel"] == "admin" or (p.eu["papel"] == "tecnico" and p.eu["departamento"] in ("", area))


def obter_pedido(p, ref):
    x = p.con.execute("SELECT p.*,s.nome servico,s.campos,s.modelo,s.area,u.nome,u.telefone,u.bi,u.bairro,r.nome responsavel FROM pedidos p "
                      "JOIN servicos s ON s.id=p.servico_id JOIN utilizadores u ON u.id=p.utilizador_id "
                      "LEFT JOIN utilizadores r ON r.id=p.responsavel_id WHERE p.ref=?", (ref,)).fetchone()
    if not x or (x["utilizador_id"] != p.eu["id"] and not ve_area(p, x["area"])):
        raise Erro(404, "Pedido não encontrado.")
    return x


@rota("GET", "/api/pedidos", "conta")
def meus_pedidos(p):
    return linhas(p.con.execute(
        "SELECT p.ref,p.estado,p.criado,p.actualizado,s.nome servico,"
        "EXISTS(SELECT 1 FROM pagamentos g WHERE g.pedido_id=p.id AND g.estado='por_pagar') por_pagar "
        "FROM pedidos p JOIN servicos s ON s.id=p.servico_id WHERE p.utilizador_id=? ORDER BY p.id DESC", (p.eu["id"],)))


@rota("GET", r"/api/pedidos/([\w-]+)", "conta")
def ver_pedido(p, ref):
    x = dict(obter_pedido(p, ref))
    dados, modelo = json.loads(x.pop("dados")), x.pop("modelo")
    x["respostas"] = [[c[1], dados.get(c[0], "")] for c in json.loads(x.pop("campos")) if dados.get(c[0])]
    x["eventos"] = linhas(p.con.execute("SELECT estado,nota,autor,criado FROM pedido_eventos WHERE pedido_id=? ORDER BY id", (x["id"],)))
    x["anexos"] = linhas(p.con.execute("SELECT id,nome,criado FROM anexos WHERE pedido_id=? ORDER BY id", (x["id"],)))
    x["pagamentos"] = linhas(p.con.execute("SELECT id,descricao,valor,referencia,estado,anexo_id,criado FROM pagamentos WHERE pedido_id=? ORDER BY id", (x["id"],)))
    x["meu"] = x["utilizador_id"] == p.eu["id"]
    x["tem_documento"] = x["estado"] == "concluido" and bool(x["documento"])
    if p.eu["papel"] in EQUIPA and ve_area(p, x["area"]):
        x["notas"] = linhas(p.con.execute("SELECT texto,autor,criado FROM notas_internas WHERE pedido_id=? ORDER BY id DESC", (x["id"],)))
        if not x["documento"]:
            valores = {**dados, "nome": x["nome"], "bi": x["bi"] or "________________", "bairro": x["bairro"], "municipio": config(p.con)["nome"]}
            x["documento"] = re.sub(r"\{(\w+)\}", lambda m: str(valores.get(m[1]) or "________"), modelo)
    else:
        for c in ("limite", "responsavel_id", "documento"):
            x.pop(c)
    return x


@rota("GET", r"/api/documento/([\w-]+)", "conta")
def ver_documento(p, ref):
    x = obter_pedido(p, ref)
    if x["estado"] != "concluido" or not x["documento"]:
        raise Erro(404, "Este pedido ainda não tem documento.")
    return {k: x[k] for k in ("ref", "servico", "documento", "codigo", "actualizado", "nome")}


def juntar_anexo(p, x, dados, nome):
    if p.con.execute("SELECT COUNT(*) FROM anexos WHERE pedido_id=?", (x["id"],)).fetchone()[0] >= 15:
        raise Erro(400, "Este pedido já tem 15 ficheiros, que é o máximo.")
    ficheiro, tipo = guardar(dados, ANEXOS, DOCUMENTOS, "Só são aceites ficheiros PDF, JPG, PNG ou WEBP.")
    nome = re.sub(r"[^\w .()-]", "_", nome or "documento")[:120]
    aid = p.con.execute("INSERT INTO anexos(pedido_id,nome,tipo,ficheiro,criado) VALUES(?,?,?,?,?)", (x["id"], nome, tipo, ficheiro, agora())).lastrowid
    return aid, nome


@rota("POST", r"/api/pedidos/([\w-]+)/anexos", "conta")
def anexar(p, ref):
    limitar(p, "anexo", 60, 3600)
    x = obter_pedido(p, ref)
    if x["estado"] in ("concluido", "rejeitado"):
        raise Erro(400, "Este pedido já está fechado.")
    _, nome = juntar_anexo(p, x, p.corpo(), p.q.get("nome"))
    if x["estado"] == "pendente" and x["utilizador_id"] == p.eu["id"]:
        p.con.execute("UPDATE pedidos SET estado='em_analise',actualizado=? WHERE id=?", (agora(), x["id"]))
        evento(p, x["id"], "em_analise", "O munícipe juntou: " + nome)
        notificar(p, x["responsavel_id"], f"{x['nome']} juntou um ficheiro ao pedido {ref}.", "/gestao/pedido/" + ref)
    return {"ok": True}


@rota("POST", r"/api/pagamentos/(\d+)/comprovativo", "conta")
def comprovativo(p, gid):
    limitar(p, "comprovativo", 20, 3600)
    g = p.con.execute("SELECT g.*,p.ref FROM pagamentos g JOIN pedidos p ON p.id=g.pedido_id WHERE g.id=? AND p.utilizador_id=?", (gid, p.eu["id"])).fetchone()
    if not g or g["estado"] not in ("por_pagar", "em_verificacao"):
        raise Erro(404, "Pagamento não encontrado.")
    x = obter_pedido(p, g["ref"])
    aid, _ = juntar_anexo(p, x, p.corpo(), "Comprovativo - " + p.q.get("nome", "pagamento"))
    p.con.execute("UPDATE pagamentos SET estado='em_verificacao',anexo_id=?,actualizado=? WHERE id=?", (aid, agora(), gid))
    notificar(p, x["responsavel_id"], f"{x['nome']} enviou o comprovativo do pedido {x['ref']}.", "/gestao/pedido/" + x["ref"])
    return {"ok": True}


@rota("GET", r"/api/anexos/(\d+)", "conta")
def ver_anexo(p, aid):
    a = p.con.execute("SELECT a.*,p.ref FROM anexos a JOIN pedidos p ON p.id=a.pedido_id WHERE a.id=?", (aid,)).fetchone()
    if not a:
        raise Erro(404, "Ficheiro não encontrado.")
    obter_pedido(p, a["ref"])
    return Ficheiro((ANEXOS / a["ficheiro"]).read_bytes(), a["tipo"],
                    [("Content-Disposition", "inline; filename*=UTF-8''" + quote(a["nome"])), ("Cache-Control", "private, no-store")])


# ---------- Marcações ----------

def dia_util(p, v):
    try:
        d = date.fromisoformat(str(v))
    except ValueError:
        raise Erro(400, "Escolha uma data válida.")
    if d <= date.today() or d > date.today() + timedelta(days=60):
        raise Erro(400, "Escolha um dia entre amanhã e os próximos 60 dias.")
    if d.weekday() > 4:
        raise Erro(400, "Só há atendimento de segunda a sexta-feira.")
    feriado = p.con.execute("SELECT titulo FROM eventos WHERE data=? AND tipo='Feriado'", (d.isoformat(),)).fetchone()
    if feriado:
        raise Erro(400, f"Nesse dia os serviços estão fechados: {feriado[0]}.")
    return d.isoformat()


@rota("GET", "/api/horas")
def horas(p):
    d = dia_util(p, p.q.get("data"))
    ocupadas = {x[0] for x in p.con.execute("SELECT hora FROM marcacoes WHERE area=? AND data=?", (p.q.get("area", ""), d))}
    return [h for h in HORAS if h not in ocupadas]


@rota("GET", "/api/marcacoes", "conta")
def minhas_marcacoes(p):
    return linhas(p.con.execute("SELECT id,area,data,hora,assunto FROM marcacoes WHERE utilizador_id=? AND data>=? ORDER BY data,hora",
                                (p.eu["id"], date.today().isoformat())))


@rota("POST", "/api/marcacoes", "conta")
def marcar(p):
    d = p.json()
    if d.get("area") not in config(p.con)["areas_atendimento"] or d.get("hora") not in HORAS:
        raise Erro(400, "Escolha a área e a hora.")
    if p.con.execute("SELECT COUNT(*) FROM marcacoes WHERE utilizador_id=? AND data>=?",
                     (p.eu["id"], date.today().isoformat())).fetchone()[0] >= 5:
        raise Erro(400, "Já tem 5 marcações activas. Cancele uma para marcar outra.")
    r = p.con.execute("INSERT OR IGNORE INTO marcacoes(utilizador_id,area,data,hora,assunto,criado) VALUES(?,?,?,?,?,?)",
                      (p.eu["id"], d["area"], dia_util(p, d.get("data")), d["hora"], texto(d, "assunto", "assunto", 300), agora()))
    if not r.rowcount:
        raise Erro(409, "Essa hora acabou de ser ocupada. Escolha outra.")
    return {"ok": True}


@rota("DELETE", r"/api/marcacoes/(\d+)", "conta")
def desmarcar(p, mid):
    p.con.execute("DELETE FROM marcacoes WHERE id=? AND utilizador_id=?", (mid, p.eu["id"]))
    return {"ok": True}


# ---------- Ocorrências ----------

@rota("POST", "/api/ocorrencias")
def comunicar(p):
    limitar(p, "ocorrencia", 10, 3600)
    d = p.json()
    lat, lng = coordenadas(d)
    if d.get("categoria") not in CATEGORIAS_OCORRENCIA:
        raise Erro(400, "Escolha o tipo de problema.")
    ref, q = "OC-" + novo_codigo()[:9], agora()
    p.con.execute("INSERT INTO ocorrencias(ref,utilizador_id,categoria,descricao,local,lat,lng,criado,actualizado) VALUES(?,?,?,?,?,?,?,?,?)",
                  (ref, p.eu["id"] if p.eu else None, d["categoria"], texto(d, "descricao", "descrição", 2000), texto(d, "local", "local", 200), lat, lng, q, q))
    return {"ref": ref}


@rota("POST", r"/api/ocorrencias/(OC-[\w-]+)/foto")
def foto_ocorrencia(p, ref):
    """Só quem acabou de comunicar conhece a referência. Aceita uma fotografia, durante a primeira hora."""
    limitar(p, "foto-ocorrencia", 10, 3600)
    x = p.con.execute("SELECT id FROM ocorrencias WHERE ref=? AND foto='' AND criado>?",
                      (ref, (datetime.now() - timedelta(hours=1)).isoformat())).fetchone()
    if not x:
        raise Erro(404, "Não é possível juntar a fotografia.")
    nome, _ = guardar(p.corpo(), ANEXOS, DOCUMENTOS[1:], "A fotografia tem de ser JPG, PNG ou WEBP.")
    p.con.execute("UPDATE ocorrencias SET foto=? WHERE id=?", (nome, x["id"]))
    return {"ok": True}


@rota("GET", r"/api/ocorrencias/(OC-[\w-]+)")
def ver_ocorrencia(p, ref):
    limitar(p, "ver-ocorrencia", 30, 600)
    x = p.con.execute("SELECT ref,categoria,local,estado,resposta,criado,actualizado FROM ocorrencias WHERE ref=?", (ref.upper(),)).fetchone()
    if not x:
        raise Erro(404, "Não encontrámos essa referência.")
    return dict(x)


@rota("GET", "/api/ocorrencias", "conta")
def minhas_ocorrencias(p):
    return linhas(p.con.execute("SELECT ref,categoria,local,estado,resposta,criado FROM ocorrencias WHERE utilizador_id=? ORDER BY id DESC", (p.eu["id"],)))


from . import cidade, gestao  # noqa: E402,F401  (registam as suas rotas)
