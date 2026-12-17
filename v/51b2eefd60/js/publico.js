// Páginas abertas a todos. Cada página devolve { titulo, corpo, ligar }.
import { html, $, $$, api, estado, publico, kz, dia, diaCurto, etiqueta, fonte, paragrafos, icone, campo, campoMapa, ligarMapaEscolha, aoEnviar, aviso, dizer, encolher, mapa, janela, ir } from './nucleo.js';
import { cartaoNoticia, cartaoSitio, numeros, linhaAgenda } from './inicio.js';

const M = () => estado.municipio;
export const marcaBelas = html`<svg class="marca-belas" role="img" aria-label="Administração Municipal de Belas" viewBox="0 0 324 100"><use href="/portal-municipe-belas/img/belas.svg?2#marca"/></svg>`;
export const marcaGoverno = html`<img class="marca-governo" src="/portal-municipe-belas/img/governo-luanda.webp" srcset="/portal-municipe-belas/img/governo-luanda.webp 900w, /portal-municipe-belas/img/governo-luanda-2x.webp 1800w" sizes="300px" width="900" height="130" alt="Governo de Angola. Governo Provincial de Luanda, luanda.gov.ao">`;
/** Título de página simples. */
export const abertura = (t, p, extra) => html`<div class="abertura"><div class="largura"><h1>${t}</h1>${p && html`<p>${p}</p>`}${extra}</div></div>`;
/** Título de página com fotografia ou vídeo em fundo. */
export const capa = (t, p, foto, op = {}) => html`<div class="capa-pagina">${op.video ? html`<video muted loop playsinline preload="none" poster="/portal-municipe-belas/video/${op.video}.jpg" data-video="${op.video}" aria-hidden="true"></video>` : html`<img src="${foto}" alt=""${op.vt && html` style="view-transition-name:foto"`}>`}<div class="largura"><h1>${t}</h1>${p && html`<p>${p}</p>`}${op.extra}</div></div>`;
export const semConta = (texto, seguir) => html`<div class="sem-conta"><p>${texto}</p><div class="accoes"><a class="botao" href="/portal-municipe-belas/registar?seguir=${seguir}">Criar conta</a><a class="botao sec" href="/portal-municipe-belas/entrar?seguir=${seguir}">Já tenho conta</a></div></div>`;

const ICONE_CATEGORIA = { Documentos: 'documento', Juventude: 'bola', 'Casa e bairro': 'casa', 'Negócios': 'loja', 'Terra e construção': 'martelo', 'Eventos e espaço público': 'calendario', Agricultura: 'folha' };
const linhaServico = s => html`<li><a href="/portal-municipe-belas/servico/${s.id}"><div><strong>${s.nome}</strong><span>${s.descricao}</span></div>${icone('seta')}</a></li>`;
const limpo = t => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const simulador = () => html`<form data-simular class="simulador">${campo('m2', 'Área do estabelecimento, em m²', 'numero', true, { min: 1, valor: 60 })}<output><span>Taxa do alvará</span><strong data-taxa></strong><small data-escalao></small></output></form>`;
function ligarSimulador(el) {
  const f = $('[data-simular]', el), calc = () => {
    const v = parseFloat(f.elements.m2.value), e = v > 0 && M().taxas_alvara.escaloes.find(x => x.ate === null || v < x.ate);
    $('[data-taxa]', f).textContent = e ? kz(e.valor) : 'Escreva a área';
    $('[data-escalao]', f).textContent = e ? 'Escalão: ' + e.rotulo : '';
  };
  f.addEventListener('input', calc); f.addEventListener('submit', e => e.preventDefault()); calc();
}

