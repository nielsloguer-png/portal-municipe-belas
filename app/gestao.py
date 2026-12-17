"""Área de administração: filas de trabalho, fiscalização, conteúdos, relatórios e definições."""
import csv
import io
import json
import re
import secrets
from datetime import date, timedelta

from . import exemplos
from .base import ANEXOS, CONFIG, FOTOS, agora, cifrar, config, novo_codigo
from .portal import DOCUMENTOS, abrir_pedido, evento, obter_pedido
from .web import EQUIPA, TIPOS, Erro, Ficheiro, anotar, coordenadas, guardar, linhas, notificar, numero, rota, telefone, texto

ADMIN = ("admin",)
ESTADOS = ("submetido", "em_analise", "pendente", "aprovado", "concluido", "rejeitado")
ABERTOS = "('submetido','em_analise','pendente','aprovado')"
ESTADOS_OCORRENCIA = ("recebida", "em_resolucao", "resolvida", "arquivada")
ESTADOS_ESTABELECIMENTO = ("por_regularizar", "licenciado", "caducado", "encerrado")
RESULTADOS_VISITA = ("conforme", "notificado", "multa", "encerramento")

# Conteúdo que a administração edita: tabela -> colunas
CONTEUDO = {
    "avisos": ("titulo", "texto", "nivel", "ate"),
    "noticias": ("titulo", "categoria", "data", "resumo", "corpo", "foto", "legenda", "fonte"),
    "eventos": ("titulo", "tipo", "data", "hora", "local", "descricao", "fonte"),
    "obras": ("titulo", "area", "local", "estado", "progresso", "financiador", "empresa", "prazo", "numeros", "descricao", "foto", "fonte", "actualizado"),
    "documentos": ("titulo", "tipo", "data", "descricao", "fonte"),
    "oportunidades": ("titulo", "tipo", "entidade", "local", "prazo", "descricao", "contacto", "fonte"),
    "locais": ("nome", "tipo", "localidade", "descricao", "corpo", "foto", "legenda", "lat", "lng", "fonte", "ordem"),
    "lugares": ("nome", "tipo", "lat", "lng", "contacto", "horario", "descricao"),
    "direcao": ("cargo", "nome", "area", "nota", "contacto", "foto", "ordem"),
    "talentos": ("nome", "oficio", "area", "bairro", "descricao", "preco", "ligacao", "foto", "estado"),
    "espacos": ("nome", "tipo", "local", "lotacao", "abre", "fecha", "descricao", "nota", "foto", "activo"),
    "accoes": ("titulo", "tipo", "data", "hora", "horas", "local", "vagas", "descricao", "nota", "foto", "estado"),
    "fazendas": ("nome", "tipo", "localidade", "area_ha", "produtos", "descricao", "contacto", "entrega", "lat", "lng", "foto", "fonte", "estado"),
    "ofertas": ("produto", "quantidade", "preco", "localidade", "descricao", "estado"),
    "propostas": ("titulo", "descricao", "bairro", "categoria", "estado", "resposta"),
    "inqueritos": ("pergunta", "opcoes", "activo"),
    "servicos": ("nome", "categoria", "area", "descricao", "documentos", "prazo", "prazo_dias", "taxa", "palavras", "modelo", "activo"),
}
OBRIGATORIAS = {"avisos": ("titulo",), "noticias": ("titulo", "data"), "eventos": ("titulo", "data"), "obras": ("titulo",),
                "documentos": ("titulo",), "oportunidades": ("titulo",), "locais": ("nome",), "lugares": ("nome", "tipo"),
                "direcao": ("cargo",), "talentos": ("nome", "oficio", "area"), "espacos": ("nome",), "accoes": ("titulo", "data"), "fazendas": ("nome", "produtos"), "ofertas": ("produto", "quantidade"),
                "propostas": ("titulo", "descricao"), "inqueritos": ("pergunta", "opcoes"), "servicos": ("nome", "categoria")}
NUMERICAS = {"lotacao", "vagas", "horas", "area_ha", "lat", "lng", "ordem", "activo", "progresso", "prazo_dias"}
ESTADOS_CONTEUDO = {"talentos": ("publicada", "por_aprovar", "oculta"), "accoes": ("aberta", "encerrada"), "fazendas": ("publicada", "por_aprovar", "oculta"), "ofertas": ("publicada", "por_aprovar", "oculta"),
                    "propostas": ("por_aprovar", "em_votacao", "aceite", "nao_aceite", "oculta"),
                    "obras": ("planeada", "contratada", "em_curso", "concluida", "parada")}
SO_EDITAR = ("servicos", "ofertas", "propostas", "talentos")


