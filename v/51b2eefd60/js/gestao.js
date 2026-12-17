// Área da administração: painel, filas de trabalho, fiscalização, conteúdos, relatórios e definições.
import { html, $, $$, api, estado, publico, dia, diaCurto, diaHora, diaSemana, hoje, kz, etiqueta, ESTADOS, icone, campo, campoMapa, ligarMapaEscolha, aoEnviar, dizer, encolher, enviarAnexos, mapa, janela, ir } from './nucleo.js';
import { AREAS } from './jovem.js';
import { marcaBelas } from './publico.js';
import { camposServico, escolherFicheiros, linhaTempo } from './conta.js';

const admin = () => estado.eu.papel === 'admin';
const SECCOES = [
  ['', 'Painel', 'grafico'], ['pedidos', 'Pedidos', 'lista'], ['balcao', 'Balcão', 'mais'], ['agenda', 'Atendimentos', 'calendario'], ['ocorrencias', 'Ocorrências', 'alerta'], ['juventude', 'Juventude e bairros', 'bola'],
  ['fiscalizacao', 'Fiscalização', 'loja'], ['contactos', 'Contactos', 'conversa'], ['conteudos', 'Conteúdos', 'jornal'], ['relatorios', 'Relatórios', 'documento'],
  ['utilizadores', 'Contas', 'equipa', 1], ['registo', 'Registo', 'selo', 1], ['definicoes', 'Definições', 'engrenagem', 1]];
const PAGINAS = { '': painel, pedidos, pedido, balcao, agenda, ocorrencias, fiscalizacao, contactos, conteudos, relatorios, utilizadores, registo, definicoes, juventude };
const vazio = t => html`<p class="vazio">${t}</p>`;
const opEstados = es => es.map(e => [e, ESTADOS[e]]);
const refrescar = () => ir((location.pathname.startsWith('/portal-municipe-belas') ? location.pathname.slice(22) || '/' : location.pathname) + location.search);

export async function gestao([seccao = '', id], q) {
  if (estado.eu.papel === 'municipe') return { titulo: 'Sem acesso', corpo: html`<section class="seccao"><div class="largura"><h1>Esta área é da administração</h1><p>A sua conta não tem acesso.</p><a class="botao" href="/portal-municipe-belas/conta">Ir para a minha conta</a></div></section>` };
  const f = PAGINAS[seccao], so = SECCOES.find(s => s[0] === seccao)?.[3];
  const pag = !f || (so && !admin()) ? { titulo: 'Não encontrado', corpo: vazio('Esta página não existe ou não tem acesso a ela.') } : await f(id, q);
  const activo = seccao === 'pedido' ? 'pedidos' : seccao;
  return {
    titulo: pag.titulo, gestao: true,
    corpo: html`<div class="g"><aside class="g-lado nao-imprimir"><a class="g-marca" href="/portal-municipe-belas/gestao">${marcaBelas}<span><b>Gestão</b></span></a>
      <nav aria-label="Gestão">${SECCOES.filter(s => !s[3] || admin()).map(([s, n, i]) => html`<a href="/portal-municipe-belas/gestao${s && '/' + s}"${s === activo && html` aria-current="page"`}>${icone(i)}<span>${n}</span></a>`)}</nav>
      <div class="g-eu"><b>${estado.eu.nome}</b><span>${estado.eu.departamento || (admin() ? 'Administrador' : 'Todos os departamentos')}</span><a href="/portal-municipe-belas/">Ver o portal</a><a href="/portal-municipe-belas/conta">A minha conta</a></div></aside>
      <div class="g-centro"><header class="g-cabeca"><h1>${pag.titulo}</h1>${pag.accao}</header>${pag.corpo}</div></div>`,
    ligar: pag.ligar,
  };
}

/* ---------- Painel ---------- */
async function painel() {
  const r = await api('GET', '/admin/resumo'), max = Math.max(1, ...r.por_semana.map(s => s.total)), maxS = Math.max(1, ...r.por_servico.map(s => s.total));
  const tarefas = [
    [r.por_atribuir, 'pedidos sem responsável', '/gestao/pedidos?vista=por_atribuir'], [r.por_confirmar, 'pagamentos por confirmar', '/gestao/pedidos?vista=abertos'],
    [r.por_aprovar, 'talentos ou propostas por aprovar', '/gestao/conteudos/' + r.aprovar_em], [r.interesses, 'contactos de compradores e investidores', '/gestao/contactos'], [r.caducam, 'licenças a caducar em 30 dias', '/gestao/fiscalizacao']].filter(t => t[0]);
  return {
    titulo: 'Painel',
    accao: html`<form class="g-procura" data-procurar>${icone('lupa')}<input type="search" name="q" aria-label="Procurar pedido" placeholder="Referência, nome ou telefone"></form>`,
    corpo: html`<div class="kpis"><a href="/portal-municipe-belas/gestao/pedidos"><b>${r.abertos}</b><span>Pedidos abertos</span></a><a href="/portal-municipe-belas/gestao/pedidos?vista=atrasados"${r.atrasados > 0 && html` class="mau"`}><b>${r.atrasados}</b><span>Fora do prazo</span></a><a href="/portal-municipe-belas/gestao/pedidos?vista=meus"><b>${r.meus}</b><span>Atribuídos a mim</span></a><a href="/portal-municipe-belas/gestao/ocorrencias"><b>${r.ocorrencias}</b><span>Ocorrências por resolver</span></a><a href="/portal-municipe-belas/gestao/agenda"><b>${r.marcacoes_hoje}</b><span>Atendimentos hoje</span></a><a href="/portal-municipe-belas/gestao/relatorios"><b>${r.dias_medio == null ? '0' : String(r.dias_medio).replace('.', ',')}</b><span>Dias, em média, até concluir</span></a></div>
      <div class="g-duas"><section class="cartao"><h2>Pedidos recebidos por semana</h2><div class="barras" role="img" aria-label="Pedidos recebidos nas últimas 12 semanas: ${r.por_semana.map(s => s.total).join(', ')}">${r.por_semana.map((s, i) => html`<div tabindex="0" data-dica="Semana de ${diaCurto(s.semana)}: ${s.total}"><i style="height:${s.total / max * 100}%">${(s.total === max || i === 11) && html`<b>${s.total}</b>`}</i><small>${i % 3 === 0 || i === 11 ? diaCurto(s.semana).slice(0, 5) : ''}</small></div>`)}</div></section>
      <section class="cartao"><h2>Precisa de atenção</h2>${tarefas.length ? html`<ul class="tarefas">${tarefas.map(([n, t, u]) => html`<li><a href="${u}"><b>${n}</b><span>${t}</span>${icone('seta')}</a></li>`)}</ul>` : vazio('Nada pendente. Bom trabalho.')}</section>
      <section class="cartao"><h2>Prazos mais próximos</h2>${r.urgentes.length ? html`<ul class="tarefas">${r.urgentes.map(p => html`<li><a href="/portal-municipe-belas/gestao/pedido/${p.ref}"><span><strong>${p.servico}</strong>${p.nome}</span>${prazo(p)}</a></li>`)}</ul>` : vazio('Não há pedidos abertos.')}</section>
      <section class="cartao"><h2>Serviços mais pedidos em 90 dias</h2>${r.por_servico.length ? html`<ul class="barras-h">${r.por_servico.map(s => html`<li><span>${s.nome}</span><i style="--v:${s.total / maxS}"></i><b>${s.total}</b></li>`)}</ul>` : vazio('Ainda sem pedidos.')}</section>
      ${r.perguntas.length > 0 && html`<section class="cartao"><h2>O assistente não soube responder</h2><ul class="simples">${r.perguntas.map(p => html`<li><span>${p.texto}<small>${diaHora(p.criado)}</small></span><button class="ligacao" data-pergunta="${p.id}">Tratada</button></li>`)}</ul></section>`}</div>`,
    ligar(el) {
      $('[data-procurar]', el).onsubmit = e => { e.preventDefault(); ir('/gestao/pedidos?vista=todos&q=' + encodeURIComponent(e.target.elements.q.value)); };
      el.addEventListener('click', async e => { const b = e.target.closest('[data-pergunta]'); if (b) { await api('DELETE', '/admin/perguntas/' + b.dataset.pergunta); b.closest('li').remove(); } });
    },
  };
}
const aberto = e => !['concluido', 'rejeitado'].includes(e);
function prazo(p) {
  if (!aberto(p.estado) || !p.limite) return html`<span class="suave">${p.limite ? diaCurto(p.limite) : ''}</span>`;
  const d = Math.round((Date.parse(p.limite) - Date.parse(hoje())) / 864e5);
  return html`<span class="prazo${d < 0 ? ' mau' : d < 3 ? ' perto' : ''}">${d < 0 ? `${-d} ${d === -1 ? 'dia' : 'dias'} de atraso` : d === 0 ? 'Acaba hoje' : `Faltam ${d} ${d === 1 ? 'dia' : 'dias'}`}</span>`;
}

