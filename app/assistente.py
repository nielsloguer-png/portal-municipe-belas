"""Assistente virtual do portal.

Responde só com o que está na base de dados do portal, por isso nunca inventa taxas, prazos ou nomes.
Funciona sem serviços externos. As perguntas sem resposta ficam guardadas para a administração ver.
"""
import re
import unicodedata

from .base import CONFIG, agora, config

VAZIAS = set("a o as os um uma uns umas de do da dos das em no na nos nas para por com e ou que qual quais como onde quando "
             "quero queria preciso fazer ter tenho meu minha meus minhas eu me se ao aos posso pode ha esta este isso "
             "tratar pedir pedido obter tirar sao ser seu sua favor gostaria saber sobre belas municipio".split())


def simplificar(t):
    t = unicodedata.normalize("NFD", t.lower())
    return "".join(c for c in t if unicodedata.category(c) != "Mn")


def raiz(p):
    p = re.sub(r"(coes|cao)$", "c", p)
    p = re.sub(r"(oes|aes)$", "ao", p)
    return re.sub(r"s$", "", p)[:8]


def termos(t):
    return {raiz(p) for p in re.findall(r"[a-z0-9]+", simplificar(t)) if p not in VAZIAS and len(p) > 1}


def kz(v):
    return f"{int(v):,}".replace(",", " ") + " Kz"


def taxa_alvara(area):
    for e in CONFIG["taxas_alvara"]["escaloes"]:
        if e["ate"] is None or area < e["ate"]:
            return e


GENERICAS = {raiz(p) for p in ("licenca", "documento", "declaracao", "registo", "cartao")}


def achar_servico(con, t):
    melhor, pontos = None, 0
    t = t - GENERICAS
    for s in con.execute("SELECT * FROM servicos WHERE activo=1"):
        p = 3 * len(t & termos(s["nome"])) + 2 * len(t & termos(s["palavras"]))
        if p > pontos:
            melhor, pontos = s, p
    return melhor, pontos


def r(texto, *acoes, contexto=None):
    return {"texto": texto, "accoes": [{"rotulo": a, "url": u} for a, u in acoes], "contexto": contexto}


ESTADOS = {"submetido": "submetido", "em_analise": "em análise", "pendente": "à espera de algo da sua parte",
           "aprovado": "aprovado", "concluido": "concluído", "rejeitado": "recusado"}