def filtro_area(p, coluna="s.area"):
    """Limita as listas ao departamento do técnico."""
    if p.eu["papel"] == "tecnico" and p.eu["departamento"]:
        return f"{coluna}=?", [p.eu["departamento"]]
    return "1=1", []


@rota("GET", "/api/admin/resumo", EQUIPA)
def resumo(p):
    onde, args = filtro_area(p)
    um = lambda sql, *a: p.con.execute(sql, a).fetchone()[0]
    base = f"FROM pedidos p JOIN servicos s ON s.id=p.servico_id JOIN utilizadores u ON u.id=p.utilizador_id WHERE {onde} AND "
    conta = lambda cond, *a: um("SELECT COUNT(*) " + base + cond, *args, *a)
    hoje, trimestre = date.today().isoformat(), (date.today() - timedelta(days=90)).isoformat()

    segunda = date.today() - timedelta(days=date.today().weekday())
    inicios = [segunda - timedelta(weeks=n) for n in range(11, -1, -1)]
    entradas = [date.fromisoformat(x[0][:10]) for x in p.con.execute("SELECT p.criado " + base + "p.criado>=?", (*args, inicios[0].isoformat()))]
    return {
        "por_atribuir": conta(f"p.responsavel_id IS NULL AND p.estado IN {ABERTOS}"),
        "abertos": conta(f"p.estado IN {ABERTOS}"),
        "atrasados": conta(f"p.limite<? AND p.estado IN {ABERTOS}", hoje),
        "meus": conta(f"p.responsavel_id=? AND p.estado IN {ABERTOS}", p.eu["id"]),
        "dias_medio": um("SELECT ROUND(AVG(julianday(p.actualizado)-julianday(p.criado)),1) " + base + "p.estado='concluido' AND p.criado>=?", *args, trimestre),
        "ocorrencias": um("SELECT COUNT(*) FROM ocorrencias WHERE estado IN ('recebida','em_resolucao')"),
        "aprovar_em": next((t for t in ("talentos", "fazendas", "ofertas", "propostas") if um(f"SELECT COUNT(*) FROM {t} WHERE estado='por_aprovar'")), "propostas"),
        "por_aprovar": um("SELECT (SELECT COUNT(*) FROM fazendas WHERE estado='por_aprovar')+(SELECT COUNT(*) FROM talentos WHERE estado='por_aprovar')+(SELECT COUNT(*) FROM ofertas WHERE estado='por_aprovar')"
                          "+(SELECT COUNT(*) FROM propostas WHERE estado='por_aprovar')"),
        "interesses": um("SELECT COUNT(*) FROM interesses WHERE tratado=0"),
        "por_confirmar": um("SELECT COUNT(*) FROM pagamentos WHERE estado='em_verificacao'"),
        "caducam": um("SELECT COUNT(*) FROM estabelecimentos WHERE estado='licenciado' AND validade<>'' AND validade<=date('now','+30 days')"),
        "marcacoes_hoje": um("SELECT COUNT(*) FROM marcacoes WHERE data=?", hoje),
        "por_semana": [{"semana": i.isoformat(), "total": sum(i <= d < i + timedelta(days=7) for d in entradas)} for i in inicios],
        "por_servico": linhas(p.con.execute("SELECT s.nome, COUNT(*) total " + base + "p.criado>=? GROUP BY s.id ORDER BY total DESC LIMIT 8", (*args, trimestre))),
        "urgentes": linhas(p.con.execute("SELECT p.ref,p.estado,p.limite,s.nome servico,u.nome " + base + f"p.estado IN {ABERTOS} ORDER BY p.limite LIMIT 6", args)),
        "perguntas": linhas(p.con.execute("SELECT id,texto,criado FROM perguntas ORDER BY id DESC LIMIT 10")),
    }


# ---------- Pedidos ----------

@rota("GET", "/api/admin/pedidos", EQUIPA)
def todos_pedidos(p):
    onde, args = filtro_area(p)
    vista, q = p.q.get("vista", "abertos"), p.q.get("q", "").strip()
    if vista in ESTADOS:
        onde, args = onde + " AND p.estado=?", args + [vista]
    elif vista != "todos":
        onde += f" AND p.estado IN {ABERTOS}"
        if vista == "meus":
            onde, args = onde + " AND p.responsavel_id=?", args + [p.eu["id"]]
        elif vista == "atrasados":
            onde, args = onde + " AND p.limite<?", args + [date.today().isoformat()]
        elif vista == "por_atribuir":
            onde += " AND p.responsavel_id IS NULL"
    if q:
        onde, args = onde + " AND (p.ref LIKE ? OR u.nome LIKE ? OR u.telefone LIKE ? OR s.nome LIKE ?)", args + [f"%{q}%"] * 4
    return linhas(p.con.execute(
        "SELECT p.ref,p.estado,p.criado,p.limite,p.origem,s.nome servico,u.nome,r.nome responsavel FROM pedidos p JOIN servicos s ON s.id=p.servico_id "
        f"JOIN utilizadores u ON u.id=p.utilizador_id LEFT JOIN utilizadores r ON r.id=p.responsavel_id WHERE {onde} ORDER BY p.criado DESC LIMIT 400", args))


