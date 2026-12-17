-- Contas
CREATE TABLE IF NOT EXISTS utilizadores(
  id INTEGER PRIMARY KEY, nome TEXT NOT NULL, telefone TEXT NOT NULL UNIQUE, email TEXT DEFAULT '', bi TEXT DEFAULT '',
  bairro TEXT DEFAULT '', senha TEXT NOT NULL, papel TEXT NOT NULL DEFAULT 'municipe', departamento TEXT DEFAULT '',
  exemplo INTEGER NOT NULL DEFAULT 0, criado TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessoes(
  chave TEXT PRIMARY KEY, utilizador_id INTEGER NOT NULL REFERENCES utilizadores(id) ON DELETE CASCADE, expira TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS notificacoes(
  id INTEGER PRIMARY KEY, utilizador_id INTEGER NOT NULL REFERENCES utilizadores(id) ON DELETE CASCADE, texto TEXT NOT NULL,
  url TEXT DEFAULT '', lida INTEGER NOT NULL DEFAULT 0, criado TEXT NOT NULL);

-- Serviços e pedidos
CREATE TABLE IF NOT EXISTS servicos(
  id TEXT PRIMARY KEY, nome TEXT NOT NULL, categoria TEXT NOT NULL, area TEXT DEFAULT '', descricao TEXT DEFAULT '',
  documentos TEXT DEFAULT '', prazo TEXT DEFAULT '', prazo_dias INTEGER NOT NULL DEFAULT 10, taxa TEXT DEFAULT '',
  palavras TEXT DEFAULT '', campos TEXT NOT NULL DEFAULT '[]', modelo TEXT DEFAULT '', activo INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS pedidos(
  id INTEGER PRIMARY KEY, ref TEXT UNIQUE, utilizador_id INTEGER NOT NULL REFERENCES utilizadores(id) ON DELETE CASCADE,
  servico_id TEXT NOT NULL REFERENCES servicos(id), dados TEXT NOT NULL, estado TEXT NOT NULL DEFAULT 'submetido',
  responsavel_id INTEGER REFERENCES utilizadores(id) ON DELETE SET NULL, limite TEXT DEFAULT '', origem TEXT NOT NULL DEFAULT 'portal',
  documento TEXT DEFAULT '', codigo TEXT UNIQUE, criado TEXT NOT NULL, actualizado TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS pedidos_utilizador ON pedidos(utilizador_id);
CREATE TABLE IF NOT EXISTS pedido_eventos(
  id INTEGER PRIMARY KEY, pedido_id INTEGER NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE, estado TEXT NOT NULL,
  nota TEXT DEFAULT '', autor TEXT NOT NULL, criado TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS notas_internas(
  id INTEGER PRIMARY KEY, pedido_id INTEGER NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE, texto TEXT NOT NULL,
  autor TEXT NOT NULL, criado TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS anexos(
  id INTEGER PRIMARY KEY, pedido_id INTEGER NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE, nome TEXT NOT NULL,
  tipo TEXT NOT NULL, ficheiro TEXT NOT NULL, criado TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS pagamentos(
  id INTEGER PRIMARY KEY, pedido_id INTEGER NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE, descricao TEXT NOT NULL,
  valor REAL NOT NULL, referencia TEXT DEFAULT '', estado TEXT NOT NULL DEFAULT 'por_pagar',
  anexo_id INTEGER REFERENCES anexos(id) ON DELETE SET NULL, criado TEXT NOT NULL, actualizado TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS marcacoes(
  id INTEGER PRIMARY KEY, utilizador_id INTEGER NOT NULL REFERENCES utilizadores(id) ON DELETE CASCADE, area TEXT NOT NULL,
  data TEXT NOT NULL, hora TEXT NOT NULL, assunto TEXT DEFAULT '', estado TEXT NOT NULL DEFAULT 'marcada', criado TEXT NOT NULL,
  UNIQUE(area, data, hora));
CREATE TABLE IF NOT EXISTS ocorrencias(
  id INTEGER PRIMARY KEY, ref TEXT UNIQUE NOT NULL, utilizador_id INTEGER REFERENCES utilizadores(id) ON DELETE SET NULL,
  categoria TEXT NOT NULL, descricao TEXT NOT NULL, local TEXT NOT NULL, lat REAL, lng REAL, foto TEXT DEFAULT '',
  estado TEXT NOT NULL DEFAULT 'recebida', resposta TEXT DEFAULT '', exemplo INTEGER NOT NULL DEFAULT 0,
  criado TEXT NOT NULL, actualizado TEXT NOT NULL);

-- Comércio: licenciamento e fiscalização
CREATE TABLE IF NOT EXISTS estabelecimentos(
  id INTEGER PRIMARY KEY, nome TEXT NOT NULL, actividade TEXT NOT NULL, area_m2 REAL, responsavel TEXT DEFAULT '',
  telefone TEXT DEFAULT '', morada TEXT DEFAULT '', lat REAL, lng REAL, estado TEXT NOT NULL DEFAULT 'por_regularizar',
  licenca TEXT DEFAULT '', validade TEXT DEFAULT '', pedido_id INTEGER REFERENCES pedidos(id) ON DELETE SET NULL,
  exemplo INTEGER NOT NULL DEFAULT 0, criado TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS visitas(
  id INTEGER PRIMARY KEY, estabelecimento_id INTEGER NOT NULL REFERENCES estabelecimentos(id) ON DELETE CASCADE,
  data TEXT NOT NULL, resultado TEXT NOT NULL, nota TEXT DEFAULT '', autor TEXT NOT NULL);

-- Agricultura
CREATE TABLE IF NOT EXISTS fazendas(
  id INTEGER PRIMARY KEY, nome TEXT NOT NULL, localidade TEXT DEFAULT '', area_ha REAL, produtos TEXT NOT NULL,
  descricao TEXT DEFAULT '', contacto TEXT DEFAULT '', lat REAL, lng REAL, foto TEXT DEFAULT '', fonte TEXT DEFAULT '',
  estado TEXT NOT NULL DEFAULT 'publicada', utilizador_id INTEGER REFERENCES utilizadores(id) ON DELETE SET NULL,
  tipo TEXT DEFAULT '', entrega TEXT DEFAULT '', rega INTEGER NOT NULL DEFAULT 0, criado TEXT DEFAULT '');
-- O que cada fazenda tem para vender: quantidade, preço e quando pode entregar
CREATE TABLE IF NOT EXISTS producoes(
  id INTEGER PRIMARY KEY, fazenda_id INTEGER NOT NULL REFERENCES fazendas(id) ON DELETE CASCADE, produto TEXT NOT NULL,
  quantidade REAL, unidade TEXT DEFAULT '', preco REAL, imediata INTEGER NOT NULL DEFAULT 0, disponivel TEXT DEFAULT '',
  actualizado TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS producoes_fazenda ON producoes(fazenda_id);
CREATE TABLE IF NOT EXISTS ofertas(
  id INTEGER PRIMARY KEY, utilizador_id INTEGER NOT NULL REFERENCES utilizadores(id) ON DELETE CASCADE, produto TEXT NOT NULL,
  quantidade TEXT NOT NULL, preco TEXT DEFAULT '', localidade TEXT DEFAULT '', descricao TEXT DEFAULT '',
  estado TEXT NOT NULL DEFAULT 'por_aprovar', criado TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS interesses(
  id INTEGER PRIMARY KEY, fazenda_id INTEGER REFERENCES fazendas(id) ON DELETE CASCADE,
  oferta_id INTEGER REFERENCES ofertas(id) ON DELETE CASCADE, assunto TEXT DEFAULT '', nome TEXT NOT NULL, contacto TEXT NOT NULL,
  mensagem TEXT NOT NULL, tratado INTEGER NOT NULL DEFAULT 0, criado TEXT NOT NULL);

-- Participação
CREATE TABLE IF NOT EXISTS propostas(
  id INTEGER PRIMARY KEY, utilizador_id INTEGER NOT NULL REFERENCES utilizadores(id) ON DELETE CASCADE, titulo TEXT NOT NULL,
  descricao TEXT NOT NULL, bairro TEXT DEFAULT '', categoria TEXT DEFAULT '', estado TEXT NOT NULL DEFAULT 'por_aprovar',
  resposta TEXT DEFAULT '', criado TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS apoios(
  proposta_id INTEGER NOT NULL REFERENCES propostas(id) ON DELETE CASCADE,
  utilizador_id INTEGER NOT NULL REFERENCES utilizadores(id) ON DELETE CASCADE, PRIMARY KEY(proposta_id, utilizador_id));
CREATE TABLE IF NOT EXISTS inqueritos(
  id INTEGER PRIMARY KEY, pergunta TEXT NOT NULL, opcoes TEXT NOT NULL, activo INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS votos(
  inquerito_id INTEGER NOT NULL REFERENCES inqueritos(id) ON DELETE CASCADE,
  utilizador_id INTEGER NOT NULL REFERENCES utilizadores(id) ON DELETE CASCADE, opcao TEXT NOT NULL,
  PRIMARY KEY(inquerito_id, utilizador_id));

-- Vida na cidade
CREATE TABLE IF NOT EXISTS pulsos(
  id INTEGER PRIMARY KEY, bairro TEXT NOT NULL, tema TEXT NOT NULL, estado TEXT NOT NULL, preco REAL, autor TEXT NOT NULL,
  exemplo INTEGER NOT NULL DEFAULT 0, criado TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS pulsos_quando ON pulsos(criado);
CREATE TABLE IF NOT EXISTS passes(
  utilizador_id INTEGER PRIMARY KEY REFERENCES utilizadores(id) ON DELETE CASCADE, nascimento TEXT NOT NULL, codigo TEXT NOT NULL UNIQUE, criado TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS talentos(
  id INTEGER PRIMARY KEY, utilizador_id INTEGER REFERENCES utilizadores(id) ON DELETE CASCADE, nome TEXT NOT NULL, oficio TEXT NOT NULL, area TEXT NOT NULL,
  bairro TEXT DEFAULT '', descricao TEXT DEFAULT '', preco TEXT DEFAULT '', ligacao TEXT DEFAULT '', foto TEXT DEFAULT '',
  estado TEXT NOT NULL DEFAULT 'por_aprovar', exemplo INTEGER NOT NULL DEFAULT 0, criado TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS espacos(
  id INTEGER PRIMARY KEY, nome TEXT NOT NULL, tipo TEXT DEFAULT '', local TEXT DEFAULT '', lotacao INTEGER, abre TEXT NOT NULL DEFAULT '08:00', fecha TEXT NOT NULL DEFAULT '18:00',
  descricao TEXT DEFAULT '', nota TEXT DEFAULT '', foto TEXT DEFAULT '', activo INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS reservas(
  id INTEGER PRIMARY KEY, espaco_id INTEGER NOT NULL REFERENCES espacos(id) ON DELETE CASCADE, utilizador_id INTEGER NOT NULL REFERENCES utilizadores(id) ON DELETE CASCADE,
  data TEXT NOT NULL, hora TEXT NOT NULL, motivo TEXT DEFAULT '', estado TEXT NOT NULL DEFAULT 'marcada', criado TEXT NOT NULL, UNIQUE(espaco_id, data, hora));
CREATE TABLE IF NOT EXISTS accoes(
  id INTEGER PRIMARY KEY, titulo TEXT NOT NULL, tipo TEXT DEFAULT '', data TEXT NOT NULL, hora TEXT DEFAULT '', horas REAL NOT NULL DEFAULT 3, local TEXT DEFAULT '',
  vagas INTEGER, descricao TEXT DEFAULT '', nota TEXT DEFAULT '', foto TEXT DEFAULT '', estado TEXT NOT NULL DEFAULT 'aberta');
CREATE TABLE IF NOT EXISTS inscricoes(
  accao_id INTEGER NOT NULL REFERENCES accoes(id) ON DELETE CASCADE, utilizador_id INTEGER NOT NULL REFERENCES utilizadores(id) ON DELETE CASCADE,
  presente INTEGER NOT NULL DEFAULT 0, criado TEXT NOT NULL, PRIMARY KEY(accao_id, utilizador_id));

-- Conteúdo público
CREATE TABLE IF NOT EXISTS avisos(
  id INTEGER PRIMARY KEY, titulo TEXT NOT NULL, texto TEXT DEFAULT '', nivel TEXT NOT NULL DEFAULT 'informacao', ate TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS noticias(
  id INTEGER PRIMARY KEY, titulo TEXT NOT NULL, categoria TEXT DEFAULT '', data TEXT NOT NULL, resumo TEXT DEFAULT '',
  corpo TEXT DEFAULT '', foto TEXT DEFAULT '', legenda TEXT DEFAULT '', fonte TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS eventos(
  id INTEGER PRIMARY KEY, titulo TEXT NOT NULL, tipo TEXT DEFAULT '', data TEXT NOT NULL, hora TEXT DEFAULT '',
  local TEXT DEFAULT '', descricao TEXT DEFAULT '', fonte TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS obras(
  id INTEGER PRIMARY KEY, titulo TEXT NOT NULL, area TEXT DEFAULT '', local TEXT DEFAULT '', estado TEXT NOT NULL DEFAULT 'contratada',
  progresso REAL, financiador TEXT DEFAULT '', empresa TEXT DEFAULT '', prazo TEXT DEFAULT '', numeros TEXT DEFAULT '',
  descricao TEXT DEFAULT '', foto TEXT DEFAULT '', fonte TEXT DEFAULT '', actualizado TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS documentos(
  id INTEGER PRIMARY KEY, titulo TEXT NOT NULL, tipo TEXT DEFAULT '', data TEXT DEFAULT '', descricao TEXT DEFAULT '', fonte TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS oportunidades(
  id INTEGER PRIMARY KEY, titulo TEXT NOT NULL, tipo TEXT DEFAULT '', entidade TEXT DEFAULT '', local TEXT DEFAULT '',
  prazo TEXT DEFAULT '', descricao TEXT DEFAULT '', contacto TEXT DEFAULT '', fonte TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS locais(
  id INTEGER PRIMARY KEY, nome TEXT NOT NULL, tipo TEXT DEFAULT '', localidade TEXT DEFAULT '', descricao TEXT DEFAULT '',
  corpo TEXT DEFAULT '', foto TEXT DEFAULT '', legenda TEXT DEFAULT '', lat REAL, lng REAL, fonte TEXT DEFAULT '', ordem INTEGER NOT NULL DEFAULT 50);
CREATE TABLE IF NOT EXISTS lugares(
  id INTEGER PRIMARY KEY, nome TEXT NOT NULL, tipo TEXT NOT NULL, lat REAL, lng REAL, contacto TEXT DEFAULT '',
  horario TEXT DEFAULT '', descricao TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS direcao(
  id INTEGER PRIMARY KEY, cargo TEXT NOT NULL, nome TEXT DEFAULT '', area TEXT DEFAULT '', nota TEXT DEFAULT '',
  contacto TEXT DEFAULT '', foto TEXT DEFAULT '', ordem INTEGER NOT NULL DEFAULT 50);

-- Funcionamento
CREATE TABLE IF NOT EXISTS perguntas(id INTEGER PRIMARY KEY, texto TEXT NOT NULL, criado TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS definicoes(chave TEXT PRIMARY KEY, valor TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS registo(
  id INTEGER PRIMARY KEY, autor TEXT NOT NULL, accao TEXT NOT NULL, alvo TEXT DEFAULT '', criado TEXT NOT NULL);
