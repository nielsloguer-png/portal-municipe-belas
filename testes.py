"""Testa o portal de ponta a ponta, numa base de dados temporária.  Uso:  python testes.py"""
import io
import json
import os
import re
import sys
import tempfile
from datetime import date, timedelta
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
pasta = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
os.environ["PORTAL_DADOS"] = pasta.name

from app.base import CONFIG, ligar, preparar  # noqa: E402
from app.portal import aplicacao  # noqa: E402

preparar()
acessos = dict(re.findall(r"^(\w+)\s+telefone \d+\s+palavra-passe (\S+)", (Path(pasta.name) / "acessos.txt").read_text("utf-8"), re.M))


class Cliente:
    def __init__(self):
        self.cookie = ""

    def __call__(self, metodo, url, corpo=None, portal=True, **extra):
        caminho, _, q = url.partition("?")
        dados = corpo if isinstance(corpo, bytes) else json.dumps(corpo or {}).encode()
        env = {"REQUEST_METHOD": metodo, "PATH_INFO": caminho, "QUERY_STRING": q, "REMOTE_ADDR": "1.1.1.1",
               "CONTENT_LENGTH": str(len(dados)), "wsgi.input": io.BytesIO(dados), "HTTP_COOKIE": self.cookie, **extra}
        if portal:
            env["HTTP_X_PORTAL"] = "1"
        guardado = {}

        def responder(estado, cabecalhos):
            guardado["estado"] = int(estado[:3])
            for k, v in cabecalhos:
                if k == "Set-Cookie":
                    self.cookie = v.split(";")[0]
                if k == "Content-Type":
                    guardado["tipo"] = v
                guardado[k] = v
        saida = b"".join(aplicacao(env, responder))
        self.cabecalhos = guardado
        return guardado["estado"], json.loads(saida) if "json" in guardado["tipo"] else saida


total = 0


def certo(nome, condicao):
    global total
    total += 1
    print(("ok     " if condicao else "FALHOU ") + nome)
    if not condicao:
        sys.exit(1)


anonimo, ana, rui, tecnico, admin = (Cliente() for _ in range(5))

# Contas
conta = {"nome": "Ana Teste <b>", "telefone": "+244 923 111 222", "bairro": "Capopa", "senha": "segredo123", "aceito": "1"}
certo("recusa pedido forjado noutro site", anonimo("POST", "/api/registar", conta, portal=False)[0] == 403)
certo("recusa palavra-passe curta", ana("POST", "/api/registar", {**conta, "senha": "123"})[0] == 400)
certo("cria conta", ana("POST", "/api/registar", conta)[0] == 200)
certo("recusa telefone repetido", rui("POST", "/api/registar", conta)[0] == 409)
certo("cria segunda conta", rui("POST", "/api/registar", {**conta, "nome": "Rui", "telefone": "923111333"})[0] == 200)
certo("recusa palavra-passe errada", anonimo("POST", "/api/entrar", {"telefone": "923111222", "senha": "errada"})[0] == 401)
certo("entra o técnico", tecnico("POST", "/api/entrar", {"telefone": "900000002", "senha": acessos["tecnico"]})[0] == 200)
certo("entra o administrador", admin("POST", "/api/entrar", {"telefone": "900000001", "senha": acessos["admin"]})[0] == 200)