@rota("GET", "/api/admin/equipa", EQUIPA)
def equipa(p):
    return linhas(p.con.execute("SELECT id,nome,departamento FROM utilizadores WHERE papel IN ('tecnico','admin') ORDER BY nome"))


FRASES_ESTADO = {"em_analise": "está em análise", "pendente": "precisa de algo da sua parte", "aprovado": "foi aprovado",
                 "concluido": "está concluído", "rejeitado": "foi recusado", "submetido": "voltou ao início"}


@rota("POST", r"/api/admin/pedidos/([\w-]+)", EQUIPA)
def tratar_pedido(p, ref):
    x, d = obter_pedido(p, ref), p.json()
    estado, nota = d.get("estado"), texto(d, "nota", "mensagem", 1500, False)
    if estado not in ESTADOS:
        raise Erro(400, "Escolha o estado do pedido.")
    if estado in ("pendente", "rejeitado") and not nota:
        raise Erro(400, "Explique ao munícipe o que falta ou o motivo da recusa.")
    documento, codigo = x["documento"], x["codigo"]
    if estado == "concluido":
        if p.con.execute("SELECT 1 FROM pagamentos WHERE pedido_id=? AND estado IN ('por_pagar','em_verificacao')", (x["id"],)).fetchone():
            raise Erro(400, "Há um pagamento por confirmar. Confirme-o ou anule-o antes de concluir.")
        codigo = codigo or novo_codigo()
        documento = texto(d, "documento", "documento", 6000, False)
    p.con.execute("UPDATE pedidos SET estado=?,codigo=?,documento=?,responsavel_id=COALESCE(responsavel_id,?),actualizado=? WHERE id=?",
                  (estado, codigo, documento, p.eu["id"], agora(), x["id"]))
    evento(p, x["id"], estado, nota)
    notificar(p, x["utilizador_id"], f"O seu pedido «{x['servico']}» {FRASES_ESTADO[estado]}.", "/pedido/" + ref)
    if estado == "concluido":
        licenciar(p, x)
    anotar(p, f"Mudou o estado para «{estado.replace('_', ' ')}»", ref)
    return {"ok": True}


def licenciar(p, x):
    """Um alvará concluído põe o estabelecimento na lista dos licenciados."""
    if x["servico_id"] not in ("alvara-comercial", "regularizar-negocio"):
        return
    r = p.con.execute("UPDATE estabelecimentos SET estado='licenciado',licenca=? WHERE pedido_id=?", (x["ref"], x["id"]))
    if not r.rowcount:
        v = json.loads(x["dados"])
        exemplo = p.con.execute("SELECT exemplo FROM utilizadores WHERE id=?", (x["utilizador_id"],)).fetchone()[0]
        p.con.execute("INSERT INTO estabelecimentos(nome,actividade,area_m2,responsavel,telefone,morada,estado,licenca,pedido_id,exemplo,criado) "
                      "VALUES(?,?,?,?,?,?,'licenciado',?,?,?,?)",
                      (v["estabelecimento"], v["actividade"], numero(v["area_m2"], "área"), x["nome"], x["telefone"], v["morada"],
                       x["ref"], x["id"], exemplo, agora()))


@rota("POST", r"/api/admin/pedidos/([\w-]+)/atribuir", EQUIPA)
def atribuir(p, ref):
    x, d = obter_pedido(p, ref), p.json()
    limite = str(d.get("limite") or x["limite"])
    if not re.fullmatch(r"\d{4}-\d\d-\d\d", limite):
        raise Erro(400, "A data limite não é válida.")
    r = None
    if d.get("responsavel_id"):
        r = p.con.execute("SELECT id,nome FROM utilizadores WHERE id=? AND papel IN ('tecnico','admin')", (str(d["responsavel_id"]),)).fetchone()
        if not r:
            raise Erro(400, "Escolha alguém da equipa.")
    p.con.execute("UPDATE pedidos SET responsavel_id=?,limite=? WHERE id=?", (r and r["id"], limite, x["id"]))
    if r and r["id"] != p.eu["id"]:
        notificar(p, r["id"], f"Foi-lhe atribuído o pedido {ref}.", "/gestao/pedido/" + ref)
    anotar(p, f"Atribuiu o pedido a {r['nome'] if r else 'ninguém'}", ref)
    return {"ok": True}


