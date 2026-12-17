// Juventude: passe, talentos, espaços e voluntariado.
import { html, $, $$, api, estado, publico, dia, diaCurto, icone, campo, aoEnviar, aviso, dizer, encolher, janela, etiqueta, hoje, ir } from './nucleo.js';
import { abertura, capa, marcaBelas, semConta } from './publico.js';

const M = () => estado.municipio, num = n => String(n).replace(/\B(?=(\d{3})+$)/g, ' ');
export const AREAS = ['Casa e reparações', 'Beleza e moda', 'Tecnologia e design', 'Som, imagem e eventos', 'Explicações e cursos', 'Comida e doces', 'Motos e entregas', 'Arte e música', 'Outro'];
const pedeConta = u => estado.eu ? false : (ir('/entrar?seguir=' + encodeURIComponent(u)), true);

/* ---------- Peças ---------- */
export const cartaoTalento = t => html`<article class="talento"><div class="talento-foto">${t.foto ? html`<img src="${t.foto}" alt="" loading="lazy">` : html`<b aria-hidden="true">${t.nome[0]}</b>`}${!!t.exemplo && html`<small>Perfil de exemplo</small>`}</div>
  <div><h3>${t.oficio}</h3><p class="suave">${t.nome}, ${t.bairro}</p><p>${t.descricao}</p>${t.preco && html`<p class="preco">${t.preco}</p>`}<div class="accoes"><button type="button" class="botao curto" data-contratar="${t.id}">Contratar</button>${t.ligacao && html`<a href="${t.ligacao}" target="_blank" rel="noopener">Ver trabalhos</a>`}</div></div></article>`;
export function ligarTalentos(el, ts) {
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-contratar]'); if (!b) return;
    const t = ts.find(x => x.id == b.dataset.contratar), j = janela(html`<button type="button" class="fechar" data-fechar aria-label="Fechar">${icone('fechar')}</button><h2>Contratar ${t.nome}</h2><p>${t.oficio}. A sua mensagem chega-lhe na hora, com o seu contacto.</p>
      <form class="formulario">${campo('nome', 'O seu nome', 'texto', true, { valor: estado.eu?.nome, auto: 'name' })}${campo('contacto', 'Telefone', 'tel', true, { valor: estado.eu?.telefone, auto: 'tel' })}${campo('mensagem', 'O que precisa, onde e quando?', 'area', true)}<button class="botao">Enviar</button></form>`);
    const f = $('form', j); aoEnviar(f, async d => { await api('POST', `/talentos/${t.id}/contacto`, d); j.close(); dizer('Mensagem enviada a ' + t.nome + '.'); });
  });
}
export const linhaAccao = a => html`<li class="accao"><time datetime="${a.data}"><b>${+a.data.slice(8)}</b>${new Date(a.data + 'T12:00').toLocaleDateString('pt-PT', { month: 'short' }).replace('.', '')}</time>
  <div><h3>${a.titulo}</h3><p class="suave">${a.local}, às ${a.hora}. Vale ${a.horas} horas.</p><p>${a.descricao}</p>${a.nota && html`<p class="pequeno suave">${a.nota}</p>`}</div>
  <div class="accao-fim"><button type="button" class="botao curto" data-inscrever="${a.id}">Quero ir</button><small>${a.vagas ? `${Math.max(0, a.vagas - a.inscritos)} lugares livres` : `${a.inscritos} inscritos`}</small></div></li>`;