/* ---------- Serviços e negócios ---------- */
export async function servicos(_, q) {
  const { servicos: ss } = await publico(), cats = [...new Set(ss.map(s => s.categoria))];
  return {
    titulo: 'Serviços',
    corpo: html`${abertura('Serviços', 'Escolha o que precisa, preencha o pedido e acompanhe a resposta na sua conta.', html`<div class="procura">${icone('lupa')}<label class="saltar" for="procura">Procurar um serviço</label><input id="procura" type="search" placeholder="Procurar: loja, terreno, atestado…" value="${q.get('q') || ''}"></div>`)}
    <section class="seccao"><div class="largura grupos">${cats.map(c => html`<section data-grupo><h2>${icone(ICONE_CATEGORIA[c] || 'documento')}${c}</h2><ul class="servicos">${ss.filter(s => s.categoria === c).map(s => html`${linhaServico(s)}`)}</ul></section>`)}</div>
      <p class="largura" data-nada hidden>Nenhum serviço com esse nome. Pergunte ao assistente, no canto do ecrã.</p></section>`,
    ligar(el) {
      const i = $('#procura', el), filtrar = () => {
        const v = limpo(i.value.trim());
        let algum = false;
        $$('[data-grupo]', el).forEach(g => {
          const vis = $$('li', g).filter(li => { const s = ss.find(x => $('a', li).pathname.endsWith('/' + x.id)); return !(li.hidden = !limpo(s.nome + s.descricao + s.palavras).includes(v)); }).length;
          g.hidden = !vis; algum ||= !!vis;
        });
        $('[data-nada]', el).hidden = algum;
      };
      i.oninput = filtrar; filtrar();
    },
  };
}

export async function negocios() {
  const d = await publico(), ss = d.servicos.filter(s => s.categoria === 'Negócios'), t = M().taxas_alvara;
  return {
    titulo: 'Negócios',
    corpo: html`${capa('Ponha o seu negócio em dia', 'Já está a funcionar sem licença? Ainda vai a tempo. Comece aqui e a administração acompanha-o até ao fim.', '/portal-municipe-belas/img/mercado.webp', { extra: html`<div class="accoes"><a class="botao claro" href="/portal-municipe-belas/servico/regularizar-negocio">Regularizar o meu negócio</a><a class="botao vidro" href="/portal-municipe-belas/servico/alvara-comercial">Abrir um negócio novo</a></div>` })}
    <section class="seccao"><div class="largura duas"><div><h2>Como se faz</h2><ol class="etapas"><li><strong>Faça o pedido</strong><p>Diga o que vende, onde fica e que área tem. Pode enviar mesmo que lhe faltem papéis.</p></li><li><strong>Receba a lista do que falta</strong><p>A resposta chega à sua conta. Se for preciso uma vistoria, fica lá a data.</p></li><li><strong>Pague a taxa</strong><p>Com uma referência RUPE. Pode pedir à administração até três prestações.</p></li><li><strong>Receba a licença</strong><p>Traz um código QR que qualquer fiscal confirma na hora.</p></li></ol></div>
      <aside class="painel"><h2>Quanto vou pagar?</h2>${simulador()}<p>Livrarias, barbearias, salões de beleza e outras actividades de baixo risco estão isentas do alvará.</p><table><caption class="saltar">Taxas por área</caption><tbody>${t.escaloes.map(e => html`<tr><th scope="row">${e.rotulo}</th><td>${kz(e.valor)}</td></tr>`)}</tbody></table><p class="pequeno suave">${t.fonte}</p></aside></div></section>
    <section class="seccao tom"><div class="largura"><h2>Licenças para negócios</h2><ul class="servicos colunas">${ss.map(linhaServico)}</ul></div></section>
    <section class="seccao"><div class="largura"><h2>Negócios licenciados</h2>${d.empresas.length ? html`<p>Todos têm licença confirmada pela administração.</p><ul class="lista-empresas">${d.empresas.map(e => html`<li><strong>${e.nome}</strong><span>${e.actividade}</span><span>${e.morada}</span></li>`)}</ul>` : html`<p>Cada negócio aparece aqui assim que a administração conclui a sua licença.</p>`}</div></section>`,
    ligar: ligarSimulador,
  };
}

/* ---------- Agricultura ---------- */
export const formInteresse = () => html`<form class="formulario">${campo('nome', 'O seu nome ou empresa', 'texto', true, { valor: estado.eu?.nome, auto: 'name' })}${campo('contacto', 'Telefone ou email', 'texto', true, { valor: estado.eu?.telefone })}${campo('mensagem', 'O que procura?', 'area', true, { ajuda: 'Por exemplo: quantidade, datas ou tipo de parceria.' })}<div class="accoes"><button class="botao">Enviar mensagem</button></div></form>`;
export const enviarInteresse = (form, extra, frase) => aoEnviar(form, async (dados, fm) => { await api('POST', '/interesse', { ...dados, ...extra }); fm.reset(); aviso(fm, frase, true); });