@rota("POST", r"/api/admin/pedidos/([\w-]+)/notas", EQUIPA)
def nota_interna(p, ref):
    x = obter_pedido(p, ref)
    p.con.execute("INSERT INTO notas_internas(pedido_id,texto,autor,criado) VALUES(?,?,?,?)",
                  (x["id"], texto(p.json(), "texto", "nota", 2000), p.eu["nome"], agora()))
    return {"ok": True}


@rota("POST", r"/api/admin/pedidos/([\w-]+)/pagamentos", EQUIPA)
def emitir_guia(p, ref):
    x, d = obter_pedido(p, ref), p.json()
    valor = numero(d.get("valor"), "valor")
    if not valor or valor <= 0:
        raise Erro(400, "Escreva o valor a pagar.")
    p.con.execute("INSERT INTO pagamentos(pedido_id,descricao,valor,referencia,criado,actualizado) VALUES(?,?,?,?,?,?)",
                  (x["id"], texto(d, "descricao", "descrição", 200), valor, texto(d, "referencia", "referência de pagamento", 60), agora(), agora()))
    notificar(p, x["utilizador_id"], f"Tem uma guia de pagamento no pedido «{x['servico']}».", "/pedido/" + ref)
    anotar(p, f"Emitiu guia de {valor:.0f} Kz", ref)
    return {"ok": True}


@rota("POST", r"/api/admin/pagamentos/(\d+)", EQUIPA)
def decidir_pagamento(p, gid):
    g = p.con.execute("SELECT g.*,p.ref,p.utilizador_id FROM pagamentos g JOIN pedidos p ON p.id=g.pedido_id WHERE g.id=?", (gid,)).fetchone()
    if not g:
        raise Erro(404, "Pagamento não encontrado.")
    obter_pedido(p, g["ref"])
    estado = p.json().get("estado")
    frases = {"confirmado": "O seu pagamento foi confirmado.", "anulado": "A guia de pagamento foi anulada.",
              "por_pagar": "O comprovativo não foi aceite. Envie outro, por favor."}
    if estado not in frases:
        raise Erro(400, "Escolha o estado do pagamento.")
    p.con.execute("UPDATE pagamentos SET estado=?,actualizado=? WHERE id=?", (estado, agora(), gid))
    notificar(p, g["utilizador_id"], frases[estado], "/pedido/" + g["ref"])
    anotar(p, f"Pagamento de {g['valor']:.0f} Kz: {estado.replace('_', ' ')}", g["ref"])
    return {"ok": True}


@rota("POST", "/api/admin/balcao", EQUIPA)
def balcao(p):
    """Pedido feito ao balcão por quem não usa a internet. Cria a conta, se ainda não existir."""
    d = p.json()
    tel = telefone(d.get("telefone"))
    u, senha = p.con.execute("SELECT * FROM utilizadores WHERE telefone=?", (tel,)).fetchone(), None
    if not u:
        senha = secrets.token_urlsafe(6)
        uid = p.con.execute("INSERT INTO utilizadores(nome,telefone,bi,bairro,senha,criado) VALUES(?,?,?,?,?,?)",
                            (texto(d, "nome", "nome completo", 120), tel, texto(d, "bi", "BI", 30, False),
                             texto(d, "bairro", "bairro", 80), cifrar(senha), agora())).lastrowid
        u = p.con.execute("SELECT * FROM utilizadores WHERE id=?", (uid,)).fetchone()
    ref = abrir_pedido(p, u, d, "balcao")
    anotar(p, "Registou um pedido no balcão", ref)
    return {"ref": ref, "nome": u["nome"], "senha": senha}


# ---------- Ocorrências, agenda e contactos ----------

@rota("GET", "/api/admin/ocorrencias", EQUIPA)
def todas_ocorrencias(p):
    return linhas(p.con.execute("SELECT o.*,u.nome,u.telefone FROM ocorrencias o LEFT JOIN utilizadores u ON u.id=o.utilizador_id "
                                "ORDER BY o.estado IN ('resolvida','arquivada'), o.criado DESC LIMIT 400"))


@rota("GET", r"/api/admin/ocorrencias/(\d+)/foto", EQUIPA)
def foto_da_ocorrencia(p, oid):
    x = p.con.execute("SELECT foto FROM ocorrencias WHERE id=? AND foto<>''", (oid,)).fetchone()
    if not x:
        raise Erro(404, "Sem fotografia.")
    return Ficheiro((ANEXOS / x["foto"]).read_bytes(), TIPOS["." + x["foto"].rsplit(".", 1)[-1]], [("Cache-Control", "private, no-store")])