# Pedido completo
dados = {"estabelecimento": "Loja", "actividade": "Roupa", "area_m2": "50", "morada": "Centro"}
certo("pedir exige conta", anonimo("POST", "/api/pedidos", {"servico": "alvara-comercial", "dados": dados})[0] == 401)
certo("pedido incompleto é recusado", ana("POST", "/api/pedidos", {"servico": "alvara-comercial", "dados": {}})[0] == 400)
e, r = ana("POST", "/api/pedidos", {"servico": "alvara-comercial", "dados": dados})
ref = r["ref"]
certo("faz o pedido", e == 200 and ref.startswith(CONFIG["prefixo"]))
certo("outro munícipe não vê o pedido", rui("GET", f"/api/pedidos/{ref}")[0] == 404)
certo("munícipe não trata pedidos", ana("POST", f"/api/admin/pedidos/{ref}", {"estado": "concluido"})[0] == 403)
certo("recusa ficheiro perigoso", ana("POST", f"/api/pedidos/{ref}/anexos?nome=x.pdf", b"<script>")[0] == 400)
certo("pendente exige explicação", tecnico("POST", f"/api/admin/pedidos/{ref}", {"estado": "pendente"})[0] == 400)
certo("técnico pede documento", tecnico("POST", f"/api/admin/pedidos/{ref}", {"estado": "pendente", "nota": "Falta o NIF"})[0] == 200)
certo("junta documento", ana("POST", f"/api/pedidos/{ref}/anexos?nome=nif.pdf", b"%PDF-1.4 teste")[0] == 200)
p = ana("GET", f"/api/pedidos/{ref}")[1]
certo("pedido volta a análise", p["estado"] == "em_analise" and len(p["anexos"]) == 1)
anexo = f"/api/anexos/{p['anexos'][0]['id']}"
certo("dono abre o documento", ana("GET", anexo)[0] == 200)
certo("outros não abrem o documento", rui("GET", anexo)[0] == 404 and anonimo("GET", anexo)[0] == 401)

# Atribuição, notas, pagamento e documento
equipa = tecnico("GET", "/api/admin/equipa")[1]
chefe = next(u["id"] for u in equipa if u["nome"].startswith("Admin"))
certo("atribui o pedido", tecnico("POST", f"/api/admin/pedidos/{ref}/atribuir", {"responsavel_id": chefe})[0] == 200)
certo("o responsável é avisado", ref in str(admin("GET", "/api/notificacoes")[1]))
certo("não se atribui a um munícipe", tecnico("POST", f"/api/admin/pedidos/{ref}/atribuir", {"responsavel_id": ana("GET", "/api/inicio")[1]["eu"]["id"]})[0] == 400)
tecnico("POST", f"/api/admin/pedidos/{ref}/notas", {"texto": "Só para a equipa"})
certo("nota interna não chega ao munícipe", "Só para a equipa" in str(tecnico("GET", f"/api/pedidos/{ref}")[1]) and "Só para a equipa" not in str(ana("GET", f"/api/pedidos/{ref}")[1]))
certo("emite guia", tecnico("POST", f"/api/admin/pedidos/{ref}/pagamentos", {"descricao": "Taxa", "valor": 148398, "referencia": "123 456 789"})[0] == 200)
certo("não conclui com pagamento por confirmar", tecnico("POST", f"/api/admin/pedidos/{ref}", {"estado": "concluido"})[0] == 400)
guia = ana("GET", f"/api/pedidos/{ref}")[1]["pagamentos"][0]["id"]
certo("outro munícipe não mexe no pagamento", rui("POST", f"/api/pagamentos/{guia}/comprovativo?nome=a.pdf", b"%PDF-1.4 x")[0] == 404)
certo("envia comprovativo", ana("POST", f"/api/pagamentos/{guia}/comprovativo?nome=talao.pdf", b"%PDF-1.4 talao")[0] == 200)
certo("munícipe não confirma pagamentos", ana("POST", f"/api/admin/pagamentos/{guia}", {"estado": "confirmado"})[0] == 403)
certo("confirma o pagamento", tecnico("POST", f"/api/admin/pagamentos/{guia}", {"estado": "confirmado"})[0] == 200)
texto = tecnico("GET", f"/api/pedidos/{ref}")[1]["documento"]
certo("documento vem preenchido", "Ana Teste" in texto and "«Loja»" in texto and "{" not in texto)
certo("sem documento antes de concluir", ana("GET", f"/api/documento/{ref}")[0] == 404)
certo("conclui", tecnico("POST", f"/api/admin/pedidos/{ref}", {"estado": "concluido", "nota": "Pronto", "documento": texto})[0] == 200)
certo("dono abre o documento emitido", ana("GET", f"/api/documento/{ref}")[1]["documento"] == texto)
certo("outros não abrem o documento emitido", rui("GET", f"/api/documento/{ref}")[0] == 404)
certo("loja licenciada aparece no directório", "Loja" in [x["nome"] for x in anonimo("GET", "/api/publico")[1]["empresas"]])
codigo = ana("GET", f"/api/pedidos/{ref}")[1]["codigo"]
v = anonimo("GET", f"/api/verificar?codigo={codigo.lower()}")[1]
certo("código verdadeiro é confirmado", v["valido"] and v["ref"] == ref)
certo("código falso é recusado", not anonimo("GET", "/api/verificar?codigo=AAAA-BBBB-CCCC")[1]["valido"])