/* ---------- Turismo e mapa ---------- */
export async function turismo() {
  const { locais } = await publico();
  return { titulo: 'Conhecer', corpo: html`${abertura('Conhecer Belas', 'Falésias, praias e a foz do Cuanza, a sul de Luanda.')}<section class="seccao"><div class="largura"><div class="tres">${locais.filter(l => l.foto).map(cartaoSitio)}</div><div class="linhas">${locais.filter(l => !l.foto).map(l => html`<a href="/portal-municipe-belas/local/${l.id}">${l.nome}${icone('seta')}</a>`)}</div></div></section>` };
}
export async function local([id]) {
  const { locais } = await publico(), i = locais.findIndex(l => l.id == id), l = locais[i];
  if (!l) return naoHa();
  const outros = [1, 2, 3].map(n => locais[(i + n) % locais.length]).filter(x => x.foto && x !== l);
  return {
    titulo: l.nome, imersivo: !!l.foto,
    corpo: html`<article>${l.foto ? capa(l.nome, l.descricao, l.foto, { vt: true }) : abertura(l.nome, l.descricao)}<section class="seccao"><div class="largura duas"><div class="prosa">${paragrafos(l.corpo || l.descricao)}${l.legenda && html`<p class="pequeno suave">Na fotografia: ${l.legenda}</p>`}${fonte(l.fonte)}</div><aside><dl class="ficha"><dt>Onde</dt><dd>${l.localidade}</dd><dt>Tipo</dt><dd>${l.tipo}</dd></dl></aside></div></section></article>
      <section class="seccao tom"><div class="largura"><h2>Também pode visitar</h2><div class="locais">${outros.map(x => html`<a href="/portal-municipe-belas/local/${x.id}"><img src="${x.foto}" alt="${x.legenda}" loading="lazy"><div><strong>${x.nome}</strong><span>${x.descricao}</span></div></a>`)}</div></div></section>`,
  };
}

/* ---------- Informação ---------- */
export async function noticias() {
  const { noticias: ns } = await publico();
  return { titulo: 'Notícias', corpo: html`${abertura('Notícias', 'O que acontece no município e o que muda para si.')}<section class="seccao"><div class="largura"><div class="noticias">${ns.map((n, i) => cartaoNoticia(n, i === 0))}</div></div></section>` };
}
export async function noticia([id]) {
  const { noticias: ns } = await publico(), n = ns.find(x => x.id == id);
  if (!n) return naoHa();
  return { titulo: n.titulo, corpo: html`<article class="artigo"><div class="largura"><p class="suave">${dia(n.data)}${n.categoria && ', ' + n.categoria}</p><h1>${n.titulo}</h1><p class="resumo">${n.resumo}</p></div>${n.foto && html`<figure class="largura"><img src="${n.foto}" alt="${n.legenda}" style="view-transition-name:foto">${n.legenda && html`<figcaption>${n.legenda}</figcaption>`}</figure>`}<div class="largura"><div class="prosa">${paragrafos(n.corpo)}${fonte(n.fonte)}</div></div></article>
    <section class="seccao tom"><div class="largura"><div class="cabeca"><h2>Mais notícias</h2><a href="/portal-municipe-belas/noticias">Ver todas</a></div><div class="noticias tres">${ns.filter(x => x !== n).slice(0, 3).map(x => cartaoNoticia(x))}</div></div></section>` };
}

export async function agenda() {
  const { eventos } = await publico(), meses = [...new Set(eventos.map(e => e.data.slice(0, 7)))];
  return { titulo: 'Agenda', corpo: html`${abertura('Agenda', 'Eventos do município e dias em que os serviços fecham.')}<section class="seccao"><div class="largura meses">${meses.map(m => html`<section><h2>${new Date(m + '-15').toLocaleDateString('pt-PT', { month: 'long', year: 'numeric' })}</h2><ul class="agenda">${eventos.filter(e => e.data.startsWith(m)).map(linhaAgenda)}</ul></section>`)}</div></section><section class="seccao tom"><div class="largura"><h2>Vai organizar um evento?</h2><p>Peça a licença com antecedência. Depois de aprovada, o evento pode entrar nesta agenda.</p><a class="botao" href="/portal-municipe-belas/servico/licenca-evento">Pedir licença para evento</a></div></section>` };
}