@rota("POST", r"/api/admin/ocorrencias/(\d+)", EQUIPA)
def tratar_ocorrencia(p, oid):
    d = p.json()
    if d.get("estado") not in ESTADOS_OCORRENCIA:
        raise Erro(400, "Escolha o estado.")
    x = p.con.execute("SELECT * FROM ocorrencias WHERE id=?", (oid,)).fetchone()
    if not x:
        raise Erro(404, "Ocorrência não encontrada.")
    p.con.execute("UPDATE ocorrencias SET estado=?,resposta=?,actualizado=? WHERE id=?",
                  (d["estado"], texto(d, "resposta", "resposta", 1500, False), agora(), oid))
    notificar(p, x["utilizador_id"], f"Há novidades sobre o problema {x['ref']}.", "/ocorrencias?ref=" + x["ref"])
    anotar(p, f"Ocorrência: {d['estado'].replace('_', ' ')}", x["ref"])
    return {"ok": True}


@rota("GET", "/api/admin/marcacoes", EQUIPA)
def todas_marcacoes(p):
    onde, args = filtro_area(p, "m.area")
    return linhas(p.con.execute("SELECT m.*,u.nome,u.telefone FROM marcacoes m JOIN utilizadores u ON u.id=m.utilizador_id "
                                f"WHERE m.data>=date('now','localtime','-7 days') AND {onde} ORDER BY m.data,m.hora LIMIT 500", args))


@rota("POST", r"/api/admin/marcacoes/(\d+)", EQUIPA)
def marcar_presenca(p, mid):
    estado = p.json().get("estado")
    if estado not in ("marcada", "atendida", "faltou"):
        raise Erro(400, "Escolha o estado.")
    p.con.execute("UPDATE marcacoes SET estado=? WHERE id=?", (estado, mid))
    return {"ok": True}


@rota("GET", "/api/admin/interesses", EQUIPA)
def todos_interesses(p):
    return linhas(p.con.execute("SELECT i.*,COALESCE(f.contacto,u.telefone,'') produtor FROM interesses i LEFT JOIN fazendas f ON f.id=i.fazenda_id "
                                "LEFT JOIN ofertas o ON o.id=i.oferta_id LEFT JOIN utilizadores u ON u.id=o.utilizador_id ORDER BY i.tratado,i.id DESC LIMIT 300"))


@rota("POST", r"/api/admin/interesses/(\d+)", EQUIPA)
def tratar_interesse(p, iid):
    p.con.execute("UPDATE interesses SET tratado=1 WHERE id=?", (iid,))
    return {"ok": True}


@rota("DELETE", r"/api/admin/perguntas/(\d+)", EQUIPA)
def apagar_pergunta(p, qid):
    p.con.execute("DELETE FROM perguntas WHERE id=?", (qid,))
    return {"ok": True}


# ---------- Fiscalização ----------

@rota("GET", "/api/admin/estabelecimentos", EQUIPA)
def estabelecimentos(p):
    return linhas(p.con.execute("SELECT e.*,p.ref,(SELECT MAX(data) FROM visitas v WHERE v.estabelecimento_id=e.id) ultima_visita "
                                "FROM estabelecimentos e LEFT JOIN pedidos p ON p.id=e.pedido_id ORDER BY e.estado='licenciado', e.id DESC LIMIT 1000"))


@rota("GET", r"/api/admin/estabelecimentos/(\d+)", EQUIPA)
def ver_estabelecimento(p, eid):
    e = p.con.execute("SELECT e.*,p.ref FROM estabelecimentos e LEFT JOIN pedidos p ON p.id=e.pedido_id WHERE e.id=?", (eid,)).fetchone()
    if not e:
        raise Erro(404, "Estabelecimento não encontrado.")
    return {**dict(e), "visitas": linhas(p.con.execute("SELECT * FROM visitas WHERE estabelecimento_id=? ORDER BY data DESC,id DESC", (eid,)))}


@rota("POST", r"/api/admin/estabelecimentos(?:/(\d+))?", EQUIPA)
def guardar_estabelecimento(p, eid):
    d = p.json()
    lat, lng = coordenadas(d)
    if d.get("estado") not in ESTADOS_ESTABELECIMENTO:
        raise Erro(400, "Escolha a situação da licença.")
    v = {"nome": texto(d, "nome", "nome", 120), "actividade": texto(d, "actividade", "actividade", 120), "area_m2": numero(d.get("area_m2"), "área"),
         "responsavel": texto(d, "responsavel", "responsável", 120, False), "telefone": texto(d, "telefone", "telefone", 30, False),
         "morada": texto(d, "morada", "morada", 200), "lat": lat, "lng": lng, "estado": d["estado"],
         "licenca": texto(d, "licenca", "número da licença", 60, False), "validade": texto(d, "validade", "validade", 10, False)}
    if eid:
        p.con.execute(f"UPDATE estabelecimentos SET {','.join(c + '=?' for c in v)} WHERE id=?", [*v.values(), eid])
    else:
        v["criado"] = agora()
        eid = p.con.execute(f"INSERT INTO estabelecimentos({','.join(v)}) VALUES({','.join('?' * len(v))})", list(v.values())).lastrowid
    anotar(p, "Guardou um estabelecimento", v["nome"])
    return {"id": int(eid)}


