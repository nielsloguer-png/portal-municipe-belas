"""Vida na cidade: o estado do bairro, juventude, talentos, espaços, e voluntariado."""
import hashlib
from datetime import date, datetime, timedelta
from statistics import median

from .base import CONFIG, FOTOS, agora, novo_codigo
from .web import EQUIPA, Erro, anotar, guardar, limitar, linhas, notificar, numero, rota, texto

TEMAS = {"agua": "Água", "luz": "Luz", "lixo": "Lixo"}
AREAS_TALENTO = ("Casa e reparações", "Beleza e moda", "Tecnologia e design", "Som, imagem e eventos", "Explicações e cursos",
                 "Comida e doces", "Motos e entregas", "Arte e música", "Outro")
IDADES = (15, 35)


# ---------- O que todos podem ver ----------

def dados_publicos(p):
    return {
        "bairros": estado_bairros(p),
        "talentos": linhas(p.con.execute("SELECT id,nome,oficio,area,bairro,descricao,preco,ligacao,foto,exemplo FROM talentos WHERE estado='publicada' ORDER BY exemplo, id DESC LIMIT 200")),
        "espacos": linhas(p.con.execute("SELECT * FROM espacos WHERE activo=1 ORDER BY id")),
        "accoes": linhas(p.con.execute("SELECT a.*,(SELECT COUNT(*) FROM inscricoes i WHERE i.accao_id=a.id) inscritos FROM accoes a "
                                       "WHERE a.estado='aberta' AND a.data>=date('now','localtime') ORDER BY a.data,a.id")),
    }


def estado_bairros(p):
    """Para cada bairro: a última resposta da maioria nas últimas 48 horas e o preço da água nos últimos 14 dias."""
    limite = (datetime.now() - timedelta(hours=48)).isoformat()
    bairros = {b: {"nome": b, "temas": {}, "preco": None, "precos": 0} for b in CONFIG["bairros_sugeridos"]}
    votos = {}
    for x in p.con.execute("SELECT bairro,tema,estado,criado,exemplo FROM pulsos WHERE criado>? ORDER BY criado", (limite,)):
        v = votos.setdefault((x["bairro"], x["tema"]), {"ok": 0, "mau": 0, "quando": "", "exemplo": 0})
        v[x["estado"]] += 1
        v["quando"], v["exemplo"] = x["criado"], v["exemplo"] or x["exemplo"]
    for (b, tema), v in votos.items():
        if b in bairros:
            bairros[b]["temas"][tema] = {**v, "estado": "ok" if v["ok"] >= v["mau"] else "mau"}
    precos = {}
    for x in p.con.execute("SELECT bairro,preco FROM pulsos WHERE preco>0 AND criado>?", ((datetime.now() - timedelta(days=14)).isoformat(),)):
        precos.setdefault(x["bairro"], []).append(x["preco"])
    for b, ls in precos.items():
        if b in bairros:
            bairros[b]["preco"], bairros[b]["precos"] = round(median(ls)), len(ls)
    return list(bairros.values())


@rota("POST", "/api/pulso")
def pulso(p):
    """Qualquer morador diz como está o bairro, com ou sem conta. Uma resposta por tema de três em três horas."""
    limitar(p, "pulso", 12, 3600)
    d = p.json()
    bairro, tema, estado = str(d.get("bairro")), str(d.get("tema")), str(d.get("estado"))
    if bairro not in CONFIG["bairros_sugeridos"] or tema not in TEMAS or estado not in ("ok", "mau"):
        raise Erro(400, "Escolha o bairro e a resposta.")
    quem = f"u{p.eu['id']}" if p.eu else hashlib.sha256(p.ip.encode()).hexdigest()[:16]
    por_mil = None
    if tema == "agua" and d.get("preco") not in (None, ""):
        preco, litros = numero(d["preco"], "preço"), numero(d.get("litros"), "litros")
        if not litros or not 0 < preco / litros * 1000 < 100000:
            raise Erro(400, "Confirme o preço e a quantidade de água.")
        por_mil = round(preco / litros * 1000)
    tres = (datetime.now() - timedelta(hours=3)).isoformat()
    p.con.execute("DELETE FROM pulsos WHERE bairro=? AND tema=? AND autor=? AND criado>?", (bairro, tema, quem, tres))
    p.con.execute("INSERT INTO pulsos(bairro,tema,estado,preco,autor,criado) VALUES(?,?,?,?,?,?)", (bairro, tema, estado, por_mil, quem, agora()))
    return next(b for b in estado_bairros(p) if b["nome"] == bairro)