export function ligarAccoes(el, as, seguir) {
  if (estado.eu) api('GET', '/passe').then(p => p.accoes.forEach(x => { const b = $(`[data-inscrever="${x.id}"]`, el); if (b) marcar(b, true); })).catch(() => {});
  const marcar = (b, sim) => { b.textContent = sim ? 'Estou inscrito' : 'Quero ir'; b.classList.toggle('sec', sim); b.setAttribute('aria-pressed', sim); };
  el.addEventListener('click', async e => {
    const b = e.target.closest('[data-inscrever]'); if (!b || pedeConta(seguir)) return;
    b.disabled = true;
    try { const r = await api('POST', `/accoes/${b.dataset.inscrever}/inscrever`), a = as.find(x => x.id == b.dataset.inscrever); marcar(b, r.inscrito); if (a.vagas) b.nextElementSibling.textContent = `${a.vagas - r.inscritos} lugares livres`; publico(true); dizer(r.inscrito ? 'Inscrição feita. Vemo-nos lá.' : 'Inscrição retirada.'); } catch (x) { dizer(x.message); }
    b.disabled = false;
  });
}
const cartaoPasse = (nome, p, horas, qr) => html`<div class="passe"><div class="passe-topo">${marcaBelas}<b>Passe Jovem</b></div><div class="passe-meio"><div><strong>${nome}</strong><span>${p ? `${p.idade} anos` : 'Dos 15 aos 35 anos'}</span></div>${qr ? html`<span class="passe-qr" data-qr></span>` : html`<span class="passe-qr vazio">${icone('selo')}</span>`}</div><div class="passe-fim"><span><b>${horas}</b> horas certificadas</span><span>${p?.codigo || ''}</span></div></div>`;

/* ---------- Área jovem ---------- */
export async function jovem() {
  const d = await publico(), c = M().censo;
  const linhas = ls => html`<div class="linhas">${ls.map(([u, t]) => html`<a href="${u}">${t}${icone('seta')}</a>`)}</div>`;
  return {
    titulo: 'Juventude',
    corpo: html`${capa('Juventude', 'Um passe, espaços, trabalho e apoio para estudar. Para quem tem entre 15 e 35 anos.', '/portal-municipe-belas/img/jovem-mortal.webp', { extra: html`<div class="accoes"><a class="botao claro" href="/portal-municipe-belas/passe">Pedir o Passe Jovem</a></div>` })}
    <section class="seccao"><div class="largura lado-a-lado"><div><h2>Passe Jovem</h2><p>É grátis e anda no telemóvel. Guarda as horas de voluntariado confirmadas pela administração. Uma escola ou empresa lê o código e vê que é verdade.</p><a class="botao" href="/portal-municipe-belas/passe">Pedir o meu passe</a></div>${cartaoPasse(estado.eu?.nome || 'O seu nome', null, 0)}</div></section>
    <section class="seccao"><div class="largura"><div class="cabeca"><h2>Talentos de Belas</h2><a href="/portal-municipe-belas/talentos">Ver todos</a></div><div class="tres">${d.talentos.slice(0, 3).map(cartaoTalento)}</div></div></section>
    <section class="seccao"><div class="largura"><div class="cabeca"><h2>Voluntariado</h2><a href="/portal-municipe-belas/voluntariado">Ver todas as acções</a></div><ul>${d.accoes.slice(0, 2).map(linhaAccao)}</ul></div></section>
    <section class="seccao tom"><div class="largura lado-a-lado"><div><span class="numero">${num(c.fora_escola)}</span><h2>jovens dos 15 aos 18 anos estão fora da escola</h2><p>Se é um deles, diga em que classe ficou. A administração procura uma vaga perto de si.</p><a class="botao" href="/portal-municipe-belas/servico/voltar-escola">Quero voltar à escola</a><p class="pequeno" style="margin:1.2rem 0 0"><a href="${c.fonte}" target="_blank" rel="noopener">INE, Censo 2024</a></p></div><img src="/portal-municipe-belas/img/sala-aula.webp" alt="Alunos numa sala de aula em Angola" loading="lazy"></div></section>
    <section class="seccao"><div class="largura duas"><div><h2>Para o seu grupo</h2>${linhas([['/espacos', 'Reservar um campo ou uma sala'], ['/servico/grupo-juvenil', 'Registar um grupo juvenil'], ['/servico/licenca-evento', 'Pedir licença para um evento'], ['/servico/filmagem', 'Filmar na rua']])}</div><div><h2>Cursos e apoios</h2>${linhas(d.oportunidades.slice(0, 4).map(o => ['/oportunidades', o.entidade + ': ' + o.titulo.toLowerCase()]))}</div></div></section>`,
    ligar(el) { ligarTalentos(el, d.talentos); ligarAccoes(el, d.accoes, '/jovem'); },
  };
}