export async function obras() {
  const { obras: os } = await publico();
  return { titulo: 'Obras e projectos', corpo: html`${abertura('Obras e projectos', 'O que está a ser feito, quem paga, quem constrói e quando acaba.')}<section class="seccao"><div class="largura obras">${os.map(o => html`<article>${o.foto && html`<img src="${o.foto}" alt="" loading="lazy">`}<div><p>${etiqueta(o.estado)} <span class="suave">${[o.area, o.local].filter(Boolean).join(', ')}</span></p><h2>${o.titulo}</h2>${o.progresso != null && html`<div class="progresso"><progress max="100" value="${o.progresso}" aria-label="Execução da obra"></progress><span>${o.progresso ? `${o.progresso}% executado` : 'Ainda não começou'}</span></div>`}<p>${o.descricao}</p>${o.numeros && numeros(o.numeros)}<dl class="ficha">${[['Prazo', o.prazo], ['Quem paga', o.financiador], ['Quem constrói', o.empresa], ['Actualizado em', dia(o.actualizado)]].filter(x => x[1]).map(([a, b]) => html`<dt>${a}</dt><dd>${b}</dd>`)}</dl>${fonte(o.fonte)}</div></article>`)}</div></section>` };
}

export async function documentos() {
  const { documentos: ds } = await publico();
  return { titulo: 'Documentos', corpo: html`${abertura('Documentos e legislação', 'Editais, regulamentos e as leis em que se apoiam os nossos serviços.')}<section class="seccao"><div class="largura"><ul class="servicos">${ds.map(d => html`<li><a href="${d.fonte}" target="_blank" rel="noopener"><div><strong>${d.titulo}</strong><span>${d.descricao} ${[d.tipo, dia(d.data)].filter(Boolean).join(', ')}</span></div>${icone('descer')}</a></li>`)}</ul></div></section>` };
}

export async function oportunidades() {
  const { oportunidades: os } = await publico();
  return { titulo: 'Emprego e apoios', corpo: html`${abertura('Emprego, formação e apoios', 'Cursos, crédito e vagas para quem vive e trabalha no município.')}<section class="seccao"><div class="largura oportunidades">${os.map(o => html`<article><p class="suave">${o.tipo}</p><h2>${o.titulo}</h2><p>${o.descricao}</p><dl class="ficha">${[['Entidade', o.entidade], ['Onde', o.local], ['Até', dia(o.prazo)], ['Contacto', o.contacto]].filter(x => x[1]).map(([a, b]) => html`<dt>${a}</dt><dd>${b}</dd>`)}</dl>${fonte(o.fonte, 'Saber mais')}</article>`)}</div></section><section class="seccao tom"><div class="largura"><h2>Tem uma vaga ou um curso para anunciar?</h2><p>Escreva à administração e publicamos aqui, sem custos.</p><a class="botao" href="/portal-municipe-belas/marcacoes">Falar com a administração</a></div></section>` };
}

export async function municipio() {
  const { direcao } = await publico(), m = M(), c = m.contactos;
  return {
    titulo: 'Município',
    corpo: html`${capa(m.nome, 'Um dos 16 municípios da província de Luanda.', '/portal-municipe-belas/img/miradouro.webp')}
    <section class="seccao"><div class="largura"><dl class="factos">${m.factos.map(f => html`<div><dt>${f.texto}</dt><dd>${f.valor}</dd></div>`)}</dl></div></section>
    <section class="seccao tom"><div class="largura duas"><div><h2>Quem dirige</h2><ul class="direcao">${direcao.map(d => html`<li>${d.foto ? html`<img src="${d.foto}" alt="">` : html`<span class="inicial" aria-hidden="true">${(d.nome || d.cargo).split(' ').map(x => x[0]).filter(x => x === x.toUpperCase()).slice(0, 2).join('')}</span>`}<div><strong>${d.nome || 'A indicar'}</strong><span>${d.cargo}</span>${d.nota && html`<small>${d.nota}</small>`}${d.contacto && html`<small>${d.contacto}</small>`}</div></li>`)}</ul></div>
      <div><h2>Comunas</h2><ul class="comunas">${m.comunas.map(x => html`<li>${x}</li>`)}</ul><h2>Onde atendemos</h2><ul class="comunas">${m.areas_atendimento.map(x => html`<li>${x}</li>`)}</ul></div></div></section>
    <section class="seccao"><div class="largura"><h2>História</h2><ol class="historia">${m.historia.map(h => html`<li><b>${h.ano}</b><p>${h.texto}</p></li>`)}</ol></div></section>
    <section class="seccao tom" id="contactos"><div class="largura duas"><div><h2>Contactos</h2><dl class="ficha"><dt>Morada</dt><dd>${c.morada}</dd><dt>Horário</dt><dd>${c.horario}</dd>${[['Telefone', c.telefone], ['WhatsApp', c.whatsapp], ['Email', c.email]].filter(x => x[1]).map(([a, b]) => html`<dt>${a}</dt><dd>${b}</dd>`)}</dl><a class="botao" href="/portal-municipe-belas/marcacoes">Marcar atendimento</a></div></div></section>`,
  };
}