# ---------- Passe Jovem ----------

def idade(nascimento):
    n, h = date.fromisoformat(nascimento), date.today()
    return h.year - n.year - ((h.month, h.day) < (n.month, n.day))


def horas_certificadas(p, uid):
    return p.con.execute("SELECT COALESCE(SUM(a.horas),0) FROM inscricoes i JOIN accoes a ON a.id=i.accao_id WHERE i.utilizador_id=? AND i.presente=1", (uid,)).fetchone()[0]


@rota("GET", "/api/passe", "conta")
def meu_passe(p):
    x = p.con.execute("SELECT * FROM passes WHERE utilizador_id=?", (p.eu["id"],)).fetchone()
    return {
        "passe": dict(x, idade=idade(x["nascimento"])) if x else None, "horas": horas_certificadas(p, p.eu["id"]),
        "accoes": linhas(p.con.execute("SELECT a.id,a.titulo,a.data,a.hora,a.local,a.horas,i.presente FROM inscricoes i JOIN accoes a ON a.id=i.accao_id WHERE i.utilizador_id=? ORDER BY a.data DESC", (p.eu["id"],))),
        "reservas": linhas(p.con.execute("SELECT r.id,r.data,r.hora,r.estado,e.nome,e.local FROM reservas r JOIN espacos e ON e.id=r.espaco_id WHERE r.utilizador_id=? AND r.data>=? ORDER BY r.data,r.hora", (p.eu["id"], date.today().isoformat()))),
        "talentos": linhas(p.con.execute("SELECT id,oficio,estado FROM talentos WHERE utilizador_id=? ORDER BY id DESC", (p.eu["id"],))),
    }


@rota("POST", "/api/passe", "conta")
def pedir_passe(p):
    limitar(p, "passe", 10, 3600)
    d = p.json()
    try:
        nascimento = date.fromisoformat(str(d.get("nascimento"))).isoformat()
        anos = idade(nascimento)
    except ValueError:
        raise Erro(400, "Escreva a sua data de nascimento.")
    if not IDADES[0] <= anos <= IDADES[1]:
        raise Erro(400, f"O Passe Jovem é para quem tem entre {IDADES[0]} e {IDADES[1]} anos.")
    if anos < 18 and not d.get("autorizacao"):
        raise Erro(400, "Com menos de 18 anos, precisa da autorização do seu encarregado de educação.")
    p.con.execute("INSERT INTO passes VALUES(?,?,?,?) ON CONFLICT(utilizador_id) DO UPDATE SET nascimento=excluded.nascimento",
                  (p.eu["id"], nascimento, novo_codigo(), agora()))
    return meu_passe(p)


def verificar_passe(p, codigo):
    x = p.con.execute("SELECT s.*,u.nome FROM passes s JOIN utilizadores u ON u.id=s.utilizador_id WHERE s.codigo=?", (codigo,)).fetchone()
    if not x:
        return None
    nomes, anos = x["nome"].split(), idade(x["nascimento"])
    return {"valido": anos <= IDADES[1], "ref": "Passe Jovem", "servico": f"Passe Jovem, com {horas_certificadas(p, x['utilizador_id']):g} horas de voluntariado certificadas",
            "data": x["criado"], "titular": nomes[0] + (f" {nomes[-1][0]}." if len(nomes) > 1 else "")}


# ---------- Talentos ----------

@rota("POST", "/api/talentos", "conta")
def novo_talento(p):
    limitar(p, "talento", 6, 3600)
    d = p.json()
    if d.get("area") not in AREAS_TALENTO:
        raise Erro(400, "Escolha a área.")
    ligacao = texto(d, "ligacao", "ligação", 200, False)
    if ligacao and not ligacao.startswith("https://"):
        raise Erro(400, "A ligação tem de começar por https://")
    if p.con.execute("SELECT COUNT(*) FROM talentos WHERE utilizador_id=?", (p.eu["id"],)).fetchone()[0] >= 3:
        raise Erro(400, "Já tem 3 ofertas na montra, que é o máximo.")
    tid = p.con.execute("INSERT INTO talentos(utilizador_id,nome,oficio,area,bairro,descricao,preco,ligacao,criado) VALUES(?,?,?,?,?,?,?,?,?)",
                        (p.eu["id"], texto(d, "nome", "nome a mostrar", 60), texto(d, "oficio", "o que sabe fazer", 80), d["area"], texto(d, "bairro", "bairro", 80),
                         texto(d, "descricao", "descrição", 800), texto(d, "preco", "preço", 60, False), ligacao, agora())).lastrowid
    return {"id": tid}