# Marcações
d = date.today() + timedelta(days=1)
while d.weekday() > 4:
    d += timedelta(days=1)
m = {"area": CONFIG["areas_atendimento"][0], "data": d.isoformat(), "hora": "09:00", "assunto": "Dúvida"}
from urllib.parse import quote  # noqa: E402
m["hora"] = ana("GET", f"/api/horas?area={quote(m['area'])}&data={m['data']}")[1][0]
certo("marca atendimento", ana("POST", "/api/marcacoes", m)[0] == 200)
certo("a mesma hora não se repete", rui("POST", "/api/marcacoes", m)[0] == 409)
while d.weekday() != 5:
    d += timedelta(days=1)
certo("recusa fim-de-semana", rui("POST", "/api/marcacoes", {**m, "data": d.isoformat()})[0] == 400)

certo("recusa feriado", rui("GET", "/api/horas?area=x&data=2026-12-25")[0] == 400 or date.today() > date(2026, 12, 24))

# Departamentos: um técnico só vê os processos do seu
admin("POST", "/api/registar", {**conta, "nome": "Agrónomo", "telefone": "923111444"})
admin("POST", "/api/sair")
admin("POST", "/api/entrar", {"telefone": "900000001", "senha": acessos["admin"]})
uid = next(u["id"] for u in admin("GET", "/api/admin/utilizadores")[1] if u["nome"] == "Agrónomo")
admin("POST", f"/api/admin/utilizadores/{uid}", {"papel": "tecnico", "departamento": "Juventude e desporto"})
agronomo = Cliente()
agronomo("POST", "/api/entrar", {"telefone": "923111444", "senha": "segredo123"})
certo("técnico de outro departamento não vê o pedido", agronomo("GET", f"/api/pedidos/{ref}")[0] == 404)
certo("a lista dele só traz o seu departamento", {x["servico"] for x in agronomo("GET", "/api/admin/pedidos?vista=todos")[1]} <= {"Voltar à escola", *(s["nome"] for s in anonimo("GET", "/api/publico")[1]["servicos"] if s["area"] == "Juventude e desporto")})
certo("técnico não mexe em contas nem definições", tecnico("GET", "/api/admin/utilizadores")[0] == 403 and tecnico("POST", "/api/admin/definicoes", {"lema": "x"})[0] == 403)

# Balcão
e, r = tecnico("POST", "/api/admin/balcao", {"servico": "atestado-residencia", "telefone": "923111555", "nome": "Avó Maria", "bairro": "Centro", "dados": {"finalidade": "Banco", "morada": "Centro", "anos": "9"}})
certo("balcão cria pedido e conta", e == 200 and r["senha"] and Cliente()("POST", "/api/entrar", {"telefone": "923111555", "senha": r["senha"]})[0] == 200)

# Fiscalização
e, r = ana("POST", "/api/pedidos", {"servico": "regularizar-negocio", "dados": {"estabelecimento": "Cantina da Ana", "actividade": "Comida", "area_m2": "30", "morada": "Tinguita", "situacao": "A funcionar", "desde": "2020"}})
certo("pede regularização", e == 200)
lojas = tecnico("GET", "/api/admin/estabelecimentos")[1]
loja = next(x["id"] for x in lojas if x["nome"] == "Cantina da Ana")
certo("a loja entra na fiscalização", tecnico("POST", f"/api/admin/estabelecimentos/{loja}/visitas", {"resultado": "notificado", "nota": "Sem extintor"})[0] == 200)
certo("lojas por regularizar não são públicas", "Cantina da Ana" not in str(anonimo("GET", "/api/publico")[1]))