/* ---------- Pedidos ---------- */
const VISTAS = [['abertos', 'Abertos'], ['meus', 'Meus'], ['por_atribuir', 'Sem responsável'], ['atrasados', 'Fora do prazo'], ['pendente', 'À espera do munícipe'], ['concluido', 'Concluídos'], ['rejeitado', 'Recusados'], ['todos', 'Todos']];
async function pedidos(_, q) {
  const vista = q.get('vista') || 'abertos', s = q.get('q') || '', ps = await api('GET', `/admin/pedidos?vista=${vista}&q=${encodeURIComponent(s)}`);
  return {
    titulo: 'Pedidos', accao: html`<a class="botao curto" href="/portal-municipe-belas/gestao/balcao">Registar no balcão</a>`,
    corpo: html`<div class="g-barra"><nav class="abas" aria-label="Filtrar">${VISTAS.map(([v, n]) => html`<a href="/portal-municipe-belas/gestao/pedidos?vista=${v}"${v === vista && html` aria-current="page"`}>${n}</a>`)}</nav><form class="g-procura" data-procurar>${icone('lupa')}<input type="search" name="q" value="${s}" aria-label="Procurar" placeholder="Referência, nome ou telefone"></form></div>
      ${ps.length ? html`<div class="tabela"><table><thead><tr><th>Pedido</th><th>Munícipe</th><th>Estado</th><th>Prazo interno</th><th>Responsável</th></tr></thead><tbody>${ps.map(p => html`<tr><td><a href="/portal-municipe-belas/gestao/pedido/${p.ref}"><strong>${p.servico}</strong></a><small>${p.ref}, ${diaCurto(p.criado)}${p.origem === 'balcao' && ', balcão'}</small></td><td>${p.nome}</td><td>${etiqueta(p.estado)}</td><td>${prazo(p)}</td><td>${p.responsavel || html`<span class="suave">Ninguém</span>`}</td></tr>`)}</tbody></table></div>` : vazio('Não há pedidos nesta lista.')}`,
    ligar(el) { $('[data-procurar]', el).onsubmit = e => { e.preventDefault(); ir(`/gestao/pedidos?vista=todos&q=${encodeURIComponent(e.target.elements.q.value)}`); }; },
  };
}