/* ---------- Participação ---------- */
export async function participar(_, q) {
  const d = await publico(), eu = estado.eu, inq = d.inqueritos[0];
  return {
    titulo: 'Participar',
    corpo: html`${abertura('A sua opinião conta', 'Proponha, apoie as ideias dos vizinhos e ajude a decidir o que se faz primeiro.')}
    ${inq && html`<section class="seccao"><div class="largura"><div class="painel"><h2>${inq.pergunta}</h2><div data-inquerito></div></div></div></section>`}
    <section class="seccao"><div class="largura duas"><div><h2>Propostas dos munícipes</h2>${d.propostas.length ? html`<ul class="propostas">${d.propostas.map(p => html`<li><div><p>${etiqueta(p.estado)} <span class="suave">${p.bairro}</span></p><h3>${p.titulo}</h3><p>${p.descricao}</p>${p.resposta && html`<p class="resposta"><b>Administração:</b> ${p.resposta}</p>`}</div><button class="apoio" data-apoiar="${p.id}" aria-label="Apoiar ${p.titulo}">${icone('mao')}<b>${p.apoios}</b><span>Apoiar</span></button></li>`)}</ul>` : html`<p>Ainda não há propostas publicadas. A sua pode ser a primeira.</p>`}</div>
      <aside class="painel"><h2>Fazer uma proposta</h2>${eu ? html`<form class="formulario" data-propor>${campo('titulo', 'O que propõe?', 'texto', true)}${campo('descricao', 'Explique porquê e para quem', 'area', true)}${campo('bairro', 'Bairro', 'texto', true, { valor: eu.bairro })}<button class="botao">Enviar proposta</button></form>` : semConta('Para propor e apoiar, precisa de uma conta.', '/participar')}</aside></div></section>`,
    ligar(el) {
      const z = $('[data-inquerito]', el);
      const resultado = i => { z.innerHTML = html`<ul class="resultado">${[...i.opcoes].sort((a, b) => b.votos - a.votos).map(o => html`<li><span>${o.texto}</span><i style="--v:${i.total ? o.votos / i.total : 0}"></i><b>${o.votos}</b></li>`)}</ul><p>${i.total === 1 ? '1 resposta' : i.total + ' respostas'}. Pode mudar a sua a qualquer momento.</p>`; };
      if (z) {
        z.innerHTML = html`<form><div class="opcoes">${inq.opcoes.map(o => html`<label><input type="radio" name="opcao" value="${o.texto}" required${o.texto === q.get('opcao') && html` checked`}><span>${o.texto}</span></label>`)}</div><div class="accoes"><button class="botao">Responder</button><button type="button" class="ligacao" data-ver>Ver resultados</button></div></form>`;
        $('[data-ver]', z).onclick = () => resultado(inq);
        aoEnviar($('form', z), async x => { if (!eu) return ir('/entrar?seguir=' + encodeURIComponent('/participar?opcao=' + encodeURIComponent(x.opcao))); resultado(await api('POST', '/inqueritos/' + inq.id, x)); publico(true); });
      }
      aoEnviar($('[data-propor]', el), async (x, f) => { await api('POST', '/propostas', x); f.reset(); aviso(f, 'Proposta recebida. Aparece aqui depois de ser lida pela administração.', true); });
      el.addEventListener('click', async e => {
        const b = e.target.closest('[data-apoiar]');
        if (!b) return;
        if (!eu) return ir('/entrar?seguir=/participar');
        const r = await api('POST', `/propostas/${b.dataset.apoiar}/apoiar`);
        $('b', b).textContent = r.apoios; b.classList.toggle('activo', r.apoia); publico(true);
      });
    },
  };
}