# Problemas, fazendas, mercado, participação
e, o = anonimo("POST", "/api/ocorrencias", {"categoria": "Água", "descricao": "Fuga", "local": "Centro"})
certo("comunica problema sem conta", e == 200 and anonimo("GET", "/api/ocorrencias/" + o["ref"])[1]["estado"] == "recebida")
png = b"\x89PNG\r\n\x1a\n" + b"0" * 40
certo("junta fotografia, uma só vez", anonimo("POST", f"/api/ocorrencias/{o['ref']}/foto", png)[0] == 200 and anonimo("POST", f"/api/ocorrencias/{o['ref']}/foto", png)[0] == 404)
publico = lambda: anonimo("GET", "/api/publico")[1]
lavra = {"nome": "Lavra Ana", "tipo": "Lavra familiar", "localidade": "Dimuca", "contacto": "923111222", "lat": -7.74, "lng": 15.23, "entrega": "Entrego no município",
         "producoes": [{"produto": "café", "quantidade": 12, "unidade": "sacos de 50 kg", "preco": 60000, "imediata": 1}, {"produto": "Banana", "unidade": "cachos", "disponivel": "2027-03-01"}]}
certo("cadastrar fazenda pede conta", anonimo("POST", "/api/fazendas", lavra)[0] == 401)
certo("cadastro pede pelo menos um produto", ana("POST", "/api/fazendas", {**lavra, "producoes": []})[0] == 400)
certo("entrega imediata pede quantidade", ana("POST", "/api/fazendas", {**lavra, "producoes": [{"produto": "Milho", "imediata": 1}]})[0] == 400)
certo("cadastra a fazenda", ana("POST", "/api/fazendas", lavra)[0] == 200)
certo("fazenda nova espera aprovação", "Lavra Ana" not in str(publico()))
fid = next(f["id"] for f in admin("GET", "/api/admin/conteudo/fazendas")[1] if f["nome"] == "Lavra Ana")
certo("técnico não publica conteúdo", tecnico("POST", f"/api/admin/conteudo/fazendas/{fid}", {"estado": "publicada"})[0] == 403)
admin("POST", f"/api/admin/conteudo/fazendas/{fid}", {"estado": "publicada"})
fs = publico()["fazendas"]
certo("fazenda aprovada aparece, sem o contacto", "Lavra Ana" in str(fs) and "contacto" not in fs[0])
f = next(x for x in fs if x["id"] == fid)
certo("a ficha mostra quantidades e entrega imediata", [(x["produto"], x["quantidade"], x["imediata"]) for x in f["producoes"]] == [("Café", 12, 1), ("Banana", None, 0)])
certo("produtor actualiza quantidades sem nova aprovação", ana("POST", f"/api/fazendas/{fid}/producao", {"producoes": [{"produto": "Café", "quantidade": 5, "unidade": "sacos de 50 kg", "imediata": 1}]})[0] == 200
      and next(x for x in publico()["fazendas"] if x["id"] == fid)["producoes"][0]["quantidade"] == 5)