def responder(con, pergunta, utilizador=None, contexto=None):
    s = simplificar(pergunta)
    t = termos(pergunta)
    tem = lambda *ps: any(re.search(r"\b" + p, s) for p in ps)
    servico, pontos = achar_servico(con, t)

    # Estado dos pedidos do próprio munícipe
    if tem(r"estado d", "meus? pedido", "minhas? licenca", "ja esta pronto", "acompanhar", "andamento", "[a-z]{3}-20"):
        if not utilizador:
            return r("Para ver o estado dos seus pedidos, entre na sua conta.", ("Entrar", "/entrar?seguir=/conta"))
        ps = con.execute("SELECT p.ref,p.estado,s.nome FROM pedidos p JOIN servicos s ON s.id=p.servico_id "
                         "WHERE p.utilizador_id=? ORDER BY p.id DESC LIMIT 3", (utilizador["id"],)).fetchall()
        if not ps:
            return r("Ainda não fez nenhum pedido.", ("Ver serviços", "/servicos"))
        return r("Os seus pedidos mais recentes:\n" + "\n".join(f"• {p['nome']}: {ESTADOS[p['estado']]}" for p in ps),
                 *[(p["ref"], "/pedido/" + p["ref"]) for p in ps])

    # Simulação da taxa a partir da área
    m = re.search(r"(\d[\d .]*)\s*(m2|m²|metros)", pergunta.lower())
    if m and (servico is None or servico["categoria"] == "Negócios"):
        area = float(re.sub(r"[ .]", "", m.group(1)))
        e = taxa_alvara(area)
        return r(f"Para um estabelecimento com {m.group(1).strip()} m², a taxa do alvará é de {kz(e['valor'])} "
                 f"({e['rotulo']}). Actividades de baixo risco, como barbearias e salões, estão isentas do alvará.\n"
                 f"Base: Decreto Presidencial n.º 7/25.", ("Pedir alvará", "/servico/alvara-comercial"),
                 ("Abrir simulador", "/negocios"), contexto="alvara-comercial")

    if tem("bilhete", r"bi\b", "passaporte", "registo criminal", "cedula", "carta de conducao") and pontos < 5:
        return r("Esse documento não é emitido pela administração municipal. O Bilhete de Identidade, a cédula e o registo "
                 "criminal são tratados nos serviços da Justiça. O passaporte é com o SME.", ("Ver o que tratamos aqui", "/servicos"))

    # Perguntas de seguimento sobre o serviço de que se falava
    detalhe = tem("document", "papeis", "prazo", "demora", "quanto tempo", "custa", "quanto", "preco", "taxa", "pagar")
    if detalhe and pontos < 2 and contexto:
        servico = con.execute("SELECT * FROM servicos WHERE id=? AND activo=1", (contexto,)).fetchone()
        pontos = 5 if servico else 0

    # Juventude, bairro e orçamento
    if tem("passe", "cartao jovem", "juventude", "jovens?") and pontos < 5:
        return r("O Passe Jovem é para quem tem entre 15 e 35 anos. É grátis, fica no telemóvel e guarda as horas de voluntariado confirmadas pela administração.", ("Pedir o passe", "/passe"), ("Ver a área jovem", "/jovem"))
    if tem("voluntari", "mutirao", "limpar a praia"):
        return r("Inscreva-se numa acção, apareça, e as horas ficam certificadas no seu Passe Jovem.", ("Ver as acções", "/voluntariado"))
    if tem("campo", "quadra", "sala de informatica", "biblioteca", "treinar", "ensaiar", "reservar"):
        return r("Pode reservar campos e salas do município, uma hora de cada vez.", ("Ver os espaços", "/espacos"))
    if tem("contratar", "trancas", "electricista", "canalizador", "barbeiro", r"dj\b", "explicador", "biscate"):
        return r("Na montra de talentos há jovens de Belas que fazem esse trabalho. Escreve-lhes directamente.", ("Ver talentos", "/talentos"))
    if tem("cisterna", "ha agua", "falta de agua", "falta agua", "nao ha agua", "sem agua", "sem luz", "nao ha luz", "ha luz", "falta de luz", "preco da agua"):
        ps = con.execute("SELECT ROUND(AVG(preco)) FROM pulsos WHERE preco>0").fetchone()[0]
        return r("Veja o que os vizinhos dizem da água, da luz e do lixo no seu bairro, e responda também."
                 + (f" O preço médio partilhado é de {kz(ps)} por 1 000 litros de cisterna." if ps else ""), ("Ver o meu bairro", "/bairro"), ("Comunicar uma avaria", "/ocorrencias"))
    if tem("policia", "bombeiro", "emergencia", "socorro", "incendio"):
        return r("\n".join(f"{e['nome']}: {e['numero']}. {e.get('nota', '')}".strip() for e in config(con)["emergencia"]), ("Contactos do município", "/municipio#contactos"))
    if tem("obra", "projecto de agua", "abastecimento") and not (servico and pontos >= 4):
        o = con.execute("SELECT * FROM obras ORDER BY actualizado DESC LIMIT 1").fetchone()
        if o:
            return r(f"{o['titulo']}. {o['descricao']}", ("Acompanhar as obras", "/obras"))
    if tem("feriado", "fechado", "agenda", "calendario"):
        es = con.execute("SELECT titulo,data FROM eventos WHERE data>=date('now','localtime') ORDER BY data LIMIT 3").fetchall()
        return r("Próximas datas:\n" + "\n".join(f"• {e['data'][8:]}/{e['data'][5:7]}/{e['data'][:4]}: {e['titulo']}" for e in es), ("Abrir a agenda", "/agenda"))
    if tem("emprego", "curso", "formacao", "financiamento", "credito", "vaga"):
        os_ = con.execute("SELECT titulo,entidade FROM oportunidades LIMIT 4").fetchall()
        return r("\n".join(f"• {o['titulo']} ({o['entidade']})" for o in os_), ("Ver oportunidades", "/oportunidades"))
    if tem("proposta", "sugest", "votar", "orcamento", "participar", "inquerito"):
        return r("Pode apresentar uma proposta para o seu bairro, apoiar as dos outros e responder ao inquérito da administração.",
                 ("Participar", "/participar"))
    if tem("pagar", "pagamento", "rupe", "comprovativo") and pontos < 3:
        return r(config(con)["pagamentos"]["instrucoes"], ("Os meus pedidos", "/conta"))

    if tem("reclama", "denuncia", "buraco", "lixo", "iluminac", "avaria", "esgoto", "ocorrencia", "falta de agua", "falta de luz"):
        return r("Pode comunicar o problema no portal, com ou sem conta. Recebe uma referência para acompanhar a resposta.",
                 ("Comunicar um problema", "/ocorrencias"))
    if tem("marcar", "marcacao", "agendar", "atendimento", "audiencia"):
        return r("Pode marcar dia e hora para ser atendido, sem ficar na fila.", ("Marcar atendimento", "/marcacoes"))
    if tem("verificar", "autentic", "falso", "codigo"):
        return r("Cada processo concluído tem um código. Escreva-o na página de verificação para confirmar se é verdadeiro.",
                 ("Verificar um código", "/verificar"))

    if servico and pontos >= 2:
        docs = [d for d in servico["documentos"].split("\n") if d]
        partes = [servico["descricao"]]
        if docs:
            partes.append("Documentos:\n" + "\n".join("• " + d for d in docs))
        partes.append("Taxa: " + (servico["taxa"] or "a confirmar pela administração"))
        partes.append("Prazo: " + (servico["prazo"] or "a confirmar pela administração"))
        return r(servico["nome"] + "\n" + "\n".join(partes), ("Começar o pedido", "/servico/" + servico["id"]),
                 ("Marcar atendimento", "/marcacoes"), contexto=servico["id"])

    if tem("administrador", "direc", "quem manda", "responsavel", "chefe"):
        ds = con.execute("SELECT * FROM direcao WHERE nome<>'' ORDER BY ordem LIMIT 4").fetchall()
        return r("\n".join(f"{d['cargo']}: {d['nome']}" for d in ds) + "",
                 ("Ver a direcção", "/municipio"))
    if tem("turis", "visitar", "passear", "passeio", "conhecer", "nascente", "gruta", "ver em"):
        ls = con.execute("SELECT nome FROM locais ORDER BY ordem LIMIT 5").fetchall()
        return r("Alguns sítios para conhecer: " + ", ".join(l["nome"] for l in ls) + ".", ("Descobrir", "/turismo"))
    if tem("horario", "contacto", "telefone", "onde fica", "morada", "aberto"):
        c = config(con)["contactos"]
        return r("\n".join(x for x in (c["morada"], c["horario"], c["telefone"], c["email"]) if x), ("Marcar atendimento", "/marcacoes"))
    if tem("noticia", "novidade"):
        return r("As últimas notícias do município estão aqui.", ("Ler notícias", "/noticias"))
    if tem("conta", "registar", "cadastr", "senha", "palavra-passe"):
        return r("Para fazer pedidos precisa de uma conta, que se cria com o número de telefone. Se esqueceu a palavra-passe, "
                 "peça uma nova no balcão.", ("Criar conta", "/registar"), ("Entrar", "/entrar"))
    if t & GENERICAS:
        return r("Tratamos de vários documentos e licenças. Diga-me para que precisa, por exemplo «abrir uma loja» ou "
                 "«provar a minha morada», ou veja a lista.", ("Ver serviços", "/servicos"))
    if tem("ola", "bom dia", "boa tarde", "boa noite", "mbote", "oi"):
        return r("Olá! Em que posso ajudar? Pode perguntar por documentos, licenças, o Passe Jovem ou a água no seu bairro.",
                 ("Ver serviços", "/servicos"))
    if tem("obrigad"):
        return r("De nada. Estou aqui quando precisar.")

    if len(t) > 0:
        con.execute("INSERT INTO perguntas(texto,criado) VALUES(?,?)", (pergunta[:300], agora()))
        con.commit()
    return r("Ainda não sei responder a isso. Guardei a pergunta, sem o seu nome, para a administração completar a informação. "
             "Entretanto pode ver os serviços ou marcar atendimento.", ("Ver serviços", "/servicos"), ("Marcar atendimento", "/marcacoes"))