/* ---------- Ocorrências e verificação ---------- */
const PROBLEMAS = ['Água', 'Iluminação e energia', 'Estradas e pontes', 'Lixo e limpeza', 'Chuva, valas e ravinas', 'Saúde pública', 'Segurança', 'Construção ilegal', 'Ruído', 'Praia e ambiente', 'Outro'];
export async function ocorrencias(_, q) {
  return {
    titulo: 'Comunicar um problema',
    corpo: html`${abertura('Comunicar um problema', 'Diga o que se passa e onde. Não precisa de conta.')}<section class="seccao"><div class="largura duas"><form class="formulario" data-nova>
      <fieldset class="campo"><legend>Que tipo de problema é?</legend><div class="opcoes">${PROBLEMAS.map(p => html`<label><input type="radio" name="categoria" value="${p}" required><span>${p}</span></label>`)}</div></fieldset>${campo('descricao', 'O que se passa?', 'area', true)}${campo('local', 'Onde?', 'texto', true, { ajuda: 'Bairro, rua ou um ponto conhecido por perto.' })}<div class="campo"><label for="foto">Fotografia <span class="suave">(opcional)</span></label><input id="foto" type="file" accept="image/jpeg,image/png,image/webp"></div>${campoMapa()}<button class="botao">Enviar</button></form>
      <div><form class="painel formulario" data-ver><h2>Já comunicou?</h2>${campo('ref', 'Referência', 'texto', true, { ajuda: 'Começa por OC-', valor: q.get('ref') })}<button class="botao sec">Ver resposta</button><div data-res aria-live="polite"></div></form><p class="urgente">${icone('alerta')}<span>Se há perigo para alguém, não use este formulário. Ligue ${M().emergencia.map((e, i) => html`${i > 0 && ' ou '}<a href="tel:${e.numero}">${e.numero} (${e.nome.toLowerCase()})</a>`)}.</span></p></div></div></section>`,
    ligar(el) {
      const f = $('[data-nova]', el);
      ligarMapaEscolha(f);
      aoEnviar(f, async d => {
        const foto = $('#foto', f).files[0], r = await api('POST', '/ocorrencias', d);
        let falha = '';
        if (foto) try { await api('POST', `/ocorrencias/${r.ref}/foto`, await encolher(foto)); } catch (e) { falha = ' A fotografia não seguiu: ' + e.message; }
        f.outerHTML = html`<div class="painel"><h2>Recebemos a sua comunicação</h2><p>Guarde esta referência para ver a resposta.${falha}</p><p class="codigo">${r.ref}</p><a href="/portal-municipe-belas/ocorrencias">Comunicar outro problema</a></div>`;
        scrollTo(0, 0);
      });
      aoEnviar($('[data-ver]', el), async (d, g) => {
        $('[data-res]', g).innerHTML = '';
        const o = await api('GET', '/ocorrencias/' + encodeURIComponent(d.ref.trim().toUpperCase()));
        $('[data-res]', g).innerHTML = html`<p>${etiqueta(o.estado)}</p><p><b>${o.categoria}</b>, ${o.local}</p><p>${o.resposta || 'Ainda sem resposta.'}</p>`;
      });
      if (q.get('ref')) $('[data-ver]', el).requestSubmit();
    },
  };
}