certo("ninguém mexe na fazenda de outro", {rui("POST", f"/api/fazendas/{fid}/producao", {"producoes": lavra["producoes"]})[0], rui("POST", f"/api/fazendas/{fid}", lavra)[0], rui("DELETE", f"/api/fazendas/{fid}")[0]} == {404})
certo("mudar só a entrega não pede aprovação", ana("POST", f"/api/fazendas/{fid}", {**lavra, "entrega": "Entrego na província"})[1]["estado"] == "publicada")
certo("mudar o nome volta a pedir aprovação", ana("POST", f"/api/fazendas/{fid}", {**lavra, "nome": "Lavra Ana Nova"})[1]["estado"] == "por_aprovar" and "Lavra Ana" not in str(publico()))
admin("POST", f"/api/admin/conteudo/fazendas/{fid}", {"estado": "publicada"})
certo("pedido com produto e quantidade chega ao produtor", anonimo("POST", "/api/interesse", {"fazenda": fid, "nome": "Hotel", "contacto": "y", "mensagem": "z", "produto": "Café", "quantidade": "2 sacos"})[0] == 200
      and "2 sacos Café" in str(ana("GET", "/api/fazendas")[1]))
certo("comprador escreve à fazenda", anonimo("POST", "/api/interesse", {"fazenda": fid, "nome": "Comprador", "contacto": "y", "mensagem": "z"})[0] == 200 and "Comprador" in str(ana("GET", "/api/notificacoes")[1]))
ana("POST", "/api/ofertas", {"produto": "Ginguba", "quantidade": "20 sacos", "localidade": "Dimuca"})
oid = admin("GET", "/api/admin/conteudo/ofertas")[1][0]["id"]
certo("anúncio espera aprovação", not publico()["ofertas"])
admin("POST", f"/api/admin/conteudo/ofertas/{oid}", {"estado": "publicada"})
certo("anúncio aprovado aparece, sem o nome", publico()["ofertas"][0]["produto"] == "Ginguba" and "Ana" not in str(publico()["ofertas"]))
rui("DELETE", f"/api/ofertas/{oid}")
certo("ninguém retira o anúncio de outro", len(publico()["ofertas"]) == 1)
ana("POST", "/api/propostas", {"titulo": "Parque infantil", "descricao": "No centro", "bairro": "Centro"})
prop = admin("GET", "/api/admin/conteudo/propostas")[1][0]["id"]
certo("proposta por aprovar não recebe apoios", rui("POST", f"/api/propostas/{prop}/apoiar")[0] == 404)
admin("POST", f"/api/admin/conteudo/propostas/{prop}", {"estado": "em_votacao"})
certo("um apoio por pessoa", rui("POST", f"/api/propostas/{prop}/apoiar")[1]["apoios"] == 1 and rui("POST", f"/api/propostas/{prop}/apoiar")[1]["apoios"] == 0)
inq = publico()["inqueritos"][0]
certo("responde ao inquérito, um voto por pessoa", ana("POST", f"/api/inqueritos/{inq['id']}", {"opcao": inq["opcoes"][0]["texto"]})[1]["total"] == 1 and ana("POST", f"/api/inqueritos/{inq['id']}", {"opcao": inq["opcoes"][1]["texto"]})[1]["total"] == 1)

# Conteúdo
certo("cria notícia", admin("POST", "/api/admin/conteudo/noticias", {"titulo": "Nova", "data": "2026-01-01"})[0] == 200)
certo("recusa ligação perigosa", admin("POST", "/api/admin/conteudo/noticias", {"titulo": "N", "data": "2026-01-01", "fonte": "javascript:alert(1)"})[0] == 400)

for tabela in ("avisos", "noticias", "eventos", "obras", "documentos", "oportunidades", "locais", "lugares", "direcao", "fazendas", "ofertas", "propostas", "inqueritos", "servicos"):
    e, ls = admin("GET", "/api/admin/conteudo/" + tabela)
    if ls:
        x = {k: "" if v is None else v for k, v in ls[0].items()}
        certo(f"edita em {tabela}", e == 200 and admin("POST", f"/api/admin/conteudo/{tabela}/{x['id']}", x)[0] == 200)
