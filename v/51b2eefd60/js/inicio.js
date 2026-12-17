// Página de entrada: uma pergunta, uma fotografia e o que mais se procura.
import { html, $, $$, estado, publico, dia, icone, calmo } from './nucleo.js';
import { aberta, escolherBairro, ligarPaineis, meuBairro, tempo } from './bairro.js';

const ATALHOS = [['documento', 'Pedir um documento', 'Atestados, licenças e terrenos', '/servicos'], ['calendario', 'Marcar atendimento', 'Escolha o dia e a hora', '/marcacoes'], ['alerta', 'Comunicar um problema', 'Buraco, vala, poste ou cano', '/ocorrencias'], ['selo', 'Passe Jovem', 'Dos 15 aos 35 anos', '/passe']];
const JOVENS = [['/passe', 'Passe Jovem'], ['/talentos', 'Mostrar o que sei fazer'], ['/espacos', 'Reservar um campo ou uma sala'], ['/voluntariado', 'Voluntariado com horas certificadas'], ['/servico/voltar-escola', 'Voltar à escola']];

/* ---------- Blocos usados noutras páginas ---------- */
export const cartaoNoticia = (n, grande) => html`<a class="noticia${grande ? ' grande' : ''}" href="/portal-municipe-belas/noticia/${n.id}"><span class="foto"><img src="${n.foto}" alt="" loading="lazy"></span><span class="texto"><small>${dia(n.data)}${n.categoria && html` <span>${n.categoria}</span>`}</small><strong>${n.titulo}</strong>${grande && html`<span class="resumo">${n.resumo}</span>`}</span></a>`;
export const numeros = t => html`<dl class="numeros">${t.split('\n').filter(Boolean).map(l => { const [v, r] = l.split('|'); return html`<div><dt>${r}</dt><dd>${v}</dd></div>`; })}</dl>`;
export const linhaAgenda = e => html`<li><time datetime="${e.data}"><b>${e.data.slice(8)}</b>${new Date(e.data + 'T12:00').toLocaleDateString('pt-PT', { month: 'short' }).replace('.', '')}</time><div><strong>${e.titulo}</strong><span>${e.tipo === 'Feriado' ? 'Feriado. Serviços fechados.' : [e.hora, e.local].filter(Boolean).join(', ') || e.tipo}</span></div></li>`;
export const cartaoSitio = l => html`<a class="sitio" href="/portal-municipe-belas/local/${l.id}">${l.foto && html`<img src="${l.foto}" alt="${l.legenda}" loading="lazy">`}<strong>${l.nome}</strong><span>${l.descricao}</span></a>`;

export async function inicio() {
  const d = await publico(), m = estado.municipio, porta = aberta(d.eventos);
  return {
    titulo: 'Início',
    corpo: html`
    <section class="ola"><div class="largura">
      <h1>${m.nome}, mais perto de si</h1><p>Trate dos seus assuntos com a administração municipal, sem filas.</p>
      <button type="button" class="ola-procura" data-procurar>${icone('lupa')}<span>O que precisa de tratar?</span><kbd>Ctrl K</kbd></button>
      <div class="ola-foto">${m.capa.map((c, i) => html`<img alt="${c.legenda}"${i === 0 ? html` class="activo" src="/portal-municipe-belas/img/${c.foto}.webp" srcset="/portal-municipe-belas/img/${c.foto}-p.webp 1200w, /portal-municipe-belas/img/${c.foto}.webp 2000w" sizes="(max-width: 1240px) 100vw, 1160px" fetchpriority="high"` : html` data-foto="${c.foto}"`} style="object-position:${c.foco}">`)}</div>
      <div class="ola-legenda"><button type="button" data-pausa aria-label="Parar a mudança de fotografias">${icone('pausa')}</button><span data-legenda>${m.capa[0].legenda}</span></div>
    </div></section>

    <section class="seccao"><div class="largura"><nav class="atalhos" aria-label="Mais procurados">${ATALHOS.map(([i, t, s, u]) => html`<a href="${u}">${icone(i)}<span><strong>${t}</strong><small>${s}</small></span></a>`)}</nav></div></section>

    <section class="seccao"><div class="largura lado-a-lado"><img src="/portal-municipe-belas/img/jovem-remate.webp" alt="Rapariga a rematar uma bola, em Luanda" loading="lazy"><div><h2>Metade de ${m.nome} tem menos de 20 anos</h2><p>Por isso há aqui um espaço só para os jovens.</p><div class="linhas">${JOVENS.map(([u, t]) => html`<a href="${u}">${t}${icone('seta')}</a>`)}</div></div></div></section>

    <section class="seccao tom"><div class="largura"><div class="hoje-topo"><h2>Como está o seu bairro hoje?</h2>${escolherBairro(meuBairro())}<a href="/portal-municipe-belas/bairro">Ver todos</a></div><div class="pulsos" data-paineis></div>
      <p class="pequeno suave" style="margin:1.2rem 0 0"><span data-tempo></span>Administração: ${porta.texto.toLowerCase()}.</p></div></section>

    <section class="seccao"><div class="largura"><div class="cabeca"><h2>Notícias</h2><a href="/portal-municipe-belas/noticias">Ver todas</a></div><div class="noticias tres">${d.noticias.slice(0, 3).map(n => cartaoNoticia(n))}</div></div></section>

    <section class="seccao"><div class="largura"><div class="cabeca"><h2>Conhecer ${m.nome}</h2><a href="/portal-municipe-belas/turismo">Ver tudo</a></div><div class="tres">${d.locais.filter(l => l.foto).slice(0, 3).map(cartaoSitio)}</div></div></section>`,
    ligar(el) {
      ligarPaineis(el, d.bairros);
      tempo().then(t => { if (t) $('[data-tempo]', el).textContent = `${t.graus}°. ${t.texto}. `; });
      const fotos = $$('.ola-foto img', el), pausa = $('[data-pausa]', el), legenda = $('[data-legenda]', el);
      let i = 0, parado = calmo, relogio;
      const carregar = k => { const f = fotos[k], n = f.dataset.foto; if (n) { f.srcset = `/portal-municipe-belas/img/${n}-p.webp 1200w, /portal-municipe-belas/img/${n}.webp 2000w`; f.sizes = '(max-width: 1240px) 100vw, 1160px'; f.src = `/portal-municipe-belas/img/${n}.webp`; delete f.dataset.foto; } return f.decode().catch(() => {}); };
      const contar = () => { clearTimeout(relogio); if (!parado) relogio = setTimeout(seguinte, 6000); };
      const seguinte = async () => { const k = (i + 1) % fotos.length; await carregar(k); fotos[i].classList.remove('activo'); fotos[k].classList.add('activo'); i = k; legenda.textContent = m.capa[k].legenda; contar(); };
      pausa.onclick = () => { parado = !parado; pausa.innerHTML = icone(parado ? 'tocar' : 'pausa'); pausa.setAttribute('aria-label', parado ? 'Voltar a mudar as fotografias' : 'Parar a mudança de fotografias'); contar(); };
      if (parado) pausa.innerHTML = icone('tocar');
      contar();
      return () => { parado = true; clearTimeout(relogio); };
    },
  };
}
