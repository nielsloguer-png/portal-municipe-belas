// Procura em todo o portal: serviços, páginas, notícias, sítios e talentos. Abre com Ctrl+K ou no botão da lupa.
import { html, $, $$, publico, icone, janela, ir } from './nucleo.js';

const limpo = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
let aberta = null;
// Palavras com que as pessoas procuram cada página.
const PALAVRAS = {
  '/ocorrencias': 'buraco esgoto vala ravina poste cano avaria queixa reclamação denúncia ruído barulho', '/bairro': 'água luz energia lixo cisterna preço camião falta corte', '/marcacoes': 'consulta audiência hora falar técnico administrador fila',
  '/negocios': 'loja cantina alvará licença comércio legalizar regularizar multa', '/servicos': 'BI atestado residência certidão declaração licença construção papel',
  '/jovem': 'jovens juventude curso emprego primeiro trabalho', '/passe': 'cartão jovem currículo horas certificado', '/talentos': 'contratar tranças barbeiro electricista canalizador dj fotógrafo explicador biscate', '/espacos': 'campo quadra futebol basquete sala biblioteca computador internet treino ensaio',
  '/voluntariado': 'limpeza praia ajudar solidariedade mangal', '/servico/verificar-terreno': 'comprar terreno burla lote',
  '/turismo': 'visitar praia miradouro museu passeio', '/participar': 'proposta votar sugestão ideia',
  '/oportunidades': 'trabalho vaga concurso formação crédito bolsa', '/municipio': 'administrador telefone email morada horário história população',
};

async function indice(menu) {
  const d = await publico(), juntar = (tipo, ic, ls) => ls.map(([titulo, texto, url, extra]) => ({ tipo, ic, titulo, texto, url, t: limpo(titulo), tudo: limpo([titulo, texto, extra].join(' ')) }));
  return [
    ...juntar('Serviço', 'documento', d.servicos.map(s => [s.nome, s.descricao, '/servico/' + s.id, s.palavras])),
    ...juntar('Página', 'lista', menu.flatMap(([g, us]) => us.map(([u, t]) => [t, g, u, PALAVRAS[u]]))),
    ...juntar('Talento', 'mala', d.talentos.map(t => [t.oficio, `${t.nome}, ${t.bairro}`, '/talentos?area=' + encodeURIComponent(t.area), t.descricao])),
    ...juntar('Visitar', 'montanha', d.locais.map(l => [l.nome, l.descricao, '/local/' + l.id, l.localidade])),
    ...juntar('Notícia', 'jornal', d.noticias.map(n => [n.titulo, n.resumo, '/noticia/' + n.id])),
  ];
}

export async function procurar(menu) {
  if (aberta) return;
  const j = aberta = janela(html`<form class="procura-caixa" role="search">${icone('lupa')}<input type="search" name="q" placeholder="Documento, curso, terreno, água…" aria-label="O que procura?" autocomplete="off" aria-controls="achados"><button type="button" class="fechar" data-fechar aria-label="Fechar">${icone('fechar')}</button></form><ul class="achados" id="achados"></ul>`, 'procurar');
  j.addEventListener('close', () => { aberta = null; });
  const campo = $('input', j), lista = $('.achados', j), tudo = await indice(menu);
  const sugestoes = ['Água, luz e lixo', 'Passe Jovem', 'Documentos e licenças', 'Comunicar um problema'].map(t => tudo.find(x => x.tipo === 'Página' && x.titulo === t)).filter(Boolean);
  const mostrar = () => {
    const ps = limpo(campo.value).split(/\s+/).filter(p => p.length > 1);
    const r = !ps.length ? sugestoes : tudo.map(x => ({ x, n: ps.reduce((s, p) => s + (x.t.startsWith(p) ? 5 : x.t.includes(p) ? 3 : x.tudo.includes(p) ? 1 : -4), 0) })).filter(a => a.n > 0).sort((a, b) => b.n - a.n).slice(0, 9).map(a => a.x);
    lista.innerHTML = html`${r.map((x, i) => html`<li><a href="${x.url}"${i === 0 && ps.length && html` class="primeiro"`}>${icone(x.ic)}<span><strong>${x.titulo}</strong><small>${x.texto}</small></span><em>${x.tipo}</em></a></li>`)}${!r.length && html`<li class="nada">Não encontrámos «${campo.value}». Tente outra palavra ou pergunte ao assistente.</li>`}`;
  };
  campo.oninput = mostrar; mostrar(); campo.focus();
  $('form', j).onsubmit = e => { e.preventDefault(); const a = $('a', lista); if (a && campo.value) { j.close(); ir(a.getAttribute('href')); } };
  j.addEventListener('click', e => { if (e.target.closest('.achados a')) setTimeout(() => j.close()); });
  j.addEventListener('keydown', e => {
    const s = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!s) return;
    e.preventDefault(); const as = $$('a', lista), i = as.indexOf(document.activeElement) + s;
    if (i < 0) campo.focus(); else as[Math.min(i, as.length - 1)]?.focus();
  });
}
