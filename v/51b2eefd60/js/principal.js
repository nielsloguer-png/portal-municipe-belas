// Arranque, rotas, cabeçalho e rodapé.
import { html, $, $$, api, estado, publico, icone, daEquipa, hoje, calmo, ir, diaSemana } from './nucleo.js';
import { inicio } from './inicio.js';
import * as pub from './publico.js';
import * as cta from './conta.js';
import * as jov from './jovem.js';
import { bairro } from './bairro.js';
import { assistente } from './assistente.js';
import { procurar } from './procura.js';

const gestao = async (p, q) => (await import('./gestao.js')).gestao(p, q);
// caminho, página, precisa de conta
const ROTAS = [
  [/^\/$/, inicio], [/^\/servicos$/, pub.servicos], [/^\/servico\/([\w-]+)$/, cta.servico], [/^\/negocios$/, pub.negocios],
  [/^\/noticias$/, pub.noticias], [/^\/noticia\/(\d+)$/, pub.noticia], [/^\/agenda$/, pub.agenda], [/^\/obras$/, pub.obras], [/^\/documentos$/, pub.documentos],
  [/^\/oportunidades$/, pub.oportunidades], [/^\/participar$/, pub.participar], [/^\/turismo$/, pub.turismo],
  [/^\/local\/(\d+)$/, pub.local],
  [/^\/jovem$/, jov.jovem], [/^\/passe$/, jov.passe, true], [/^\/talentos$/, jov.talentos], [/^\/talentos\/novo$/, jov.novoTalento], [/^\/espacos$/, jov.espacos], [/^\/voluntariado$/, jov.voluntariado], [/^\/bairro$/, bairro],
  [/^\/municipio$/, pub.municipio], [/^\/ocorrencias$/, pub.ocorrencias], [/^\/verificar$/, pub.verificar], [/^\/privacidade$/, pub.privacidade], [/^\/creditos$/, pub.creditos], [/^\/en$/, pub.ingles],
  [/^\/entrar$/, cta.entrar], [/^\/registar$/, cta.registar], [/^\/marcacoes$/, cta.marcacoes], [/^\/conta$/, cta.conta, true], [/^\/pedido\/([\w-]+)$/, cta.pedido, true], [/^\/documento\/([\w-]+)$/, cta.documento, true],
  [/^\/gestao(?:\/([\w-]+))?(?:\/([\w-]+))?$/, gestao, true],
];
const MENU = [
  ['Serviços', [['/servicos', 'Documentos e licenças'], ['/negocios', 'Negócios'], ['/servico/verificar-terreno', 'Verificar um terreno'], ['/marcacoes', 'Marcar atendimento'], ['/verificar', 'Verificar documento']]],
  ['Juventude', [['/jovem', 'Área jovem'], ['/passe', 'Passe Jovem'], ['/talentos', 'Talentos'], ['/espacos', 'Campos e salas'], ['/voluntariado', 'Voluntariado'], ['/oportunidades', 'Cursos e apoios']]],
  ['O meu bairro', [['/bairro', 'Água, luz e lixo'], ['/ocorrencias', 'Comunicar um problema'], ['/participar', 'Propor uma ideia'], ['/obras', 'Obras']]],
  ['Belas', [['/noticias', 'Notícias'], ['/agenda', 'Agenda'], ['/turismo', 'Conhecer'], ['/municipio', 'O município'], ['/documentos', 'Documentos']]],
];