@rota("POST", r"/api/talentos/(\d+)/foto", "conta")
def foto_talento(p, tid):
    limitar(p, "foto-talento", 10, 3600)
    if not p.con.execute("SELECT 1 FROM talentos WHERE id=? AND utilizador_id=?", (tid, p.eu["id"])).fetchone():
        raise Erro(404, "Não encontrado.")
    nome, _ = guardar(p.corpo(), FOTOS, (".jpg", ".png", ".webp"), "A fotografia tem de ser JPG, PNG ou WEBP.")
    p.con.execute("UPDATE talentos SET foto=?,estado='por_aprovar' WHERE id=?", ("/fotos/" + nome, tid))
    return {"foto": "/fotos/" + nome}


@rota("DELETE", r"/api/talentos/(\d+)", "conta")
def retirar_talento(p, tid):
    p.con.execute("DELETE FROM talentos WHERE id=? AND utilizador_id=?", (tid, p.eu["id"]))
    return {"ok": True}


@rota("POST", r"/api/talentos/(\d+)/contacto")
def contactar_talento(p, tid):
    limitar(p, "interesse", 8, 3600)
    t = p.con.execute("SELECT utilizador_id,oficio FROM talentos WHERE id=? AND estado='publicada'", (tid,)).fetchone()
    if not t:
        raise Erro(404, "Esta oferta já não está na montra.")
    d = p.json()
    nome, contacto, mensagem = texto(d, "nome", "nome", 120), texto(d, "contacto", "telefone ou email", 120), texto(d, "mensagem", "mensagem", 600)
    notificar(p, t["utilizador_id"], f"{nome} quer contratar «{t['oficio']}»: {mensagem} Contacto: {contacto}", "/passe")
    return {"ok": True}


# ---------- Espaços ----------

def horas_espaco(e):
    return [f"{h:02d}:00" for h in range(int(e["abre"][:2]), int(e["fecha"][:2]))]


def dia_valido(v):
    try:
        d = date.fromisoformat(str(v))
    except ValueError:
        raise Erro(400, "Escolha uma data válida.")
    if not date.today() < d <= date.today() + timedelta(days=30):
        raise Erro(400, "Escolha um dia entre amanhã e os próximos 30 dias.")
    return d.isoformat()


@rota("GET", r"/api/espacos/(\d+)/horas")
def ver_horas(p, eid):
    e = p.con.execute("SELECT * FROM espacos WHERE id=? AND activo=1", (eid,)).fetchone()
    if not e:
        raise Erro(404, "Espaço não encontrado.")
    ocupadas = {x[0] for x in p.con.execute("SELECT hora FROM reservas WHERE espaco_id=? AND data=?", (eid, dia_valido(p.q.get("data"))))}
    return [{"hora": h, "livre": h not in ocupadas} for h in horas_espaco(e)]


@rota("POST", r"/api/espacos/(\d+)/reservas", "conta")
def reservar(p, eid):
    e = p.con.execute("SELECT * FROM espacos WHERE id=? AND activo=1", (eid,)).fetchone()
    d = p.json()
    if not e or d.get("hora") not in horas_espaco(e):
        raise Erro(400, "Escolha o espaço e a hora.")
    if p.con.execute("SELECT COUNT(*) FROM reservas WHERE utilizador_id=? AND data>=?", (p.eu["id"], date.today().isoformat())).fetchone()[0] >= 3:
        raise Erro(400, "Já tem 3 reservas activas. Cancele uma para dar lugar a outros.")
    r = p.con.execute("INSERT OR IGNORE INTO reservas(espaco_id,utilizador_id,data,hora,motivo,criado) VALUES(?,?,?,?,?,?)",
                      (eid, p.eu["id"], dia_valido(d.get("data")), d["hora"], texto(d, "motivo", "para quê", 160), agora()))
    if not r.rowcount:
        raise Erro(409, "Essa hora acabou de ser reservada. Escolha outra.")
    return {"ok": True}