async function pedido(ref) {
  const [p, eq] = await Promise.all([api('GET', '/pedidos/' + ref), api('GET', '/admin/equipa')]), fechado = !aberto(p.estado);
  return {
    titulo: p.servico, accao: html`${etiqueta(p.estado)}`,
    corpo: html`<p class="g-sub"><a href="/portal-municipe-belas/gestao/pedidos">Pedidos</a> ${p.ref}, recebido a ${dia(p.criado)}${p.origem === 'balcao' && ' no balcão'}. ${prazo(p)}</p>
    <div class="g-pedido"><div>
      <section class="cartao"><h2>Dados</h2><dl class="ficha"><dt>Munícipe</dt><dd>${p.nome}</dd><dt>Telefone</dt><dd><a href="tel:${p.telefone}">${p.telefone}</a></dd><dt>BI</dt><dd>${p.bi || 'Não indicado'}</dd><dt>Bairro</dt><dd>${p.bairro}</dd>${p.respostas.map(([r, v]) => html`<dt>${r}</dt><dd>${v}</dd>`)}</dl></section>
      <section class="cartao"><h2>Ficheiros</h2>${p.anexos.length ? html`<ul class="visto">${p.anexos.map(a => html`<li><a href="/portal-municipe-belas/api/anexos/${a.id}" target="_blank">${a.nome}</a> <small class="suave">${diaCurto(a.criado)}</small></li>`)}</ul>` : vazio('O munícipe não enviou ficheiros.')}${!fechado && html`<form class="formulario" data-anexar>${escolherFicheiros('Digitalizar para o processo')}<button class="botao sec curto">Juntar</button></form>`}</section>
      <section class="cartao"><h2>Pagamentos</h2>${p.pagamentos.length ? html`<ul class="simples">${p.pagamentos.map(g => html`<li><span><strong>${kz(g.valor)}</strong><small>${g.descricao}. Referência ${g.referencia}</small>${g.anexo_id && html`<small><a href="/portal-municipe-belas/api/anexos/${g.anexo_id}" target="_blank">Ver comprovativo</a></small>`}</span><span class="lado">${etiqueta(g.estado)}${['por_pagar', 'em_verificacao'].includes(g.estado) && html`<button class="ligacao" data-pag="${g.id}" data-e="confirmado">Confirmar</button>${g.estado === 'em_verificacao' && html`<button class="ligacao" data-pag="${g.id}" data-e="por_pagar">Não aceitar</button>`}<button class="ligacao" data-pag="${g.id}" data-e="anulado">Anular</button>`}</span></li>`)}</ul>` : vazio('Sem guias emitidas.')}
        ${!fechado && html`<details><summary>Emitir guia de pagamento</summary><form class="formulario" data-guia>${campo('descricao', 'Descrição', 'texto', true, { valor: 'Taxa: ' + p.servico })}${campo('valor', 'Valor em kwanzas', 'numero', true, { min: 1 })}${campo('referencia', 'Referência RUPE', 'texto', true, { ajuda: 'A referência é criada no portal do Estado e escrita aqui.' })}<button class="botao sec">Emitir guia</button></form></details>`}</section>
      <section class="cartao"><h2>Histórico visto pelo munícipe</h2>${linhaTempo(p.eventos)}</section></div>
    <div><section class="cartao destaque"><h2>${fechado ? 'Reabrir ou corrigir' : 'Responder'}</h2><form class="formulario" data-tratar>${campo('estado', 'Novo estado', 'opcoes', true, { valor: p.estado === 'submetido' ? 'em_analise' : p.estado, opcoes: opEstados(['em_analise', 'pendente', 'aprovado', 'concluido', 'rejeitado']) })}${campo('nota', 'Mensagem para o munícipe', 'area')}
        <div data-doc hidden>${campo('documento', 'Texto do documento a emitir', 'area', false, { valor: p.documento, linhas: 12, ajuda: 'Confirme os dados. O título fica na primeira linha. Deixe em branco se não há documento.' })}</div><button class="botao">Guardar resposta</button></form>${p.tem_documento && html`<p><a href="/portal-municipe-belas/documento/${p.ref}">Abrir o documento emitido</a></p>`}</section>
      <section class="cartao"><h2>Quem trata</h2><form class="formulario" data-atribuir>${campo('responsavel_id', 'Responsável', 'opcoes', false, { valor: p.responsavel_id, vazio: 'Ninguém', opcoes: eq.map(e => [e.id, e.nome + (e.departamento ? ` (${e.departamento})` : '')]) })}${campo('limite', 'Prazo interno', 'data', true, { valor: p.limite })}<button class="botao sec">Guardar</button></form></section>
      <section class="cartao"><h2>Notas internas</h2><p class="suave pequeno">Só a equipa as vê.</p><form class="formulario" data-notar>${campo('texto', 'Nova nota', 'area', true)}<button class="botao sec">Juntar nota</button></form>${(p.notas || []).length > 0 && html`<ul class="notas">${p.notas.map(n => html`<li>${n.texto}<small>${n.autor}, ${diaHora(n.criado)}</small></li>`)}</ul>`}</section></div></div>`,
    ligar(el) {
      const t = $('[data-tratar]', el), ver = () => { $('[data-doc]', t).hidden = t.elements.estado.value !== 'concluido'; };
      t.elements.estado.onchange = ver; ver();
      const f = (s, u, msg) => aoEnviar($(s, el), async d => { await api('POST', `/admin/pedidos/${ref}${u}`, d); dizer(msg); refrescar(); });
      f('[data-tratar]', '', 'Resposta guardada. O munícipe foi avisado na conta dele.'); f('[data-atribuir]', '/atribuir', 'Atribuição guardada.'); f('[data-notar]', '/notas', 'Nota guardada.'); f('[data-guia]', '/pagamentos', 'Guia emitida.');
      aoEnviar($('[data-anexar]', el), async (_, g) => { const fs = $('#ficheiros', g).files; if (!fs.length) throw new Error('Escolha primeiro o ficheiro.'); await enviarAnexos(ref, fs); refrescar(); });
      el.addEventListener('click', async e => {
        const b = e.target.closest('[data-pag]');
        if (b && (b.dataset.e !== 'anulado' || confirm('Anular esta guia?'))) { await api('POST', '/admin/pagamentos/' + b.dataset.pag, { estado: b.dataset.e }); refrescar(); }
      });
    },
  };
}

async function balcao() {
  const { servicos: ss } = await publico();
  return {
    titulo: 'Balcão',
    corpo: html`<div class="g-duas"><section class="cartao"><h2>Registar um pedido presencial</h2><p>Para quem vem ao balcão. Se a pessoa ainda não tem conta, é criada agora.</p><form class="formulario" data-balcao>${campo('servico', 'Serviço', 'opcoes', true, { opcoes: ss.map(s => [s.id, s.nome]) })}${campo('telefone', 'Telefone do munícipe', 'tel', true)}${campo('nome', 'Nome completo', 'texto', true)}${campo('bi', 'Número do BI', 'texto', false)}${campo('bairro', 'Bairro', 'texto', true)}<div data-campos></div><button class="botao">Registar pedido</button></form></section><div data-feito></div></div>`,
    ligar(el) {
      const f = $('[data-balcao]', el), z = $('[data-campos]', f);
      f.elements.servico.onchange = () => { const s = ss.find(x => x.id === f.elements.servico.value); z.innerHTML = html`${s && s.campos.length > 0 && html`<fieldset><legend>${s.nome}</legend>${camposServico({ campos: s.campos.map(([n, ...r]) => ['d_' + n, ...r]) })}</fieldset>`}`; };
      aoEnviar(f, async d => {
        const dados = Object.fromEntries(Object.entries(d).filter(([k]) => k.startsWith('d_')).map(([k, v]) => [k.slice(2), v]));
        const r = await api('POST', '/admin/balcao', { servico: d.servico, telefone: d.telefone, nome: d.nome, bi: d.bi, bairro: d.bairro, dados });
        f.reset(); z.innerHTML = '';
        $('[data-feito]', el).innerHTML = html`<section class="cartao destaque"><h2>Pedido registado</h2><p>Dê esta referência a ${r.nome}:</p><p class="codigo">${r.ref}</p>${r.senha && html`<p>Conta criada. Palavra-passe provisória, mostrada só agora:</p><p class="codigo">${r.senha}</p>`}<div class="accoes"><a class="botao" href="/portal-municipe-belas/gestao/pedido/${r.ref}">Abrir o pedido</a></div></section>`;
      });
    },
  };
}

/* ---------- Atendimentos e ocorrências ---------- */
async function agenda() {
  const ms = await api('GET', '/admin/marcacoes'), dias = [...new Set(ms.map(m => m.data))];
  return {
    titulo: 'Atendimentos',
    corpo: dias.length ? html`${dias.map(d => html`<section class="cartao${d === hoje() ? ' destaque' : ''}"><h2>${d === hoje() ? 'Hoje, ' : ''}${diaSemana(d)}</h2><ul class="simples">${ms.filter(m => m.data === d).map(m => html`<li><b class="hora">${m.hora}</b><span><strong>${m.nome}</strong><small>${m.assunto}. ${m.area}. ${m.telefone}</small></span><select data-presenca="${m.id}" aria-label="Presença de ${m.nome}">${opEstados(['marcada', 'atendida', 'faltou']).map(([v, n]) => html`<option value="${v}"${v === m.estado && html` selected`}>${n}</option>`)}</select></li>`)}</ul></section>`)}` : vazio('Não há atendimentos marcados.'),
    ligar(el) { el.addEventListener('change', async e => { if (e.target.dataset.presenca) { await api('POST', '/admin/marcacoes/' + e.target.dataset.presenca, { estado: e.target.value }); dizer('Guardado.'); } }); },
  };
}