/* ---------- Passe ---------- */
export async function passe() {
  const r = await api('GET', '/passe'), eu = estado.eu, p = r.passe;
  let codigo = null;
  if (p) codigo = (await import('./qr.js')).qr(`${location.origin}/verificar?codigo=${p.codigo}`);
  return {
    titulo: 'Passe Jovem',
    corpo: html`${abertura('O meu Passe Jovem', p ? 'Mostre o código a quem quiser confirmar.' : 'Escreva a data de nascimento e o passe fica pronto na hora.')}
    <section class="seccao"><div class="largura lado-a-lado"><div>${cartaoPasse(eu.nome, p, r.horas, codigo)}</div><div>${p ? html`<h2>${r.horas ? `${r.horas} horas já são suas` : 'Comece a juntar horas'}</h2><p>${r.horas ? 'Foram confirmadas pela administração e contam para o seu currículo.' : 'Inscreva-se numa acção, apareça, e a equipa confirma a presença. As horas entram aqui.'}</p><div class="accoes"><a class="botao" href="/portal-municipe-belas/voluntariado">Ver as acções</a>${p && html`<button type="button" class="botao sec" data-imprimir>Imprimir</button>`}</div>`
      : html`<form class="formulario">${campo('nascimento', 'Data de nascimento', 'data', true, { max: hoje(), ajuda: 'O passe é para quem tem entre 15 e 35 anos.' })}<label class="aceito" data-menor hidden><input type="checkbox" name="autorizacao" value="1"><span>Tenho menos de 18 anos e o meu encarregado de educação autoriza.</span></label><button class="botao">Pedir o passe</button></form>`}</div></div></section>
    <section class="seccao tom"><div class="largura duas"><div><h2>As minhas acções</h2>${r.accoes.length ? html`<ul class="simples">${r.accoes.map(a => html`<li><span><strong>${a.titulo}</strong><small>${dia(a.data)}, às ${a.hora}, ${a.local}</small></span>${a.presente ? html`<span class="etiqueta e-concluido">${a.horas} h certificadas</span>` : html`<span class="etiqueta e-marcada">Inscrito</span>`}</li>`)}</ul>` : html`<p>Ainda não se inscreveu em nenhuma.</p><a href="/portal-municipe-belas/voluntariado">Escolher uma acção</a>`}</div>
      <div><h2>As minhas reservas</h2>${r.reservas.length ? html`<ul class="simples">${r.reservas.map(x => html`<li><span><strong>${x.nome}</strong><small>${dia(x.data)}, às ${x.hora}</small></span><button type="button" class="ligacao perigo" data-cancelar="${x.id}">Cancelar</button></li>`)}</ul>` : html`<p>Não tem reservas marcadas.</p><a href="/portal-municipe-belas/espacos">Reservar um espaço</a>`}
      <h2>O meu talento</h2>${r.talentos.length ? html`<ul class="simples">${r.talentos.map(t => html`<li><span><strong>${t.oficio}</strong></span>${etiqueta(t.estado)}<button type="button" class="ligacao perigo" data-retirar="${t.id}">Retirar</button></li>`)}</ul>` : html`<p>Sabe fazer alguma coisa bem feita? Mostre-a.</p><a href="/portal-municipe-belas/talentos/novo">Entrar na montra</a>`}</div></div></section>`,
    ligar(el) {
      if (codigo) $('[data-qr]', el).innerHTML = codigo;
      const f = $('form', el);
      if (f) {
        f.elements.nascimento.onchange = e => { const n = new Date(e.target.value), a = (Date.now() - n) / 31557600000; $('[data-menor]', f).hidden = !(a >= 15 && a < 18); };
        aoEnviar(f, async d => { await api('POST', '/passe', d); dizer('O seu passe está pronto.'); ir('/passe'); });
      }
      $('[data-imprimir]', el)?.addEventListener('click', () => print());
      el.addEventListener('click', async e => {
        const c = e.target.closest('[data-cancelar]'), t = e.target.closest('[data-retirar]');
        if (c && confirm('Cancelar esta reserva?')) { await api('DELETE', '/reservas/' + c.dataset.cancelar); ir('/passe'); }
        if (t && confirm('Retirar da montra?')) { await api('DELETE', '/talentos/' + t.dataset.retirar); publico(true); ir('/passe'); }
      });
    },
  };
}