admin("POST", "/api/admin/definicoes", {"contactos.telefone": "222 000 111"})
certo("mudar o telefone aparece no portal", anonimo("GET", "/api/inicio")[1]["municipio"]["contactos"]["telefone"] == "222 000 111")
certo("painel e relatório", tecnico("GET", "/api/admin/resumo")[0] == 200 and tecnico("GET", "/api/admin/relatorio?de=2020-01-01")[1]["pagamentos"]["valor"] >= 148398)
certo("relatório recusa datas inválidas", tecnico("GET", "/api/admin/relatorio?de=ontem")[0] == 400)
e, csv = tecnico("GET", "/api/admin/exportar/pedidos?de=2020-01-01")
certo("exporta para Excel", e == 200 and ref in csv.decode("utf-8-sig"))
certo("a actividade fica registada", ref in str(admin("GET", "/api/admin/registo")[1]))

# Processos de exemplo
certo("exemplos não aparecem ao público", "Exemplo" not in str(publico()))
# Vida na cidade
e, b = anonimo("POST", "/api/pulso", {"bairro": "Cabolombo", "tema": "agua", "estado": "mau"})
certo("qualquer pessoa diz como está o bairro", e == 200 and b["temas"]["agua"]["mau"] >= 1)
certo("recusa bairro desconhecido", anonimo("POST", "/api/pulso", {"bairro": "Lisboa", "tema": "agua", "estado": "ok"})[0] == 400)
certo("preço da cisterna por mil litros", rui("POST", "/api/pulso", {"bairro": "Sossego", "tema": "agua", "estado": "ok", "preco": 50000, "litros": 20000})[1]["preco"] == 2500)
certo("recusa preço absurdo", rui("POST", "/api/pulso", {"bairro": "Sossego", "tema": "agua", "estado": "ok", "preco": 9e9, "litros": 1})[0] == 400)
certo("passe pede conta", anonimo("POST", "/api/passe", {"nascimento": "2005-01-01"})[0] == 401)
certo("passe só dos 15 aos 35", ana("POST", "/api/passe", {"nascimento": "1970-01-01"})[0] == 400)
menor = f"{date.today().year - 16}-01-01"
certo("menor precisa de autorização", ana("POST", "/api/passe", {"nascimento": menor})[0] == 400)
e, pj = ana("POST", "/api/passe", {"nascimento": menor, "autorizacao": "1"})
certo("cria o passe", e == 200 and pj["passe"]["idade"] in (15, 16) and pj["horas"] == 0)
acc = next(a for a in publico()["accoes"])
certo("inscreve-se numa acção", ana("POST", f"/api/accoes/{acc['id']}/inscrever")[1]["inscrito"])
uid = ana("GET", "/api/inicio")[1]["eu"]["id"]
certo("o próprio não confirma a presença", ana("POST", f"/api/admin/accoes/{acc['id']}/presenca", {"utilizador": uid, "presente": 1})[0] == 403)
certo("a equipa confirma", tecnico("POST", f"/api/admin/accoes/{acc['id']}/presenca", {"utilizador": uid, "presente": 1})[0] == 200 and ana("GET", "/api/passe")[1]["horas"] == acc["horas"])
v = anonimo("GET", "/api/verificar?codigo=" + pj["passe"]["codigo"])[1]
certo("o código do passe mostra as horas, sem o nome completo", v["valido"] and f"{acc['horas']:g} horas" in v["servico"] and v["titular"].endswith("."))
talento = {"nome": "Ana", "oficio": "Tranças", "area": "Beleza e moda", "bairro": "Tendas", "descricao": "Ao domicílio"}
tid = ana("POST", "/api/talentos", talento)[1]["id"]
certo("talento espera aprovação", all(t["id"] != tid for t in publico()["talentos"]))
certo("recusa ligação perigosa", ana("POST", "/api/talentos", {**talento, "ligacao": "javascript:alert(1)"})[0] == 400)
admin("POST", f"/api/admin/conteudo/talentos/{tid}", {"estado": "publicada"})
certo("talento aprovado aparece, sem telefone", any(t["id"] == tid for t in publico()["talentos"]) and "9231" not in str(publico()["talentos"]))
certo("mensagem chega ao talento", anonimo("POST", f"/api/talentos/{tid}/contacto", {"nome": "Cliente", "contacto": "924", "mensagem": "Sábado"})[0] == 200 and "Cliente" in str(ana("GET", "/api/notificacoes")[1]))
rui("DELETE", f"/api/talentos/{tid}")
certo("ninguém retira o talento de outro", any(t["id"] == tid for t in publico()["talentos"]))
esp, dia_ = publico()["espacos"][0], (date.today() + timedelta(days=3)).isoformat()
certo("reserva um espaço", ana("POST", f"/api/espacos/{esp['id']}/reservas", {"data": dia_, "hora": esp["abre"], "motivo": "Treino"})[0] == 200)
certo("a mesma hora não se reserva duas vezes", rui("POST", f"/api/espacos/{esp['id']}/reservas", {"data": dia_, "hora": esp["abre"], "motivo": "Treino"})[0] == 409)
certo("a hora aparece ocupada", not anonimo("GET", f"/api/espacos/{esp['id']}/horas?data={dia_}")[1][0]["livre"])
certo("a equipa vê a área da juventude", tecnico("GET", "/api/admin/juventude")[0] == 200 and ana("GET", "/api/admin/juventude")[0] == 403)