@rota("DELETE", r"/api/reservas/(\d+)", "conta")
def cancelar_reserva(p, rid):
    x = p.con.execute("SELECT r.*,e.nome FROM reservas r JOIN espacos e ON e.id=r.espaco_id WHERE r.id=?", (rid,)).fetchone()
    if not x or (x["utilizador_id"] != p.eu["id"] and p.eu["papel"] not in EQUIPA):
        raise Erro(404, "Reserva não encontrada.")
    p.con.execute("DELETE FROM reservas WHERE id=?", (rid,))
    if x["utilizador_id"] != p.eu["id"]:
        notificar(p, x["utilizador_id"], f"A reserva de {x['nome']}, {x['data']} às {x['hora']}, foi cancelada pela administração.", "/passe")
        anotar(p, "Cancelou reserva", f"{x['nome']} {x['data']} {x['hora']}")
    return {"ok": True}


# ---------- Voluntariado ----------

@rota("POST", r"/api/accoes/(\d+)/inscrever", "conta")
def inscrever(p, aid):
    a = p.con.execute("SELECT *,(SELECT COUNT(*) FROM inscricoes WHERE accao_id=accoes.id) n FROM accoes WHERE id=? AND estado='aberta' AND data>=date('now','localtime')", (aid,)).fetchone()
    if not a:
        raise Erro(404, "Esta acção já não está aberta.")
    if p.con.execute("DELETE FROM inscricoes WHERE accao_id=? AND utilizador_id=? AND presente=0", (aid, p.eu["id"])).rowcount:
        return {"inscrito": False, "inscritos": a["n"] - 1}
    if a["vagas"] and a["n"] >= a["vagas"]:
        raise Erro(409, "As vagas acabaram. Veja as outras acções.")
    p.con.execute("INSERT OR IGNORE INTO inscricoes VALUES(?,?,0,?)", (aid, p.eu["id"], agora()))
    return {"inscrito": True, "inscritos": a["n"] + 1}


# ---------- Gestão ----------

@rota("GET", "/api/admin/juventude", EQUIPA)
def gestao_juventude(p):
    hoje = date.today().isoformat()
    accoes = linhas(p.con.execute("SELECT id,titulo,data,hora,local,horas,vagas,estado FROM accoes ORDER BY data DESC LIMIT 40"))
    for a in accoes:
        a["inscritos"] = linhas(p.con.execute("SELECT u.id,u.nome,u.telefone,i.presente FROM inscricoes i JOIN utilizadores u ON u.id=i.utilizador_id WHERE i.accao_id=? ORDER BY u.nome", (a["id"],)))
    um = lambda sql, *a: p.con.execute(sql, a).fetchone()[0]
    return {
        "accoes": accoes, "bairros": estado_bairros(p),
        "reservas": linhas(p.con.execute("SELECT r.id,r.data,r.hora,r.motivo,e.nome espaco,u.nome,u.telefone FROM reservas r JOIN espacos e ON e.id=r.espaco_id JOIN utilizadores u ON u.id=r.utilizador_id WHERE r.data>=? ORDER BY r.data,r.hora LIMIT 60", (hoje,))),
        "numeros": {"passes": um("SELECT COUNT(*) FROM passes"), "talentos": um("SELECT COUNT(*) FROM talentos WHERE estado='publicada'"),
                    "por_aprovar": um("SELECT COUNT(*) FROM talentos WHERE estado='por_aprovar'"), "reservas": um("SELECT COUNT(*) FROM reservas WHERE data>=?", hoje),
                    "horas": um("SELECT COALESCE(SUM(a.horas),0) FROM inscricoes i JOIN accoes a ON a.id=i.accao_id WHERE i.presente=1")},
    }


@rota("POST", r"/api/admin/accoes/(\d+)/presenca", EQUIPA)
def confirmar_presenca(p, aid):
    """Só contam as horas de quem a equipa confirmou que esteve lá."""
    d = p.json()
    a = p.con.execute("SELECT titulo,horas FROM accoes WHERE id=?", (aid,)).fetchone()
    veio = int(bool(d.get("presente")))
    if not a or not p.con.execute("UPDATE inscricoes SET presente=? WHERE accao_id=? AND utilizador_id=?", (veio, aid, str(d.get("utilizador")))).rowcount:
        raise Erro(404, "Inscrição não encontrada.")
    if veio:
        notificar(p, d["utilizador"], f"Presença confirmada em «{a['titulo']}». Ganhou {a['horas']:g} horas certificadas.", "/passe")
    anotar(p, "Confirmou presença" if veio else "Retirou presença", a["titulo"])
    return {"ok": True}