/* ---------- Talentos ---------- */
export async function talentos(_, q) {
  const { talentos: ts } = await publico(); let area = q.get('area') || '';
  const areas = AREAS.filter(a => ts.some(t => t.area === a));
  return {
    titulo: 'Talentos de Belas',
    corpo: html`${abertura('Talentos de Belas', 'Jovens do município que sabem fazer. Escreva-lhes daqui, sem intermediários.', html`<div class="accoes"><a class="botao" href="/portal-municipe-belas/talentos/novo">Pôr o meu talento na montra</a></div>`)}
    <section class="seccao"><div class="largura"><div class="filtros" role="group" aria-label="Filtrar por área">${['', ...areas].map(a => html`<button type="button" data-area="${a}" aria-pressed="${a === area}">${a || 'Todos'}</button>`)}</div><div class="tres" data-lista></div></div></section>`,
    ligar(el) {
      const mostrar = () => { const vis = ts.filter(t => !area || t.area === area); $('[data-lista]', el).innerHTML = html`${vis.map(cartaoTalento)}${!vis.length && html`<p>Ainda ninguém desta área. <a href="/portal-municipe-belas/talentos/novo">Seja o primeiro</a>.</p>`}`; };
      el.addEventListener('click', e => { const b = e.target.closest('[data-area]'); if (b) { area = b.dataset.area; $$('[data-area]', el).forEach(x => x.setAttribute('aria-pressed', x === b)); mostrar(); } });
      ligarTalentos(el, ts); mostrar();
    },
  };
}
export async function novoTalento() {
  const eu = estado.eu;
  return {
    titulo: 'Entrar na montra',
    corpo: html`${abertura('Entrar na montra', 'A administração confirma e publica. O seu telefone não aparece: os pedidos chegam-lhe pelo portal.')}<section class="seccao"><div class="largura">${eu ? html`<form class="formulario">${campo('oficio', 'O que faz?', 'texto', true, { ajuda: 'Por exemplo: Tranças ao domicílio' })}${campo('area', 'Área', 'opcoes', true, { opcoes: AREAS })}${campo('descricao', 'Conte como trabalha', 'area', true, { ajuda: 'Há quanto tempo, o que já fez, quando está livre.' })}${campo('preco', 'Preço', 'texto', false, { ajuda: 'Por exemplo: a partir de 5 000 Kz' })}${campo('nome', 'Nome a mostrar', 'texto', true, { valor: eu.nome.split(' ')[0] })}${campo('bairro', 'Bairro', 'texto', true, { valor: eu.bairro })}${campo('ligacao', 'Página com os seus trabalhos', 'texto', false, { ajuda: 'Instagram, YouTube, Behance ou outra. Começa por https://' })}<div class="campo"><label for="t-foto">Fotografia <span class="suave">(opcional)</span></label><small>Sua ou de um trabalho seu.</small><input id="t-foto" type="file" accept="image/jpeg,image/png,image/webp"></div><button class="botao">Enviar para aprovação</button></form>` : semConta('Para entrar na montra, precisa de uma conta. É grátis.', '/talentos/novo')}</div></section>`,
    ligar(el) { const f = $('form', el); aoEnviar(f, async d => { const { id } = await api('POST', '/talentos', d), foto = $('#t-foto', f).files[0]; if (foto) await api('POST', `/talentos/${id}/foto`, await encolher(foto)).catch(e => dizer(e.message)); dizer('Recebido. Avisamos quando estiver na montra.'); ir('/passe'); }); },
  };
}