export async function verificar(_, q) {
  return {
    titulo: 'Verificar documento',
    corpo: html`${abertura('Verificar um documento', 'Escreva o código que está no documento, ou aponte a câmara ao código QR.')}<section class="seccao"><div class="largura"><form class="formulario">${campo('codigo', 'Código', 'texto', true, { valor: q.get('codigo'), ajuda: '12 letras e números, por exemplo ABCD-2345-EFGH' })}<button class="botao">Verificar</button><div data-res aria-live="polite"></div></form></div></section>`,
    ligar(el) {
      aoEnviar($('form', el), async (d, f) => {
        const v = await api('GET', '/verificar?codigo=' + encodeURIComponent(d.codigo));
        $('[data-res]', f).innerHTML = v.valido ? html`<div class="veredicto bom">${icone('selo')}<div><strong>Documento verdadeiro</strong><dl class="ficha"><dt>Serviço</dt><dd>${v.servico}</dd><dt>Titular</dt><dd>${v.titular}</dd><dt>Concluído em</dt><dd>${dia(v.data)}</dd><dt>Processo</dt><dd>${v.ref}</dd></dl></div></div>` : html`<div class="veredicto mau">${icone('alerta')}<div><strong>Não existe documento com este código</strong><p>Confirme se o escreveu bem. Se continuar a não dar, o documento pode ser falso: avise a administração.</p></div></div>`;
      });
      if (q.get('codigo')) $('form', el).requestSubmit();
    },
  };
}

/* ---------- Outras ---------- */
export async function privacidade() {
  return { titulo: 'Privacidade', corpo: html`${abertura('Os seus dados')}<section class="seccao"><div class="largura"><div class="prosa">
    <h2>O que guardamos</h2><p>O nome, o telefone, o bairro e o que escreve nos pedidos, incluindo os ficheiros que junta. O email e o número do BI são opcionais.</p><h2>Para quê</h2><p>Só para tratar dos seus pedidos e falar consigo sobre eles.</p><h2>Quem vê</h2><p>Os técnicos da administração, e cada um só vê os processos do seu departamento. O público nunca vê os seus pedidos. Quem verificar um código vê apenas o primeiro nome e a inicial do apelido.</p><h2>Assistente virtual</h2><p>Quando o assistente não sabe responder, guardamos a pergunta sem a ligar à sua conta. Evite escrever dados pessoais. Se usar o microfone, o reconhecimento de voz é feito pelo seu navegador.</p><h2>Os seus direitos</h2><p>Pode pedir para ver, corrigir ou apagar os seus dados no balcão de atendimento, nos termos da Lei da Protecção de Dados Pessoais (Lei n.º 22/11).</p></div></div></section>` };
}

export async function creditos() {
  const cs = await (await fetch('/portal-municipe-belas/creditos.json')).json();
  return { titulo: 'Créditos', corpo: html`${abertura('Créditos das imagens', 'As fotografias assinadas como ilustrativas não foram tiradas no município.')}<section class="seccao"><div class="largura"><ul class="creditos">${cs.map(c => html`<li>${!['mapa', 'video'].includes(c.ficheiro) ? html`<img src="/portal-municipe-belas/img/${c.ficheiro}.webp" alt="" loading="lazy">` : html`<span></span>`}<div><strong>${c.descricao}</strong><span>${c.autor}, ${c.licenca}</span><a href="${c.url}" target="_blank" rel="noopener">Ver o original</a></div></li>`)}</ul></div></section>` };
}

export async function ingles() {
  const m = M(), d = await publico();
  return {
    titulo: 'Discover Belas',
    corpo: html`<div lang="en">${capa(`Discover ${m.nome}, Angola`, 'Moon-like cliffs, open Atlantic beaches and the mouth of the Cuanza River, just south of Luanda.', '/portal-municipe-belas/img/miradouro-2.webp')}
    <section class="seccao"><div class="largura duas"><div class="prosa"><h2>Where it is</h2><p>${m.nome} is a municipality of 381,861 people (2024 census) in Luanda Province. National road 100 crosses it on the way from the capital to Barra do Cuanza.</p><h2>What to see</h2><p>The Miradouro da Lua, the country's most visited site, closed in April 2026 for about six months of stabilisation work. Check before you travel. The National Slavery Museum and the Palmeirinhas coast are close by.</p><p><a class="botao" href="/portal-municipe-belas/turismo">See the places</a></p></div><div class="prosa"><h2>Invest</h2><p>Half of the population is under 20. Road, drainage, water and power works covering 32.5 km were announced in August 2026.</p><p><a class="botao" href="/portal-municipe-belas/marcacoes">Contact the administration</a></p></div></div></section></div>`,
  };
}

export const naoHa = () => ({ titulo: 'Página não encontrada', corpo: html`${abertura('Esta página não existe', 'O endereço pode estar errado ou a página foi retirada.', html`<a class="botao" href="/portal-municipe-belas/">Ir para o início</a>`)}` });
