"""Processos de exemplo para a área de administração.

Os processos só aparecem à equipa. Os perfis e as respostas dos bairros aparecem nas páginas, com a indicação de exemplo.
Apagam-se todos de uma vez em Administração > Definições.
"""
import json
import random
from datetime import date, datetime, timedelta

from .base import nova_ref, novo_codigo

PESSOAS = [("João Exemplo", "Zona Verde"), ("Teresa Exemplo", "Cabolombo"), ("Domingos Exemplo", "Ramiros"), ("Luísa Exemplo", "Mundial"),
           ("Manuel Exemplo", "Vila Verde"), ("Ana Exemplo", "Zona Verde"), ("Pedro Exemplo", "Mundial")]

DADOS = {
    "atestado-residencia": {"finalidade": "Abrir conta bancária", "morada": "Zona Verde, rua da escola", "anos": "12"},
    "agregado-familiar": {"morada": "Cabolombo", "membros": "Cônjuge, 38 anos\nFilha, 12 anos\nFilho, 7 anos"},
    "alvara-comercial": {"estabelecimento": "Loja Exemplo", "actividade": "Material escolar", "area_m2": "60", "morada": "Mundial, junto ao mercado", "nif": ""},
    "regularizar-negocio": {"estabelecimento": "Cantina Exemplo", "actividade": "Produtos alimentares", "area_m2": "40", "morada": "Cabolombo"},
    "cartao-vendedor": {"produtos": "Ginguba e fruta", "local": "Mercado central", "tipo": "Bancada no mercado"},
    "legalizar-terreno": {"fim": "Casa", "local": "Vila Verde", "area_m2": "600", "desde": "2015"},
    "verificar-terreno": {"local": "Morro dos Veados, junto à estrada", "area_m2": "400", "vendedor": "Vendedor Exemplo", "preco": "2500000"},
    "voltar-escola": {"idade": "17", "classe": "7.ª à 9.ª classe", "horario": "À noite", "motivo": "Comecei a trabalhar"},
    "licenca-construcao": {"obra": "Ampliar a casa com dois quartos", "local": "Zona Verde", "area_m2": "48"},
}

# serviço, há quantos dias, estado final
PEDIDOS = [
    ("atestado-residencia", 76, "concluido"), ("cartao-vendedor", 72, "concluido"), ("agregado-familiar", 69, "concluido"),
    ("atestado-residencia", 63, "concluido"), ("licenca-construcao", 60, "rejeitado"), ("voltar-escola", 55, "concluido"),
    ("alvara-comercial", 52, "concluido"), ("atestado-residencia", 47, "concluido"), ("cartao-vendedor", 44, "concluido"),
    ("verificar-terreno", 41, "concluido"), ("atestado-residencia", 37, "concluido"), ("legalizar-terreno", 34, "em_analise"),
    ("agregado-familiar", 30, "concluido"), ("regularizar-negocio", 27, "em_analise"), ("atestado-residencia", 24, "concluido"),
    ("cartao-vendedor", 20, "concluido"), ("voltar-escola", 17, "concluido"), ("alvara-comercial", 14, "aprovado"),
    ("atestado-residencia", 11, "concluido"), ("licenca-construcao", 9, "pendente"), ("atestado-residencia", 6, "em_analise"),
    ("regularizar-negocio", 5, "submetido"), ("verificar-terreno", 3, "submetido"), ("cartao-vendedor", 2, "submetido"),
    ("atestado-residencia", 1, "submetido"),
]
NOTAS = {"em_analise": "Documentos recebidos.", "pendente": "Falta o desenho da obra. Pode juntá-lo aqui.",
         "aprovado": "Aprovado. Emitimos a guia de pagamento.", "concluido": "Documento pronto.",
         "rejeitado": "O local indicado fica em zona reservada. Marque atendimento para ver alternativas."}