certo("apaga os exemplos", admin("DELETE", "/api/admin/exemplos")[0] == 200 and not admin("GET", "/api/admin/exemplos")[1]["ha"])
certo("os pedidos verdadeiros ficam", ana("GET", f"/api/pedidos/{ref}")[0] == 200 and "Exemplo" not in str(tecnico("GET", "/api/admin/pedidos?vista=todos")[1]))
certo("a base de dados está íntegra", not ligar().execute("PRAGMA foreign_key_check").fetchall())

# Assistente
perguntar = lambda q, c=ana, ctx=None: c("POST", "/api/assistente", {"pergunta": q, "contexto": ctx})[1]
for q, url in [("Quero abrir uma loja", "/servico/alvara-comercial"), ("O meu negócio não tem licença", "/servico/regularizar-negocio"),
               ("licença para festa", "/servico/licenca-evento"), ("quero o passe jovem", "/passe"), ("preciso de alguém para tranças", "/talentos"), ("não há água no meu bairro", "/bairro"),
               ("há lixo na rua", "/ocorrencias"), ("o que visitar", "/turismo"), ("vão vender-me um terreno, é verdadeiro?", "/servico/verificar-terreno"), ("quero voltar a estudar", "/servico/voltar-escola"), ("quando é o próximo feriado?", "/agenda"), ("há cursos de formação?", "/oportunidades"), ("liguem para a polícia", "/municipio"), ("onde provo a minha morada para o banco", "/servico/atestado-residencia"),
               ("preciso de uma licença", "/servicos"), ("estado do meu pedido", "/pedido/")]:
    certo("assistente: " + q, perguntar(q)["accoes"][0]["url"].startswith(url))
certo("assistente calcula a taxa", "197 799 Kz" in perguntar("quanto pago por uma loja de 350 m2")["texto"])
certo("assistente lembra-se do assunto", "NIF" in perguntar("que documentos preciso?", ctx="alvara-comercial")["texto"])

# Ficheiros e sessões
certo("ficheiro é servido aos bocados", anonimo("GET", "/img/miradouro.webp", HTTP_RANGE="bytes=0-99")[0] == 206 and anonimo.cabecalhos["Content-Range"].startswith("bytes 0-99/"))
certo("não entrega ficheiros internos", anonimo("GET", "/../app/base.py")[0] == 404 and anonimo("GET", "/fotos/../portal.db")[0] == 404)
certo("página do site abre", b"<main" in anonimo("GET", "/servicos")[1])
certo("sair termina a sessão", ana("POST", "/api/sair")[0] == 200 and ana("GET", "/api/pedidos")[0] == 401)
for _ in range(12):
    e = anonimo("POST", "/api/entrar", {"telefone": "923111333", "senha": "x"})[0]
certo("trava tentativas repetidas de entrada", e == 429)
print(f"\n{total} testes passaram.")