async function ocorrencias() {
  const os = await api('GET', '/admin/ocorrencias');
  return {
    titulo: 'Ocorrências', accao: html`<a class="botao sec curto" href="/portal-municipe-belas/api/admin/exportar/ocorrencias?de=2020-01-01" download>Exportar</a>`,
    corpo: html`<div class="g-mapa"><div><div class="filtros" role="group" aria-label="Filtrar">${[['', 'Por resolver'], ['resolvida', 'Resolvidas'], ['arquivada', 'Arquivadas']].map(([v, n]) => html`<button type="button" data-vista="${v}" aria-pressed="${!v}">${n}</button>`)}</div><ul class="cartoes" data-lista></ul></div><div class="fixo"><div class="mapa alto" data-mapa></div></div></div>`,
    async ligar(el) {
      let m, pontos = [], vista = '';
      const mostrar = () => {
        const vis = os.filter(o => vista ? o.estado === vista : ['recebida', 'em_resolucao'].includes(o.estado));
        $('[data-lista]', el).innerHTML = vis.length ? html`${vis.map(o => html`<li><button type="button" data-ver="${o.id}"><span>${etiqueta(o.estado)}<small>${diaCurto(o.criado)}</small></span><strong>${o.categoria}: ${o.local}</strong><span>${o.descricao}</span></button></li>`)}` : html`<li>${vazio('Não há ocorrências nesta lista.')}</li>`;
        if (!m) return;
        pontos.forEach(p => p.remove());
        pontos = vis.filter(o => o.lat != null).map(o => m.ponto(o.lat, o.lng, o.estado).bindTooltip(String(html`${o.categoria}: ${o.local}`)).on('click', () => ficha(o)));
      };
      const ficha = o => {
        const j = janela(html`<button type="button" class="fechar" data-fechar aria-label="Fechar">${icone('fechar')}</button><h2>${o.categoria}</h2><p>${o.descricao}</p>${o.foto && html`<img class="janela-foto" src="/portal-municipe-belas/api/admin/ocorrencias/${o.id}/foto" alt="Fotografia enviada">`}<dl class="ficha"><dt>Onde</dt><dd>${o.local}</dd><dt>Referência</dt><dd>${o.ref}</dd><dt>Comunicado por</dt><dd>${o.nome ? `${o.nome}, ${o.telefone}` : 'Sem conta'}</dd><dt>Em</dt><dd>${diaHora(o.criado)}</dd></dl><form class="formulario">${campo('estado', 'Estado', 'opcoes', true, { valor: o.estado, opcoes: opEstados(['recebida', 'em_resolucao', 'resolvida', 'arquivada']) })}${campo('resposta', 'Resposta ao munícipe', 'area', false, { valor: o.resposta })}<button class="botao">Guardar</button></form>`);
        aoEnviar($('form', j), async d => { await api('POST', '/admin/ocorrencias/' + o.id, d); Object.assign(o, d); j.close(); dizer('Ocorrência actualizada.'); mostrar(); });
      };
      el.addEventListener('click', e => {
        const b = e.target.closest('[data-vista]'), v = e.target.closest('[data-ver]');
        if (b) { vista = b.dataset.vista; $$('[data-vista]', el).forEach(x => x.setAttribute('aria-pressed', x === b)); mostrar(); }
        if (v) ficha(os.find(o => o.id == v.dataset.ver));
      });
      mostrar(); m = await mapa($('[data-mapa]', el)); mostrar();
    },
  };
}

/* ---------- Fiscalização ---------- */
const formEstabelecimento = (e = {}) => html`<form class="formulario" data-estab>${campo('nome', 'Nome', 'texto', true, { valor: e.nome })}${campo('actividade', 'Actividade', 'texto', true, { valor: e.actividade })}${campo('morada', 'Morada', 'texto', true, { valor: e.morada })}${campo('responsavel', 'Responsável', 'texto', false, { valor: e.responsavel })}${campo('telefone', 'Telefone', 'tel', false, { valor: e.telefone })}${campo('area_m2', 'Área em m²', 'numero', false, { valor: e.area_m2, min: 0 })}${campo('estado', 'Situação da licença', 'opcoes', true, { valor: e.estado || 'por_regularizar', opcoes: opEstados(['por_regularizar', 'licenciado', 'caducado', 'encerrado']) })}${campo('licenca', 'Número da licença', 'texto', false, { valor: e.licenca })}${campo('validade', 'Válida até', 'data', false, { valor: e.validade })}${campoMapa(e.lat, e.lng)}<button class="botao">Guardar</button></form>`;
async function fiscalizacao(id) {
  if (id) {
    const e = id === 'novo' ? {} : await api('GET', '/admin/estabelecimentos/' + id);
    return {
      titulo: e.nome || 'Novo estabelecimento', accao: e.estado && etiqueta(e.estado),
      corpo: html`<p class="g-sub"><a href="/portal-municipe-belas/gestao/fiscalizacao">Fiscalização</a>${e.ref && html` Processo <a href="/portal-municipe-belas/gestao/pedido/${e.ref}">${e.ref}</a>`}</p><div class="g-pedido"><section class="cartao"><h2>Ficha</h2>${formEstabelecimento(e)}</section>${e.id && html`<div><section class="cartao destaque"><h2>Registar visita</h2><form class="formulario" data-visita>${campo('resultado', 'Resultado', 'opcoes', true, { opcoes: opEstados(['conforme', 'notificado', 'multa', 'encerramento']) })}${campo('nota', 'Observações', 'area')}<button class="botao">Registar visita</button></form></section><section class="cartao"><h2>Visitas anteriores</h2>${e.visitas.length ? html`<ul class="notas">${e.visitas.map(v => html`<li><b>${ESTADOS[v.resultado]}</b>${v.nota && html`<br>${v.nota}`}<small>${v.autor}, ${dia(v.data)}</small></li>`)}</ul>` : vazio('Ainda não foi visitado.')}</section></div>`}</div>`,
      ligar(el) {
        const f = $('[data-estab]', el);
        ligarMapaEscolha(f);
        aoEnviar(f, async d => { const r = await api('POST', '/admin/estabelecimentos' + (e.id ? '/' + e.id : ''), d); dizer('Ficha guardada.'); ir('/gestao/fiscalizacao/' + r.id); });
        aoEnviar($('[data-visita]', el), async d => { await api('POST', `/admin/estabelecimentos/${e.id}/visitas`, d); dizer('Visita registada.'); refrescar(); });
      },
    };
  }
  const es = await api('GET', '/admin/estabelecimentos'), conta = s => es.filter(e => e.estado === s).length, limite = new Date(Date.parse(hoje()) + 30 * 864e5).toISOString().slice(0, 10);
  return {
    titulo: 'Fiscalização', accao: html`<a class="botao curto" href="/portal-municipe-belas/gestao/fiscalizacao/novo">Novo estabelecimento</a>`,
    corpo: html`<div class="g-barra"><div class="filtros" role="group" aria-label="Filtrar">${[['', `Todos (${es.length})`], ...['por_regularizar', 'licenciado', 'caducado', 'encerrado'].map(s => [s, `${ESTADOS[s]} (${conta(s)})`])].map(([v, n]) => html`<button type="button" data-vista="${v}" aria-pressed="${!v}">${n}</button>`)}</div><a class="botao sec curto" href="/portal-municipe-belas/api/admin/exportar/estabelecimentos?de=2020-01-01" download>Exportar</a></div>
      <div class="mapa baixo" data-mapa></div><div class="tabela"><table><thead><tr><th>Estabelecimento</th><th>Morada</th><th>Situação</th><th>Validade</th><th>Última visita</th></tr></thead><tbody data-linhas></tbody></table></div>`,
    async ligar(el) {
      let m, pontos = [], vista = '';
      const mostrar = () => {
        const vis = es.filter(e => !vista || e.estado === vista);
        $('[data-linhas]', el).innerHTML = html`${vis.map(e => html`<tr><td><a href="/portal-municipe-belas/gestao/fiscalizacao/${e.id}"><strong>${e.nome}</strong></a><small>${e.actividade}</small></td><td>${e.morada}</td><td>${etiqueta(e.estado)}</td><td>${e.validade ? html`<span${e.validade <= limite && html` class="prazo perto"`}>${diaCurto(e.validade)}</span>` : ''}</td><td>${e.ultima_visita ? diaCurto(e.ultima_visita) : html`<span class="suave">Nunca</span>`}</td></tr>`)}`;
        if (!m) return;
        pontos.forEach(p => p.remove());
        pontos = vis.filter(e => e.lat != null).map(e => m.ponto(e.lat, e.lng, e.estado).bindTooltip(String(html`${e.nome}: ${ESTADOS[e.estado]}`)).on('click', () => ir('/gestao/fiscalizacao/' + e.id)));
      };
      el.addEventListener('click', e => { const b = e.target.closest('[data-vista]'); if (b) { vista = b.dataset.vista; $$('[data-vista]', el).forEach(x => x.setAttribute('aria-pressed', x === b)); mostrar(); } });
      mostrar(); m = await mapa($('[data-mapa]', el)); mostrar();
    },
  };
}