OCORRENCIAS = [
    ("Água", "Chafariz sem água há três dias.", "Zona Verde", -8.9957, 13.1496, 2, "recebida", ""),
    ("Lixo e limpeza", "Contentor cheio junto ao mercado.", "Mundial", -8.9894, 13.1560, 4, "em_resolucao", "Equipa de limpeza avisada."),
    ("Estradas e pontes", "Buraco fundo na via, perigoso para motos.", "Cabolombo", -8.9821, 13.1574, 9, "em_resolucao", "Reparação marcada."),
    ("Iluminação e energia", "Três postes apagados na rua da escola.", "Zona Verde", -8.9981, 13.1537, 15, "resolvida", "Lâmpadas substituídas."),
    ("Água", "Ruptura no cano, água a correr na rua.", "Mundial", -8.9912, 13.1522, 22, "resolvida", "Conduta reparada."),
    ("Chuva, valas e ravinas", "Vala entupida inunda as casas quando chove.", "Cabolombo", -8.9792, 13.1595, 1, "recebida", ""),
]

# nome, actividade, m², bairro, lat, lng, estado, validade em dias
ESTABELECIMENTOS = [
    ("Cantina Exemplo 1", "Produtos alimentares", 40, "Cabolombo", -8.9835, 13.1585, "por_regularizar", None),
    ("Farmácia Exemplo", "Farmácia", 85, "Mundial", -8.9899, 13.1548, "licenciado", 210),
    ("Oficina Exemplo", "Reparação de motos", 120, "Zona Verde", -8.9971, 13.1517, "por_regularizar", None),
    ("Armazém Exemplo", "Venda por grosso", 620, "Estrada Nacional 100", -8.9854, 13.1431, "caducado", -35),
    ("Restaurante Exemplo", "Restauração", 150, "Mundial", -8.9878, 13.1566, "licenciado", 24),
    ("Padaria Exemplo", "Padaria", 95, "Zona Verde", -8.9946, 13.1546, "licenciado", 140),
    ("Bar Exemplo", "Bar", 70, "Cabolombo", -8.9801, 13.1561, "encerrado", None),
]


TALENTOS = [
    ("Teresa", "Tranças e penteados ao domicílio", "Beleza e moda", "Cabolombo", "Nagô, box braids e penteados para festa. Levo o material.", "A partir de 5 000 Kz", "/img/zungueira.webp", "publicada"),
    ("Domingos", "DJ e som para festas", "Som, imagem e eventos", "Zona Verde", "Colunas, mesa e luzes. Kuduro, kizomba, semba e o que a festa pedir.", "A combinar", "/img/danca.webp", "publicada"),
    ("Luísa", "Explicações de Matemática", "Explicações e cursos", "Mundial", "Da 7.ª à 12.ª classe, sozinho ou em grupo de quatro. Também preparo para exames.", "2 500 Kz por hora", "/img/sala-aula.webp", "publicada"),
    ("Pedro", "Vídeo para redes sociais", "Som, imagem e eventos", "Ramiros", "Filmo e monto com o telemóvel. Entrego em dois dias.", "A partir de 10 000 Kz", "", "publicada"),
    ("Manuel", "Electricista de casas", "Casa e reparações", "Vila Verde", "Quadros, tomadas e curto-circuitos. Trabalho aos sábados.", "Orçamento grátis", "", "publicada"),
    ("Ana", "Bolos e salgados por encomenda", "Comida e doces", "Tendas", "Aniversários, óbitos e reuniões. Encomendas com dois dias.", "A partir de 8 000 Kz", "", "por_aprovar"),
]
# bairro, (sim, não) para água, luz e lixo, kwanzas por 1 000 litros
PULSOS = [("Cabolombo", (3, 8), (9, 2), (4, 5), 2500), ("Zona Verde", (2, 9), (7, 6), (6, 3), 2800), ("Mundial", (7, 3), (10, 1), (5, 4), 2200),
          ("Ramiros", (4, 4), (3, 7), (3, 4), 3000), ("Vila Verde", (1, 6), (5, 2), (2, 6), 3200), ("Barra do Cuanza", (5, 2), (4, 3), (4, 1), 2600)]