@rota("POST", r"/api/admin/estabelecimentos/(\d+)/visitas", EQUIPA)
def registar_visita(p, eid):
    d = p.json()
    e = p.con.execute("SELECT * FROM estabelecimentos WHERE id=?", (eid,)).fetchone()
    if not e:
        raise Erro(404, "Estabelecimento não encontrado.")
    if d.get("resultado") not in RESULTADOS_VISITA:
        raise Erro(400, "Escolha o resultado da visita.")
    p.con.execute("INSERT INTO visitas(estabelecimento_id,data,resultado,nota,autor) VALUES(?,?,?,?,?)",
                  (eid, date.today().isoformat(), d["resultado"], texto(d, "nota", "observações", 1500, False), p.eu["nome"]))
    if d["resultado"] == "encerramento":
        p.con.execute("UPDATE estabelecimentos SET estado='encerrado' WHERE id=?", (eid,))
    anotar(p, f"Visita de fiscalização: {d['resultado']}", e["nome"])
    return {"ok": True}


# ---------- Conteúdos ----------

AUTOR = ",(SELECT nome||' · '||telefone FROM utilizadores u WHERE u.id=t.utilizador_id) autor"


@rota("GET", r"/api/admin/conteudo/(\w+)", EQUIPA)
def listar_conteudo(p, tabela):
    if tabela not in CONTEUDO:
        raise Erro(404, "Não encontrado.")
    quanto = ("(SELECT group_concat(x.produto||CASE WHEN x.quantidade IS NULL THEN '' ELSE ': '||rtrim(rtrim(printf('%.2f',x.quantidade),'0'),'.')||' '||x.unidade END||"
              "CASE WHEN x.imediata THEN ' (entrega já)' ELSE '' END,'; ') FROM producoes x WHERE x.fazenda_id=t.id)")
    extra = {"talentos": AUTOR, "fazendas": AUTOR + f",{quanto} tem", "ofertas": AUTOR, "propostas": AUTOR + ",(SELECT COUNT(*) FROM apoios a WHERE a.proposta_id=t.id) apoios"}.get(tabela, "")
    return linhas(p.con.execute(f"SELECT t.*{extra} FROM {tabela} t ORDER BY {'t.data DESC,' if tabela in ('noticias', 'eventos') else ''} t.rowid DESC"))


def valores_conteudo(tabela, d):
    saida = {}
    for c in CONTEUDO[tabela]:
        if c not in d:
            continue
        if c in NUMERICAS:
            saida[c] = numero(d[c], c)
            if saida[c] is None and c in ("ordem", "activo", "prazo_dias"):
                saida[c] = 10 if c == "prazo_dias" else 0
            if saida[c] is None and c == "horas":
                saida[c] = 3
        else:
            saida[c] = texto(d, c, c, 10000, c in OBRIGATORIAS[tabela]).replace("\r\n", "\n")
    if saida.get("fonte") and not re.match(r"https?://|/fotos/[0-9a-f]{32}\.pdf$", saida["fonte"]):
        raise Erro(400, "A ligação tem de ser um endereço que comece por https://")
    if saida.get("foto") and not re.fullmatch(r"/(fotos|img)/[\w-]+\.(jpg|png|webp)", saida["foto"]):
        raise Erro(400, "Fotografia inválida.")
    if "estado" in saida and saida["estado"] not in ESTADOS_CONTEUDO[tabela]:
        raise Erro(400, "Estado inválido.")
    return saida


@rota("POST", r"/api/admin/conteudo/(\w+)", ADMIN)
def criar_conteudo(p, tabela):
    if tabela not in CONTEUDO or tabela in SO_EDITAR:
        raise Erro(404, "Não encontrado.")
    v = valores_conteudo(tabela, {**{c: "" for c in OBRIGATORIAS[tabela]}, **p.json()})
    p.con.execute(f"INSERT INTO {tabela}({','.join(v)}) VALUES({','.join('?' * len(v))})", list(v.values()))
    anotar(p, f"Criou em {tabela}", v[OBRIGATORIAS[tabela][0]])
    return {"ok": True}


PAGINAS = {"talentos": "/passe", "propostas": "/participar", "ofertas": "/mercado", "fazendas": "/minhas-fazendas"}