function cabecalho() {
  const m = estado.municipio, eu = estado.eu, aqui = (location.pathname.startsWith('/portal-municipe-belas') ? location.pathname.slice(22) || '/' : location.pathname);
  $('#topo').innerHTML = html`<div class="largura"><a class="marca" href="/portal-municipe-belas/">${pub.marcaBelas}${pub.marcaGoverno}</a>
    <nav id="menu" aria-label="Principal">${MENU.map(([n, us]) => html`<div class="grupo"><button type="button" aria-expanded="false"${us.some(([u]) => u === aqui) && html` class="aqui"`}>${n}</button><div>${us.map(([u, t]) => html`<a href="${u}"${u === aqui && html` aria-current="page"`}>${t}</a>`)}</div></div>`)}</nav>
    <div class="topo-fim">${daEquipa() && html`<a class="botao curto" href="/portal-municipe-belas/gestao">Gestão</a>`}<button class="lupa" type="button" data-procurar aria-label="Procurar no portal" title="Procurar (Ctrl K)">${icone('lupa')}</button><a class="entrar" href="${eu ? '/conta' : '/entrar'}">${icone('pessoa')}<span>${eu ? eu.nome.split(' ')[0] : 'Entrar'}</span>${eu && estado.porLer > 0 && html`<i title="${estado.porLer} avisos por ler">${estado.porLer}</i>`}</a><button class="abrir-menu" aria-expanded="false" aria-controls="menu" aria-label="Menu">${icone('menu')}</button></div></div>`;
  // No telemóvel, o essencial fica ao alcance do polegar.
  $('#barra').innerHTML = html`${[['/', 'casa', 'Início'], ['/servicos', 'documento', 'Serviços'], ['/jovem', 'bola', 'Jovem'], ['/bairro', 'gota', 'Bairro'], [eu ? '/conta' : '/entrar', 'pessoa', eu ? 'Conta' : 'Entrar']].map(([u, i, t]) => html`<a href="${u}"${(u === aqui || (u === '/jovem' && /^\/(passe|talentos|espacos|voluntariado)/.test(aqui))) && html` aria-current="page"`}>${icone(i)}<span>${t}</span>${u === '/conta' && estado.porLer > 0 && html`<i>${estado.porLer}</i>`}</a>`)}`;
}

function rodape() {
  const m = estado.municipio, c = m.contactos;
  $('#rodape').innerHTML = html`<div class="largura"><div class="rodape-marca"><img class="insignia" src="/portal-municipe-belas/img/insignia.webp" alt="Insígnia da República de Angola" loading="lazy">${pub.marcaBelas}${pub.marcaGoverno}<p>${c.morada}<br>${c.horario}${c.telefone && html`<br>${c.telefone}`}${c.email && html`<br>${c.email}`}</p></div>
    ${MENU.map(([n, us]) => html`<nav aria-label="${n}"><b>${n}</b>${us.map(([u, t]) => html`<a href="${u}">${t}</a>`)}</nav>`)}</div>
    <div class="largura rodape-fim"><span>${m.emergencia.map(e => html`${e.nome}: <a href="tel:${e.numero}">${e.numero}</a> `)}</span><span><a href="/portal-municipe-belas/en" lang="en">English</a><a href="/portal-municipe-belas/privacidade">Privacidade</a><a href="/portal-municipe-belas/creditos">Créditos das imagens</a></span></div>`;
}

/** Avisos da administração e feriados dos próximos três dias. */
async function avisos() {
  const d = await publico(), limite = new Date(Date.parse(hoje()) + 3 * 864e5).toISOString().slice(0, 10), f = d.eventos.find(e => e.tipo === 'Feriado' && e.data <= limite);
  const vistos = JSON.parse(sessionStorage.vistos || '[]');
  const as = [...d.avisos.map(a => ({ id: 'a' + a.id + a.titulo, nivel: a.nivel, texto: html`<b>${a.titulo}</b> ${a.texto}` })), ...(f ? [{ id: f.data, nivel: 'informacao', texto: html`<b>${f.titulo}.</b> Os serviços estão fechados na ${diaSemana(f.data)}.` }] : [])].filter(a => !vistos.includes(a.id));
  $('#avisos').innerHTML = html`${as.map(a => html`<div class="faixa-aviso n-${a.nivel}"><p class="largura"><span>${a.texto}</span><button data-visto="${a.id}" aria-label="Fechar aviso">${icone('fechar')}</button></p></div>`)}`;
  $$('[data-visto]').forEach(b => b.onclick = () => { sessionStorage.vistos = JSON.stringify([...vistos, b.dataset.visto]); avisos(); });
}

const videos = new IntersectionObserver(es => es.forEach(({ target: v, isIntersecting }) => {
  if (!isIntersecting) return v.pause();
  if (!v.src) v.src = `/portal-municipe-belas/video/${v.dataset.video}${v.dataset.video === 'planalto' && innerWidth < 800 ? '-p' : ''}.mp4`;
  v.play().catch(() => {});
}), { rootMargin: '200px' });