async function contactos() {
  const is = await api('GET', '/admin/interesses');
  return {
    titulo: 'Contactos de compradores e investidores',
    corpo: is.length ? html`<ul class="cartoes colunas">${is.map(i => html`<li class="cartao${i.tratado ? ' tratado' : ''}"><small>${diaHora(i.criado)}</small><h2>${i.assunto}</h2><p>${i.mensagem}</p><dl class="ficha"><dt>Quem escreve</dt><dd>${i.nome}</dd><dt>Contacto</dt><dd>${i.contacto}</dd>${i.produtor && html`<dt>Produtor</dt><dd>${i.produtor}</dd>`}</dl>${i.tratado ? html`<p class="suave">Tratado</p>` : html`<button class="botao sec curto" data-tratar="${i.id}">Marcar como tratado</button>`}</li>`)}</ul>` : vazio('Ainda ninguém escreveu. As mensagens das páginas Fazendas, Mercado e Investir chegam aqui.'),
    ligar(el) { el.addEventListener('click', async e => { const b = e.target.closest('[data-tratar]'); if (b) { await api('POST', '/admin/interesses/' + b.dataset.tratar); refrescar(); } }); },
  };
}

/* ---------- Conteúdos ---------- */
const T = (r, ob) => ['texto', r, ob], A = (r, ob) => ['area', r, ob], D = (r, ob) => ['data', r, ob], F = ['foto', 'Fotografia'], L = r => ['texto', r || 'Ligação para a fonte'], N = r => ['numero', r];
const FICHAS = {
  talentos: ['Talentos', { oficio: T('O que faz', 1), nome: T('Nome a mostrar', 1), area: ['opcoes', 'Área', 1, AREAS], bairro: T('Bairro'), descricao: A('Descrição'), preco: T('Preço'), ligacao: T('Página com trabalhos'), estado: ['opcoes', 'Estado', 1, opEstados(['publicada', 'por_aprovar', 'oculta'])], foto: F }, n => `${n.area}. ${n.nome}, ${n.bairro}${n.autor ? '. ' + n.autor : ''}`],
  accoes: ['Voluntariado', { titulo: T('Título', 1), tipo: T('Tipo'), data: D('Data', 1), hora: T('Hora'), horas: N('Horas certificadas'), local: T('Local'), vagas: N('Vagas'), descricao: A('Descrição'), nota: T('Nota'), estado: ['opcoes', 'Estado', 1, opEstados(['aberta', 'encerrada'])], foto: F }, n => `${dia(n.data)}, ${n.local}`],
  espacos: ['Espaços', { nome: T('Nome', 1), tipo: T('Tipo'), local: T('Local'), lotacao: N('Lotação'), abre: ['texto', 'Abre às', 1, null, 'Por exemplo 08:00'], fecha: ['texto', 'Fecha às', 1, null, 'Por exemplo 18:00'], descricao: A('Descrição'), nota: T('Nota'), activo: ['opcoes', 'Aceita reservas?', 1, [['1', 'Sim'], ['0', 'Não']]], foto: F }, n => n.local],
  noticias: ['Notícias', { titulo: T('Título', 1), categoria: T('Tema'), data: D('Data', 1), resumo: A('Resumo'), corpo: A('Texto'), foto: F, legenda: T('Legenda da fotografia'), fonte: L() }, n => dia(n.data)],
  avisos: ['Avisos', { titulo: T('Título', 1), texto: A('Texto'), nivel: ['opcoes', 'Importância', 1, [['informacao', 'Informação'], ['urgente', 'Urgente']]], ate: D('Mostrar até') }, n => n.texto],
  eventos: ['Agenda', { titulo: T('Título', 1), tipo: ['texto', 'Tipo', 0, null, 'Se escrever Feriado, as marcações fecham nesse dia.'], data: D('Data', 1), hora: T('Hora'), local: T('Local'), descricao: A('Descrição'), fonte: L() }, n => dia(n.data)],
  obras: ['Obras', { titulo: T('Título', 1), area: T('Área'), local: T('Local'), estado: ['opcoes', 'Estado', 1, opEstados(['planeada', 'contratada', 'em_curso', 'concluida', 'parada'])], progresso: N('Percentagem executada'), prazo: T('Prazo'), financiador: T('Quem paga'), empresa: T('Quem constrói'), numeros: ['area', 'Números', 0, null, 'Um por linha, por exemplo: 77 km|de rede'], descricao: A('Descrição'), foto: F, fonte: L(), actualizado: D('Actualizado em') }, n => n.local],
  propostas: ['Propostas', { titulo: T('Título', 1), descricao: A('Descrição', 1), bairro: T('Bairro'), estado: ['opcoes', 'Estado', 1, opEstados(['por_aprovar', 'em_votacao', 'aceite', 'nao_aceite', 'oculta'])], resposta: A('Resposta da administração') }, n => `${n.autor}. ${n.apoios} apoios`],
  inqueritos: ['Inquéritos', { pergunta: T('Pergunta', 1), opcoes: ['area', 'Opções', 1, null, 'Uma por linha.'], activo: ['opcoes', 'Aberto?', 1, [['1', 'Sim'], ['0', 'Não']]] }, n => n.activo ? 'Aberto' : 'Fechado'],
  servicos: ['Serviços', { nome: T('Nome', 1), categoria: T('Grupo', 1), area: ['area_atendimento', 'Departamento'], descricao: A('Descrição'), documentos: ['area', 'Documentos necessários', 0, null, 'Um por linha.'], taxa: T('Taxa'), prazo: T('Prazo indicado ao público'), prazo_dias: N('Prazo interno, em dias'), modelo: ['area', 'Modelo do documento', 0, null, 'O título fica na primeira linha. {nome}, {bi}, {municipio} e os nomes dos campos são preenchidos sozinhos.'], palavras: ['texto', 'Palavras para a procura e o assistente'], activo: ['opcoes', 'Disponível?', 1, [['1', 'Sim'], ['0', 'Não']]] }, n => n.area],
  locais: ['Turismo', { nome: T('Nome', 1), tipo: T('Tipo'), localidade: T('Localidade'), descricao: T('Frase curta'), corpo: A('Texto'), foto: F, legenda: T('Legenda da fotografia'), fonte: L(), ordem: N('Ordem'), lat: ['mapa'] }, n => n.tipo],
  direcao: ['Direcção', { cargo: T('Cargo', 1), nome: T('Nome'), area: T('Área'), nota: T('Nota'), contacto: T('Contacto'), foto: F, ordem: N('Ordem') }, n => n.nome],
  documentos: ['Documentos', { titulo: T('Título', 1), tipo: T('Tipo'), data: D('Data'), descricao: A('Descrição'), fonte: ['ficheiro', 'Ligação ou PDF'] }, n => n.tipo],
  oportunidades: ['Emprego e apoios', { titulo: T('Título', 1), tipo: T('Tipo'), entidade: T('Entidade'), local: T('Local'), prazo: D('Até'), descricao: A('Descrição'), contacto: T('Contacto'), fonte: L() }, n => n.entidade],
};
const SO_EDITAR = ['servicos', 'ofertas', 'propostas'];
async function conteudos(tab = 'noticias') {
  const ficha = FICHAS[tab];
  if (!ficha) return { titulo: 'Conteúdos', corpo: vazio('Não encontrado.') };
  const ls = await api('GET', '/admin/conteudo/' + tab), [nome, campos, sub] = ficha, porAprovar = ls.filter(x => x.estado === 'por_aprovar');
  ls.sort((a, b) => (b.estado === 'por_aprovar') - (a.estado === 'por_aprovar'));
  const nomeDe = x => x.titulo || x.nome || x.produto || x.pergunta || x.cargo;
  const desenhar = (x = {}) => Object.entries(campos).map(([c, [t, r, ob, op, ajuda]]) => {
    const v = x[c] ?? (c === 'data' || c === 'actualizado' ? hoje() : '');
    if (t === 'mapa') return campoMapa(x.lat, x.lng);
    if (t === 'foto') return html`<input type="hidden" name="${c}" value="${v || ''}"><div class="campo"><label>${r} <span class="opc">(opcional)</span>${v && html`<img class="janela-foto" src="${v}" alt="Fotografia actual">`}<input type="file" data-foto="${c}" accept="image/jpeg,image/png,image/webp"></label></div>`;
    if (t === 'ficheiro') return html`${campo(c, r, 'texto', false, { valor: v })}<div class="campo"><label>Enviar do computador <input type="file" data-foto="${c}" accept="image/jpeg,image/png,image/webp,application/pdf"></label></div>`;
    if (t === 'area_atendimento') return campo(c, r, 'opcoes', true, { valor: v, opcoes: estado.municipio.areas_atendimento });
    return campo(c, r, t, !!ob, { valor: v, opcoes: op, ajuda, linhas: ['corpo', 'modelo'].includes(c) ? 12 : '' });
  });
  return {
    titulo: 'Conteúdos', accao: admin() && !SO_EDITAR.includes(tab) && html`<button class="botao curto" data-editar="">Adicionar</button>`,
    corpo: html`<nav class="abas" aria-label="Tipo de conteúdo">${Object.entries(FICHAS).map(([k, f]) => html`<a href="/portal-municipe-belas/gestao/conteudos/${k}"${k === tab && html` aria-current="page"`}>${f[0]}</a>`)}</nav>${!admin() && html`<p class="recado">Só os administradores podem alterar conteúdos.</p>`}${porAprovar.length > 0 && html`<p class="recado">${porAprovar.length} por aprovar.</p>`}
      ${ls.length ? html`<ul class="simples conteudos">${ls.map(x => html`<li>${x.foto && html`<img src="${x.foto}" alt="" loading="lazy">`}<span><strong>${nomeDe(x)}</strong><small>${sub(x)}</small></span>${x.estado && etiqueta(x.estado)}${admin() && x.estado === 'por_aprovar' && html`<button class="botao curto" data-aprovar="${x.id}">${tab === 'propostas' ? 'Pôr em votação' : 'Aprovar'}</button>`}${admin() && html`<button class="botao sec curto" data-editar="${x.id}">Editar</button>`}</li>`)}</ul>` : vazio('Ainda não há nada aqui.')}`,
    ligar(el) {
      el.addEventListener('click', async e => {
        const b = e.target.closest('[data-editar]'), ap = e.target.closest('[data-aprovar]');
        if (ap) {
          ap.disabled = true;
          try { await api('POST', `/admin/conteudo/${tab}/${ap.dataset.aprovar}`, { estado: tab === 'propostas' ? 'em_votacao' : 'publicada' }); publico(true); dizer('Aprovado. A pessoa foi avisada.'); refrescar(); } catch (err) { ap.disabled = false; dizer(err.message); }
          return;
        }
        if (!b) return;
        const x = ls.find(y => y.id == b.dataset.editar), j = janela(html`<button type="button" class="fechar" data-fechar aria-label="Fechar">${icone('fechar')}</button><h2>${x ? 'Editar' : 'Adicionar'}: ${nome}</h2><form class="formulario">${desenhar(x)}<div class="accoes"><button class="botao">Guardar</button>${x && tab !== 'servicos' && html`<button type="button" class="ligacao perigo" data-apagar>Apagar</button>`}</div></form>`, 'larga'), f = $('form', j);
        if (campos.lat) ligarMapaEscolha(f);
        const fechar = msg => { j.close(); publico(true); dizer(msg); refrescar(); };
        aoEnviar(f, async d => {
          for (const i of $$('[data-foto]', f)) if (i.files[0]) d[i.dataset.foto] = (await api('POST', '/admin/fotos', await encolher(i.files[0]))).foto;
          await api('POST', `/admin/conteudo/${tab}${x ? '/' + x.id : ''}`, d); fechar('Guardado e publicado.');
        });
        const a = $('[data-apagar]', j);
        if (a) a.onclick = async () => { if (confirm(`Apagar «${nomeDe(x)}»? Não é possível recuperar.`)) { await api('DELETE', `/admin/conteudo/${tab}/${x.id}`); fechar('Apagado.'); } };
      });
    },
  };
}