@rota("POST", r"/api/admin/conteudo/(\w+)/([\w-]+)", ADMIN)
def editar_conteudo(p, tabela, cid):
    if tabela not in CONTEUDO:
        raise Erro(404, "Não encontrado.")
    v = valores_conteudo(tabela, p.json())
    antes = p.con.execute(f"SELECT * FROM {tabela} WHERE id=?", (cid,)).fetchone()
    if not antes or not v:
        raise Erro(404, "Não encontrado.")
    p.con.execute(f"UPDATE {tabela} SET {','.join(c + '=?' for c in v)} WHERE id=?", [*v.values(), cid])
    titulo = antes[OBRIGATORIAS[tabela][0]]
    if tabela in PAGINAS and v.get("estado", antes["estado"]) != antes["estado"]:
        notificar(p, antes["utilizador_id"], f"«{titulo}» passou a: {v['estado'].replace('_', ' ')}.", PAGINAS[tabela])
    anotar(p, f"Editou em {tabela}", titulo)
    return {"ok": True}


@rota("DELETE", r"/api/admin/conteudo/(\w+)/(\d+)", ADMIN)
def apagar_conteudo(p, tabela, cid):
    if tabela not in CONTEUDO or tabela == "servicos":
        raise Erro(404, "Não encontrado.")
    p.con.execute(f"DELETE FROM {tabela} WHERE id=?", (cid,))
    anotar(p, f"Apagou em {tabela}", cid)
    return {"ok": True}


@rota("POST", "/api/admin/fotos", ADMIN)
def guardar_foto(p):
    nome, _ = guardar(p.corpo(), FOTOS, DOCUMENTOS, "O ficheiro tem de ser JPG, PNG, WEBP ou PDF.")
    return {"foto": "/fotos/" + nome}


# ---------- Utilizadores, definições, registo ----------

@rota("GET", "/api/admin/utilizadores", ADMIN)
def listar_utilizadores(p):
    return linhas(p.con.execute("SELECT id,nome,telefone,bairro,papel,departamento,criado FROM utilizadores "
                                "ORDER BY papel<>'admin',papel<>'tecnico',id DESC LIMIT 1000"))


@rota("POST", r"/api/admin/utilizadores/(\d+)", ADMIN)
def editar_utilizador(p, uid):
    d = p.json()
    if int(uid) == p.eu["id"]:
        raise Erro(400, "Não pode alterar a sua própria conta aqui.")
    u = p.con.execute("SELECT nome FROM utilizadores WHERE id=?", (uid,)).fetchone()
    if not u:
        raise Erro(404, "Conta não encontrada.")
    if d.get("nova_senha"):
        senha = secrets.token_urlsafe(8)
        p.con.execute("UPDATE utilizadores SET senha=? WHERE id=?", (cifrar(senha), uid))
        p.con.execute("DELETE FROM sessoes WHERE utilizador_id=?", (uid,))
        anotar(p, "Criou nova palavra-passe", u["nome"])
        return {"senha": senha}
    area = str(d.get("departamento") or "")
    if d.get("papel") not in ("municipe", "tecnico", "admin") or (area and area not in config(p.con)["areas_atendimento"]):
        raise Erro(400, "Papel ou departamento inválido.")
    p.con.execute("UPDATE utilizadores SET papel=?,departamento=? WHERE id=?", (d["papel"], area, uid))
    anotar(p, f"Mudou o acesso para {d['papel']}", u["nome"])
    return {"ok": True}


DEFINICOES = ("lema", "contactos.morada", "contactos.telefone", "contactos.whatsapp", "contactos.email", "contactos.horario", "pagamentos.instrucoes")


@rota("POST", "/api/admin/definicoes", ADMIN)
def mudar_definicoes(p):
    d = p.json()
    for c in DEFINICOES:
        if c in d:
            p.con.execute("INSERT INTO definicoes VALUES(?,?) ON CONFLICT(chave) DO UPDATE SET valor=excluded.valor", (c, texto(d, c, c, 1000, False)))
    anotar(p, "Mudou as definições do portal")
    return {"ok": True}


@rota("GET", "/api/admin/exemplos", ADMIN)
def ha_exemplos(p):
    return {"ha": bool(p.con.execute("SELECT 1 FROM utilizadores WHERE exemplo=1").fetchone())}


@rota("DELETE", "/api/admin/exemplos", ADMIN)
def apagar_exemplos(p):
    exemplos.apagar(p.con)
    usados = {x[0] for x in p.con.execute("SELECT ficheiro FROM anexos UNION SELECT foto FROM ocorrencias")}
    for f in ANEXOS.iterdir():
        if f.name not in usados:
            f.unlink()
    anotar(p, "Apagou os processos de exemplo")
    return {"ok": True}


@rota("GET", "/api/admin/registo", ADMIN)
def ver_registo(p):
    return linhas(p.con.execute("SELECT * FROM registo ORDER BY id DESC LIMIT 300"))


# ---------- Relatórios ----------