let vez = 0, desligar = null;
async function abrir(primeira) {
  const minha = ++vez, caminho = (location.pathname.startsWith('/portal-municipe-belas') ? location.pathname.slice(22) || '/' : location.pathname).replace(/(.)\/$/, '$1'), q = new URLSearchParams(location.search);
  let pag;
  try {
    const r = ROTAS.find(([p]) => p.test(caminho));
    if (r?.[2] && !estado.eu) return ir('/entrar?seguir=' + encodeURIComponent(caminho));
    pag = r ? await r[1](caminho.match(r[0]).slice(1), q) : pub.naoHa();
  } catch (e) {
    if (minha !== vez) return;
    if (e.estado === 401) { estado.eu = null; return ir('/entrar?seguir=' + encodeURIComponent(caminho)); }
    console.error(e);
    pag = { titulo: 'Erro', corpo: pub.abertura('Não foi possível abrir esta página', e.message) };
  }
  if (minha !== vez) return;
  const trocar = () => {
    desligar?.(); desligar = null; videos.disconnect();
    // Um elemento novo por página, para não acumular eventos da página anterior.
    const el = document.createElement('div'), c = document.body.classList;
    el.innerHTML = pag.corpo;
    $('#conteudo').replaceChildren(el);
    document.title = `${pag.titulo} | Demonstração do portal de ${estado.municipio.nome}`;
     c.toggle('gestao', !!pag.gestao);
    $('#rodape').hidden = !!pag.semRodape || !!pag.gestao; $('#ajuda').hidden = !!pag.gestao || !!pag.semRodape; $('#avisos').hidden = !!pag.gestao; $('#barra').hidden = !!pag.gestao;
    cabecalho(); rolado();
    if (!primeira) { scrollTo(0, 0); $('#conteudo').focus({ preventScroll: true }); }
    const r = pag.ligar?.(el);
    if (typeof r === 'function') desligar = r;
    if (!calmo) $$('video[data-video]', el).forEach(v => videos.observe(v));
    if (location.hash) $(location.hash)?.scrollIntoView();
  };
  if (document.startViewTransition && !primeira && !calmo) document.startViewTransition(trocar).ready.catch(() => {}); else trocar();
}
const rolado = () => document.body.classList.toggle('rolado', scrollY > 40);

document.addEventListener('click', e => {
  if (e.target.closest('[data-procurar]')) return procurar(MENU);
  const bm = e.target.closest('.abrir-menu'), g = e.target.closest('.grupo > button');
  if (bm) { const a = $('#menu').classList.toggle('aberto'); bm.setAttribute('aria-expanded', a); document.body.classList.toggle('menu-aberto', a); return; }
  $$('.grupo > button').forEach(b => b.setAttribute('aria-expanded', b === g && b.getAttribute('aria-expanded') !== 'true'));
  const a = e.target.closest('a[href]');
  if (!a || e.defaultPrevented || a.target || e.ctrlKey || e.metaKey || e.shiftKey || e.button || a.origin !== location.origin || a.getAttribute('href').startsWith('#') || a.pathname.slice(22).startsWith('/api/') || a.pathname.slice(22).startsWith('/fotos/')) return;
  e.preventDefault();
  document.body.classList.remove('menu-aberto');
  // A fotografia em que se carregou transforma-se na fotografia da página seguinte.
  const img = /^\/(local|noticia)\//.test(a.pathname.slice(22)) && $('img', a);
  if (img) img.style.viewTransitionName = 'foto';
  ir(a.href);
});
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); procurar(MENU); } if (e.key === 'Escape') $$('.grupo > button').forEach(b => b.setAttribute('aria-expanded', 'false')); });
addEventListener('scroll', rolado, { passive: true });
addEventListener('popstate', () => abrir());
addEventListener('navegar', () => abrir());

try {
  const d = await api('GET', '/inicio');
  Object.assign(estado, { municipio: d.municipio, eu: d.eu, porLer: d.por_ler });
  rodape(); assistente($('#ajuda'));
  await abrir(true);
  avisos().catch(() => {});
} catch (e) {
  console.error(e);
  $('#conteudo').innerHTML = html`<p class="espera">${e.message}</p>`;
}