/* ---------- Juventude e bairros ---------- */
async function juventude() {
  const r = await api('GET', '/admin/juventude'), n = r.numeros, maus = r.bairros.filter(b => Object.values(b.temas).some(t => t.estado === 'mau'));
  return {
    titulo: 'Juventude e bairros', accao: html`<a class="botao curto" href="/portal-municipe-belas/gestao/conteudos/accoes">Criar acção</a>`,
    corpo: html`<div class="kpis"><span><b>${n.passes}</b><span>Passes Jovem</span></span><span><b>${n.horas}</b><span>Horas certificadas</span></span><a href="/portal-municipe-belas/gestao/conteudos/talentos"><b>${n.talentos}</b><span>Talentos na montra</span></a><a href="/portal-municipe-belas/gestao/conteudos/talentos"${n.por_aprovar > 0 && html` class="mau"`}><b>${n.por_aprovar}</b><span>Talentos por aprovar</span></a><span><b>${n.reservas}</b><span>Reservas marcadas</span></span></div>
    <section class="cartao"><h2>Bairros com queixas nas últimas 48 horas</h2>${maus.length ? html`<ul class="simples">${maus.map(b => html`<li><span><strong>${b.nome}</strong><small>${Object.entries(b.temas).filter(([, t]) => t.estado === 'mau').map(([k, t]) => `${{ agua: 'Sem água', luz: 'Sem luz', lixo: 'Lixo por recolher' }[k]} (${t.mau} de ${t.ok + t.mau})`).join(', ')}</small></span>${b.preco && html`<span class="suave">${kz(b.preco)} por 1 000 l</span>`}</li>`)}</ul>` : vazio('Sem queixas.')}</section>
    <section class="cartao"><h2>Presenças nas acções</h2>${r.accoes.length ? r.accoes.map(a => html`<details${a.inscritos.some(i => !i.presente) && a.data <= hoje() && html` open`}><summary><b>${a.titulo}</b> ${dia(a.data)}, ${a.inscritos.length} inscritos, ${a.horas} h</summary>${a.inscritos.length ? html`<ul class="simples">${a.inscritos.map(i => html`<li><span><strong>${i.nome}</strong><small>${i.telefone}</small></span><button type="button" class="botao curto${i.presente ? '' : ' sec'}" data-presenca="${a.id}" data-quem="${i.id}" data-veio="${i.presente}">${i.presente ? 'Esteve lá' : 'Confirmar presença'}</button></li>`)}</ul>` : vazio('Sem inscritos.')}</details>`) : vazio('Ainda não há acções.')}</section>
    <section class="cartao"><h2>Próximas reservas</h2>${r.reservas.length ? html`<ul class="simples">${r.reservas.map(x => html`<li><span><strong>${x.espaco}</strong><small>${dia(x.data)} às ${x.hora}. ${x.motivo}. ${x.nome}, ${x.telefone}</small></span><button type="button" class="ligacao perigo" data-cancelar="${x.id}">Cancelar</button></li>`)}</ul>` : vazio('Sem reservas.')}</section>`,
    ligar(el) {
      el.addEventListener('click', async e => {
        const p = e.target.closest('[data-presenca]'), c = e.target.closest('[data-cancelar]');
        if (p) { p.disabled = true; const veio = p.dataset.veio === '1' ? 0 : 1; await api('POST', `/admin/accoes/${p.dataset.presenca}/presenca`, { utilizador: +p.dataset.quem, presente: veio }); p.dataset.veio = veio; p.textContent = veio ? 'Esteve lá' : 'Confirmar presença'; p.classList.toggle('sec', !veio); p.disabled = false; }
        if (c && confirm('Cancelar a reserva? A pessoa é avisada.')) { await api('DELETE', '/reservas/' + c.dataset.cancelar); refrescar(); }
      });
    },
  };
}