def semear(con, ids):
    sorte = random.Random(7)
    iso = lambda d: d.isoformat(timespec="seconds")
    base = datetime.now().replace(hour=9, minute=10)
    pessoas = [ids["municipe"]]
    for i, (nome, bairro) in enumerate(PESSOAS):
        pessoas.append(con.execute(
            "INSERT INTO utilizadores(nome,telefone,bairro,bi,senha,exemplo,criado) VALUES(?,?,?,?,'$',1,?)",
            (nome, f"9000001{i:02d}", bairro, "", iso(base - timedelta(days=80 - i * 9)))).lastrowid)

    for n, (servico, dias, final) in enumerate(PEDIDOS):
        inicio = base - timedelta(days=dias, minutes=sorte.randint(-60, 240))
        uid = pessoas[0] if dias in (9, 11, 14) else pessoas[1 + n % len(PESSOAS)]
        nome = con.execute("SELECT nome FROM utilizadores WHERE id=?", (uid,)).fetchone()[0]
        passos = {"submetido": [], "em_analise": ["em_analise"], "pendente": ["em_analise", "pendente"],
                  "aprovado": ["em_analise", "aprovado"], "rejeitado": ["em_analise", "rejeitado"],
                  "concluido": ["em_analise", "concluido"]}[final]
        fim = inicio + timedelta(days=min(dias, sorte.randint(2, 8))) if passos else inicio
        pid = con.execute(
            "INSERT INTO pedidos(utilizador_id,servico_id,dados,estado,responsavel_id,limite,origem,codigo,criado,actualizado) "
            "SELECT ?,id,?,?,?,date(?, '+' || prazo_dias || ' days'),?,?,?,? FROM servicos WHERE id=?",
            (uid, json.dumps(DADOS[servico], ensure_ascii=False), final, ids["tecnico"] if passos else None, iso(inicio),
             "balcao" if n % 4 == 1 else "portal", novo_codigo() if final == "concluido" else None, iso(inicio), iso(fim), servico)).lastrowid
        con.execute("UPDATE pedidos SET ref=? WHERE id=?", (nova_ref(pid), pid))
        por = lambda e, nota, autor, q: con.execute(
            "INSERT INTO pedido_eventos(pedido_id,estado,nota,autor,criado) VALUES(?,?,?,?,?)", (pid, e, nota, autor, iso(q)))
        por("submetido", "", nome, inicio)
        for i, e in enumerate(passos):
            por(e, NOTAS[e], "Técnico de atendimento", inicio + (fim - inicio) * (i + 1) / len(passos))
        if servico == "alvara-comercial":
            con.execute("INSERT INTO pagamentos(pedido_id,descricao,valor,referencia,estado,criado,actualizado) VALUES(?,?,148398,?,?,?,?)",
                        (pid, "Taxa do Alvará Comercial Único", "Referência de exemplo", "confirmado" if final == "concluido" else "por_pagar", iso(fim), iso(fim)))

    for cat, desc, local, lat, lng, dias, est, resp in OCORRENCIAS:
        q = iso(base - timedelta(days=dias))
        con.execute("INSERT INTO ocorrencias(ref,categoria,descricao,local,lat,lng,estado,resposta,exemplo,criado,actualizado) VALUES(?,?,?,?,?,?,?,?,1,?,?)",
                    ("OC-" + novo_codigo()[:9], cat, desc, local, lat, lng, est, resp, q, q))
    hoje = date.today()
    for nome, act, m2, morada, lat, lng, est, val in ESTABELECIMENTOS:
        eid = con.execute(
            "INSERT INTO estabelecimentos(nome,actividade,area_m2,responsavel,morada,lat,lng,estado,validade,exemplo,criado) VALUES(?,?,?,?,?,?,?,?,?,1,?)",
            (nome, act, m2, sorte.choice(PESSOAS)[0], morada, lat, lng, est,
             (hoje + timedelta(days=val)).isoformat() if val is not None else "", iso(base - timedelta(days=60)))).lastrowid
        con.execute("INSERT INTO visitas(estabelecimento_id,data,resultado,nota,autor) VALUES(?,?,?,?,?)",
                    (eid, (hoje - timedelta(days=sorte.randint(8, 50))).isoformat(),
                     {"licenciado": "conforme", "encerrado": "encerramento"}.get(est, "notificado"),
                     {"licenciado": "Licença afixada e espaço limpo.", "encerrado": "Encerrado até regularizar."}.get(est, "Notificado para regularizar em 30 dias."),
                     "Técnico de atendimento"))
    # Vida na cidade: perfis e respostas de exemplo, assinalados como tal nas páginas.
    for uid, (nome, oficio, area, bairro, desc, preco, foto, estado) in zip(pessoas[1:], TALENTOS):
        con.execute("INSERT INTO talentos(utilizador_id,nome,oficio,area,bairro,descricao,preco,foto,estado,exemplo,criado) VALUES(?,?,?,?,?,?,?,?,?,1,?)",
                    (uid, nome, oficio, area, bairro, desc, preco, foto, estado, iso(base)))
    agora_ = datetime.now()
    for bairro, agua, luz, lixo, preco in PULSOS:
        for tema, (sim, nao) in (("agua", agua), ("luz", luz), ("lixo", lixo)):
            for n in range(sim + nao):
                con.execute("INSERT INTO pulsos(bairro,tema,estado,preco,autor,exemplo,criado) VALUES(?,?,?,?,?,1,?)",
                            (bairro, tema, "ok" if n < sim else "mau", preco if tema == "agua" and n == 0 else None, f"exemplo{n}", iso(agora_ - timedelta(hours=sorte.randint(1, 20)))))
    con.execute("INSERT INTO passes VALUES(?,?,?,?)", (ids["municipe"], f"{hoje.year - 21}-05-14", novo_codigo(), iso(base)))
    feita = con.execute("INSERT INTO accoes(titulo,tipo,data,hora,horas,local,vagas,descricao,nota,foto,estado) VALUES('Acção de exemplo já realizada','Bairro',?,'08:00',4,'Cabolombo',30,'','','','encerrada')", ((hoje - timedelta(days=12)).isoformat(),)).lastrowid
    con.execute("INSERT INTO inscricoes VALUES(?,?,1,?)", (feita, ids["municipe"], iso(base)))
    con.executemany("INSERT INTO inscricoes VALUES(?,?,?,?)", [(feita, u, int(k < 2), iso(base)) for k, u in enumerate(pessoas[1:5])])
    seguinte = con.execute("SELECT id FROM accoes WHERE estado='aberta' ORDER BY data LIMIT 1").fetchone()
    if seguinte:
        con.executemany("INSERT INTO inscricoes VALUES(?,?,0,?)", [(seguinte[0], u, iso(base)) for u in pessoas[2:7]])
    dia, feitas = hoje, 0
    while feitas < 6:
        dia += timedelta(days=1)
        if dia.weekday() > 4:
            continue
        for hora, area, assunto in (("09:00", "Balcão de atendimento geral", "Levantar atestado"), ("10:30", "Comércio e licenciamento", "Dúvidas sobre o alvará")):
            con.execute("INSERT INTO marcacoes(utilizador_id,area,data,hora,assunto,criado) VALUES(?,?,?,?,?,?)",
                        (pessoas[1 + feitas % len(PESSOAS)], area, dia.isoformat(), hora, assunto, iso(base)))
            feitas += 1


def apagar(con):
    """Remove tudo o que foi criado acima. A conta Maria Exemplo também sai."""
    for sql in ("DELETE FROM talentos WHERE exemplo=1", "DELETE FROM pulsos WHERE exemplo=1", "DELETE FROM accoes WHERE titulo='Acção de exemplo já realizada'", "DELETE FROM fazendas WHERE utilizador_id IN (SELECT id FROM utilizadores WHERE exemplo=1)", "DELETE FROM utilizadores WHERE exemplo=1", "DELETE FROM ocorrencias WHERE exemplo=1",
                "DELETE FROM estabelecimentos WHERE exemplo=1"):
        con.execute(sql)