/* ---------- Espaços ---------- */
const cartaoEspaco = e => html`<article class="espaco"><img src="${e.foto}" alt="" loading="lazy"><div><p class="suave">${e.tipo}, ${e.local}</p><h3>${e.nome}</h3><p>${e.descricao}</p><p class="pequeno suave">Das ${e.abre} às ${e.fecha}, até ${e.lotacao} pessoas. ${e.nota}</p><button type="button" class="botao curto" data-reservar="${e.id}">Reservar</button></div></article>`;
function ligarEspacos(el, es) {
  el.addEventListener('click', ev => {
    const b = ev.target.closest('[data-reservar]'); if (!b || pedeConta('/espacos')) return;
    const e = es.find(x => x.id == b.dataset.reservar), d = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
    const j = janela(html`<button type="button" class="fechar" data-fechar aria-label="Fechar">${icone('fechar')}</button><h2>${e.nome}</h2><form class="formulario">${campo('data', 'Dia', 'data', true, { min: d(1), max: d(30) })}<fieldset class="campo" data-horas hidden><legend>Hora</legend><div class="opcoes"></div></fieldset>${campo('motivo', 'Para quê?', 'texto', true, { ajuda: 'Treino de futebol, ensaio, estudo em grupo…' })}<button class="botao">Reservar uma hora</button></form>`), f = $('form', j);
    f.elements.data.onchange = async () => {
      const z = $('[data-horas]', f);
      try { const hs = await api('GET', `/espacos/${e.id}/horas?data=${f.elements.data.value}`); z.hidden = false; $('.opcoes', z).innerHTML = html`${hs.map(h => html`<label><input type="radio" name="hora" value="${h.hora}" required${!h.livre && html` disabled`}><span>${h.hora}</span></label>`)}`; } catch (x) { z.hidden = true; aviso(f, x.message); }
    };
    aoEnviar(f, async x => { if (!x.hora) throw new Error('Escolha o dia e a hora.'); await api('POST', `/espacos/${e.id}/reservas`, x); j.close(); dizer(`Reservado: ${diaCurto(x.data)} às ${x.hora}.`); ir('/passe'); });
  });
}
export async function espacos() {
  const { espacos: es } = await publico();
  return { titulo: 'Reservar espaços', corpo: html`${abertura('Reserve um espaço', 'Campos, salas e bibliotecas do município. Uma hora de cada vez, para chegar a todos.')}<section class="seccao"><div class="largura"><div class="tres">${es.map(cartaoEspaco)}</div></div></section><section class="seccao tom"><div class="largura chama-produtor"><div><h2>Vem aí uma quadra na Barra do Cuanza</h2><p>A obra foi entregue ao empreiteiro em Novembro. Quando abrir, reserva-se aqui.</p></div><a class="botao sec" href="/portal-municipe-belas/obras">Ver as obras</a></div></section>`, ligar(el) { ligarEspacos(el, es); } };
}

/* ---------- Voluntariado ---------- */
export async function voluntariado() {
  const { accoes: as } = await publico();
  return { titulo: 'Voluntariado', corpo: html`${capa('Voluntariado', 'Inscreva-se, apareça e ganhe horas certificadas no Passe Jovem.', '/portal-municipe-belas/img/sala-aula.webp')}<section class="seccao"><div class="largura">${as.length ? html`<ul>${as.map(linhaAccao)}</ul>` : html`<p>Ainda não há acções marcadas. Volte em breve.</p>`}</div></section><section class="seccao tom"><div class="largura chama-produtor"><div><h2>Quer organizar uma acção?</h2><p>Grupos, igrejas, escolas e empresas podem propor. A administração ajuda com material e autorização.</p></div><a class="botao" href="/portal-municipe-belas/servico/grupo-juvenil">Propor uma acção</a></div></section>`, ligar(el) { ligarAccoes(el, as, '/voluntariado'); } };
}