/* ---------- Relatórios ---------- */
async function relatorios(_, q) {
  const de = q.get('de') || '', ate = q.get('ate') || '', r = await api('GET', `/admin/relatorio?de=${de}&ate=${ate}`), soma = (l, c) => l.reduce((a, x) => a + (x[c] || 0), 0), per = `de=${r.de}&ate=${r.ate}`;
  const tabela = (titulo, cab, ls) => html`<section class="cartao"><h2>${titulo}</h2>${ls.length ? html`<div class="tabela"><table class="num"><thead><tr>${cab.map(c => html`<th>${c}</th>`)}</tr></thead><tbody>${ls.map(l => html`<tr>${l.map((c, i) => i ? html`<td>${c ?? ''}</td>` : html`<th scope="row">${c}</th>`)}</tr>`)}</tbody></table></div>` : vazio('Sem registos neste período.')}</section>`;
  return {
    titulo: 'Relatórios', accao: html`<button class="botao curto nao-imprimir" data-imprimir>Imprimir</button>`,
    corpo: html`<form class="g-periodo nao-imprimir">${campo('de', 'De', 'data', true, { valor: r.de })}${campo('ate', 'Até', 'data', true, { valor: r.ate })}<button class="botao sec">Ver período</button></form>
      <p class="g-sub">Período de ${dia(r.de)} a ${dia(r.ate)}.</p>
      <div class="kpis"><div><b>${soma(r.servicos, 'recebidos')}</b><span>Pedidos recebidos</span></div><div><b>${soma(r.servicos, 'concluidos')}</b><span>Concluídos</span></div><div><b>${kz(r.pagamentos.valor)}</b><span>Taxas confirmadas</span></div><div><b>${r.atendimentos.atendidas || 0}</b><span>Pessoas atendidas</span></div><div><b>${r.contas}</b><span>Contas novas</span></div><div><b>${soma(r.visitas, 'total')}</b><span>Visitas de fiscalização</span></div></div>
      ${tabela('Pedidos por serviço', ['Serviço', 'Recebidos', 'Concluídos', 'Recusados', 'No balcão', 'Dias até concluir'], r.servicos.map(s => [s.nome, s.recebidos, s.concluidos, s.recusados, s.balcao, s.dias == null ? '' : String(s.dias).replace('.', ',')]))}
      ${tabela('Ocorrências por tipo', ['Tipo', 'Recebidas', 'Resolvidas'], r.ocorrencias.map(o => [o.nome, o.recebidas, o.resolvidas]))}${tabela('Fiscalização', ['Resultado', 'Visitas'], r.visitas.map(v => [ESTADOS[v.nome], v.total]))}
      <section class="cartao nao-imprimir"><h2>Exportar para o Excel</h2><div class="accoes">${[['pedidos', 'Pedidos'], ['ocorrencias', 'Ocorrências'], ['estabelecimentos', 'Estabelecimentos']].map(([n, t]) => html`<a class="botao sec curto" href="/portal-municipe-belas/api/admin/exportar/${n}?${per}" download>${t}</a>`)}</div></section>`,
    ligar(el) {
      $('[data-imprimir]', el).onclick = () => print();
      $('.g-periodo', el).onsubmit = e => { e.preventDefault(); const f = e.target.elements; ir(`/gestao/relatorios?de=${f.de.value}&ate=${f.ate.value}`); };
    },
  };
}