def periodo(p):
    hoje = date.today()
    de, ate = p.q.get("de") or hoje.replace(day=1).isoformat(), p.q.get("ate") or hoje.isoformat()
    try:
        return date.fromisoformat(de).isoformat(), date.fromisoformat(ate).isoformat(), (date.fromisoformat(ate) + timedelta(days=1)).isoformat()
    except (ValueError, OverflowError):
        raise Erro(400, "As datas não são válidas.")


@rota("GET", "/api/admin/relatorio", EQUIPA)
def relatorio(p):
    de, ate, fim = periodo(p)
    t = lambda sql: linhas(p.con.execute(sql, (de, fim)))
    return {
        "de": de, "ate": ate,
        "servicos": t("SELECT s.nome, COUNT(*) recebidos, SUM(p.estado='concluido') concluidos, SUM(p.estado='rejeitado') recusados, "
                      "SUM(p.origem='balcao') balcao, ROUND(AVG(CASE WHEN p.estado='concluido' THEN julianday(p.actualizado)-julianday(p.criado) END),1) dias "
                      "FROM pedidos p JOIN servicos s ON s.id=p.servico_id WHERE p.criado>=? AND p.criado<? GROUP BY s.id ORDER BY recebidos DESC"),
        "ocorrencias": t("SELECT categoria nome, COUNT(*) recebidas, SUM(estado='resolvida') resolvidas FROM ocorrencias "
                         "WHERE criado>=? AND criado<? GROUP BY categoria ORDER BY recebidas DESC"),
        "pagamentos": t("SELECT COUNT(*) total, COALESCE(SUM(valor),0) valor FROM pagamentos WHERE estado='confirmado' AND actualizado>=? AND actualizado<?")[0],
        "contas": t("SELECT COUNT(*) total FROM utilizadores WHERE papel='municipe' AND criado>=? AND criado<?")[0]["total"],
        "atendimentos": t("SELECT COUNT(*) total, SUM(estado='atendida') atendidas, SUM(estado='faltou') faltas FROM marcacoes WHERE data>=? AND data<?")[0],
        "visitas": t("SELECT resultado nome, COUNT(*) total FROM visitas WHERE data>=? AND data<? GROUP BY resultado"),
    }


EXPORTAR = {
    "pedidos": ("SELECT p.ref,s.nome,u.nome,u.telefone,u.bairro,p.estado,r.nome,p.origem,p.criado,p.limite,p.actualizado FROM pedidos p JOIN servicos s ON s.id=p.servico_id "
                "JOIN utilizadores u ON u.id=p.utilizador_id LEFT JOIN utilizadores r ON r.id=p.responsavel_id WHERE {} AND p.criado>=? AND p.criado<? ORDER BY p.id",
                ("Referência", "Serviço", "Munícipe", "Telefone", "Bairro", "Estado", "Responsável", "Origem", "Entrada", "Prazo interno", "Última alteração")),
    "ocorrencias": ("SELECT ref,categoria,descricao,local,lat,lng,estado,resposta,criado FROM ocorrencias WHERE {} AND criado>=? AND criado<? ORDER BY id",
                    ("Referência", "Tipo", "Descrição", "Local", "Latitude", "Longitude", "Estado", "Resposta", "Entrada")),
    "estabelecimentos": ("SELECT nome,actividade,area_m2,responsavel,telefone,morada,estado,licenca,validade,criado FROM estabelecimentos WHERE {} AND criado>=? AND criado<? ORDER BY nome",
                         ("Nome", "Actividade", "Área (m²)", "Responsável", "Telefone", "Morada", "Situação", "Licença", "Validade", "Registado")),
}


@rota("GET", r"/api/admin/exportar/(\w+)", EQUIPA)
def exportar(p, nome):
    if nome not in EXPORTAR:
        raise Erro(404, "Não encontrado.")
    de, ate, fim = periodo(p)
    sql, titulos = EXPORTAR[nome]
    onde, args = filtro_area(p) if nome == "pedidos" else ("1=1", [])
    saida = io.StringIO()
    w = csv.writer(saida, delimiter=";")
    w.writerow(titulos)
    for linha in p.con.execute(sql.format(onde), (*args, de, fim)):
        # Um texto que comece por = + - @ seria lido como fórmula pelo Excel.
        w.writerow(["'" + v if isinstance(v, str) and v.startswith(("=", "+", "-", "@")) else v for v in linha])
    anotar(p, f"Exportou {nome}", f"{de} a {ate}")
    return Ficheiro(saida.getvalue().encode("utf-8-sig"), "text/csv; charset=utf-8",
                    [("Content-Disposition", f'attachment; filename="{CONFIG["id"]}-{nome}-{de}-{ate}.csv"'), ("Cache-Control", "no-store")])