/* ---------- Contas, registo e definições ---------- */
async function utilizadores() {
  const us = await api('GET', '/admin/utilizadores'), PAPEL = { municipe: 'Munícipe', tecnico: 'Técnico', admin: 'Administrador' };
  return {
    titulo: 'Contas',
    corpo: html`<p class="g-sub">Para juntar um funcionário, peça-lhe que crie conta no portal e mude aqui o acesso dele.</p><div class="g-procura">${icone('lupa')}<input type="search" data-filtro aria-label="Procurar conta" placeholder="Nome ou telefone"></div>
      <div class="tabela"><table><thead><tr><th>Nome</th><th>Telefone</th><th>Acesso</th><th>Departamento</th><th></th></tr></thead><tbody>${us.map(u => html`<tr data-t="${(u.nome + ' ' + u.telefone).toLowerCase()}"><td><strong>${u.nome}</strong><small>${u.bairro}</small></td><td>${u.telefone}</td><td>${PAPEL[u.papel]}</td><td>${u.departamento || (u.papel === 'tecnico' ? 'Todos' : '')}</td><td>${u.id !== estado.eu.id && html`<button class="botao sec curto" data-u="${u.id}">Alterar</button>`}</td></tr>`)}</tbody></table></div>`,
    ligar(el) {
      $('[data-filtro]', el).oninput = e => $$('tr[data-t]', el).forEach(t => { t.hidden = !t.dataset.t.includes(e.target.value.trim().toLowerCase()); });
      el.addEventListener('click', e => {
        const b = e.target.closest('[data-u]'), u = b && us.find(x => x.id == b.dataset.u);
        if (!u) return;
        const j = janela(html`<button type="button" class="fechar" data-fechar aria-label="Fechar">${icone('fechar')}</button><h2>${u.nome}</h2><form class="formulario">${campo('papel', 'Acesso', 'opcoes', true, { valor: u.papel, opcoes: Object.entries(PAPEL) })}${campo('departamento', 'Departamento', 'opcoes', false, { valor: u.departamento, vazio: 'Todos', opcoes: estado.municipio.areas_atendimento, ajuda: 'Um técnico com departamento só vê os processos desse departamento.' })}<button class="botao">Guardar</button></form><h3>Esqueceu a palavra-passe?</h3><p>Confirme o BI da pessoa antes de criar uma nova.</p><button class="botao sec" data-senha>Criar palavra-passe nova</button><div data-res></div>`);
        aoEnviar($('form', j), async d => { await api('POST', '/admin/utilizadores/' + u.id, d); j.close(); dizer('Acesso alterado.'); refrescar(); });
        $('[data-senha]', j).onclick = async () => { const r = await api('POST', '/admin/utilizadores/' + u.id, { nova_senha: 1 }); $('[data-res]', j).innerHTML = html`<p>Mostrada só agora:</p><p class="codigo">${r.senha}</p>`; };
      });
    },
  };
}
async function registo() {
  const rs = await api('GET', '/admin/registo');
  return { titulo: 'Registo de actividade', corpo: html`<p class="g-sub">Tudo o que a equipa altera fica aqui, com o nome e a hora.</p>${rs.length ? html`<div class="tabela"><table><thead><tr><th>Quando</th><th>Quem</th><th>O que fez</th><th>Onde</th></tr></thead><tbody>${rs.map(r => html`<tr><td>${diaCurto(r.criado)} ${r.criado.slice(11, 16)}</td><td>${r.autor}</td><td>${r.accao}</td><td>${r.alvo}</td></tr>`)}</tbody></table></div>` : vazio('Ainda sem registos.')}` };
}
async function definicoes() {
  const m = (await api('GET', '/inicio')).municipio, { ha } = await api('GET', '/admin/exemplos'), c = m.contactos;
  return {
    titulo: 'Definições',
    corpo: html`<div class="g-duas"><section class="cartao"><h2>Contactos e textos</h2><form class="formulario" data-def>${campo('contactos.morada', 'Morada', 'texto', true, { valor: c.morada })}${campo('contactos.horario', 'Horário', 'texto', true, { valor: c.horario })}${campo('contactos.telefone', 'Telefone', 'tel', false, { valor: c.telefone })}${campo('contactos.whatsapp', 'WhatsApp', 'tel', false, { valor: c.whatsapp })}${campo('contactos.email', 'Email', 'email', false, { valor: c.email })}${campo('pagamentos.instrucoes', 'Como pagar', 'area', true, { valor: m.pagamentos.instrucoes, ajuda: 'Aparece junto de cada guia de pagamento.' })}${campo('lema', 'Lema do município', 'texto', false, { valor: m.lema })}<button class="botao">Guardar</button></form></section>
      ${ha && html`<section class="cartao"><h2>Processos de exemplo</h2><p>O portal traz pedidos, ocorrências e lojas inventados, com pessoas de apelido «Exemplo», para experimentar a gestão. Apague-os antes de abrir ao público.</p><button class="botao perigo" data-limpar>Apagar processos de exemplo</button></section>`}</div>`,
    ligar(el) {
      aoEnviar($('[data-def]', el), async d => { await api('POST', '/admin/definicoes', d); estado.municipio = (await api('GET', '/inicio')).municipio; dizer('Definições guardadas.'); });
      const b = $('[data-limpar]', el);
      if (b) b.onclick = async () => { if (confirm('Apagar todos os processos e pessoas de exemplo? Não é possível recuperar.')) { await api('DELETE', '/admin/exemplos'); dizer('Processos de exemplo apagados.'); ir('/gestao'); } };
    },
  };
}
