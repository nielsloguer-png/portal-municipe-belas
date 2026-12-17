// Peças comuns: HTML seguro, API, formulários, ícones e mapa.
class Seguro { constructor(t) { this.t = t; } toString() { return this.t; } }
const escapar = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const valor = v => v == null || v === false ? '' : Array.isArray(v) ? v.map(valor).join('') : v instanceof Seguro ? v.t : escapar(v);
/** Tudo o que entra em ${} é escapado, excepto outros pedaços feitos com html``. */
const daBase = (antes, v) => typeof v === 'string' && v[0] === '/' && v[1] !== '/' && !v.startsWith('/portal-municipe-belas/') && /(?:href|src|poster)="$/.test(antes) ? '/portal-municipe-belas' + v : v;
export const html = (s, ...v) => new Seguro(s.reduce((a, x, i) => a + x + (i < v.length ? valor(daBase(x, v[i])) : ''), ''));
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;

export const estado = { municipio: null, eu: null, porLer: 0 };
export const daEquipa = () => ['tecnico', 'admin'].includes(estado.eu?.papel);

export async function api(metodo, caminho, corpo) {
  const op = { method: metodo, headers: { 'X-Portal': '1' } };
  if (corpo instanceof Blob) op.body = corpo;
  else if (corpo) { op.body = JSON.stringify(corpo); op.headers['Content-Type'] = 'application/json'; }
  let r;
  try { r = await window.demoPedir('/api' + caminho, op); } catch { throw new Error('Sem ligação ao portal. Verifique a internet e tente de novo.'); }
  const d = await r.json().catch(() => ({ erro: 'Resposta inesperada do portal.' }));
  if (!r.ok) throw Object.assign(new Error(d.erro), { estado: r.status });
  return d;
}
let guardado, quando = 0;
/** Conteúdo público todo de uma vez. Guarda-se um minuto, para as páginas abrirem logo. */
export function publico(novo) {
  if (novo || !guardado || Date.now() - quando > 60e3) {
    quando = Date.now();
    guardado = api('GET', '/publico').catch(e => { guardado = null; throw e; });
  }
  return guardado;
}

export const kz = v => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ' ') + ' Kz';
const data = s => new Date(s.length === 10 ? s + 'T12:00' : s);
const maiuscula = t => t.replace(/ de (\p{Ll})/u, (_, c) => ' de ' + c.toUpperCase()); // Em Angola os meses escrevem-se com maiúscula.
export const dia = s => s ? maiuscula(data(s).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' })) : '';
export const diaCurto = s => s ? data(s).toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
export const diaSemana = s => maiuscula(data(s).toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' }));
export const diaHora = s => dia(s) + ', ' + s.slice(11, 16);
export const hoje = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

export const ESTADOS = {
  submetido: 'Submetido', em_analise: 'Em análise', pendente: 'Falta algo', aprovado: 'Aprovado', concluido: 'Concluído', rejeitado: 'Recusado',
  recebida: 'Recebida', em_resolucao: 'Em resolução', resolvida: 'Resolvida', arquivada: 'Arquivada', publicada: 'Publicada', por_aprovar: 'Por aprovar', oculta: 'Oculta',
  por_pagar: 'Por pagar', em_verificacao: 'A confirmar', confirmado: 'Pago', anulado: 'Anulado', em_votacao: 'Em votação', aceite: 'Aceite', nao_aceite: 'Não aceite',
  por_regularizar: 'Por regularizar', licenciado: 'Licenciado', caducado: 'Licença caducada', encerrado: 'Encerrado',
  planeada: 'Planeada', contratada: 'Contrato assinado', em_curso: 'Em curso', concluida: 'Concluída', parada: 'Parada',
  marcada: 'Marcada', aberta: 'Aberta', encerrada: 'Encerrada', atendida: 'Atendida', faltou: 'Não compareceu', conforme: 'Conforme', notificado: 'Notificado', multa: 'Multa', encerramento: 'Encerramento' };
export const etiqueta = e => html`<span class="etiqueta e-${e}">${ESTADOS[e] || e}</span>`;
export const fonte = (u, t = 'Fonte') => u && html`<a class="fonte" href="${u}" target="_blank" rel="noopener">${t}: ${u.startsWith('/') ? 'documento' : new URL(u).hostname.replace('www.', '')}</a>`;
export const paragrafos = t => String(t || '').split(/\n{2,}/).map(x => html`<p>${x}</p>`);

const TRACOS = {
  documento: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4',
  loja: 'M4 10v9a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-9M3 9l2-5h14l2 5M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M10 20v-5h4v5',
  alerta: 'M12 9v4M12 17h.01M10.3 4.3 2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0z',
  calendario: 'M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM4 10h16M8 3v4M16 3v4',
  lupa: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  selo: 'M12 3l7 3v5c0 5-3 8.500-7 10-4-1.500-7-5-7-10V6zM9 12l2 2 4-4',
  seta: 'M5 12h14M13 6l6 6-6 6', voltar: 'M19 12H5M11 6l-6 6 6 6', fechar: 'M6 6l12 12M18 6L6 18', menu: 'M4 7h16M4 12h16M4 17h16',
  pessoa: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 20c.8-3.500 3.600-5 7-5s6.200 1.500 7 5',
  equipa: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM3 20c.6-3.300 3-5 6-5s5.400 1.700 6 5M16 4.500a3.500 3.500 0 0 1 0 6.500M18 15.500c1.700.8 2.700 2.300 3 4.500',
  sino: 'M6 10a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6M10 20a2.200 2.200 0 0 0 4 0',
  pin: 'M12 21s7-6.200 7-11a7 7 0 1 0-14 0c0 4.800 7 11 7 11zM12 12.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z',
  folha: 'M5 19C5 10 11 5 20 4c0 9-4 15-11 15-2 0-4-1-4-1M5 20c2-5 5-8 9-10',
  casa: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z',
  grafico: 'M5 20V11M12 20V4M19 20v-6', lista: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  martelo: 'M3 20h18M6 20V9l6-5 6 5v11M10 20v-6h4v6', mao: 'M7 11V6a1.500 1.500 0 0 1 3 0v5M10 10V4.500a1.500 1.500 0 0 1 3 0V10M13 10V6a1.500 1.500 0 0 1 3 0v7c0 5-2 8-6 8-3 0-4.500-1.500-6-5l-1.500-3.500a1.400 1.400 0 0 1 2.500-1.200L7 14',
  girar: 'M20 12a8 8 0 1 1-2.500-5.800M20 4v5h-5', menos: 'M5 12h14', pausa: 'M9 6v12M15 6v12', tocar: 'M8 5l11 7-11 7z', certo: 'M5 12.500l4.500 4.500L19 7.500', camiao: 'M3 6h11v10H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', balanca: 'M12 4v16M7 20h10M5 7h14M5 7l-2.500 6h5zM19 7l-2.500 6h5z', camara: 'M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM12 17a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z',
  engrenagem: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M5.600 18.400l2.100-2.100M16.300 7.700l2.100-2.100',
  mala: 'M4 8h16v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM9 8V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3M4 13h16', cesto: 'M4 10h16l-1.500 9a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1zM8 10l3-6M16 10l-3-6',
  jornal: 'M4 5h13v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM17 9h3v9a2 2 0 0 1-3 1.500M7 9h7M7 13h7M7 16h4', microfone: 'M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zM6 12a6 6 0 0 0 12 0M12 18v3',
  som: 'M5 10v4h3l4 4V6L8 10zM16 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11', conversa: 'M4 5h16v11H9l-5 4z', cartao: 'M3 6h18v12H3zM3 10h18M7 15h3', mais: 'M12 5v14M5 12h14', descer: 'M12 4v12M7 11l5 5 5-5M5 20h14',
  montanha: 'M3 19l6-11 4 7 2-3 6 7z', gota: 'M12 3s6.500 7 6.500 11.500a6.500 6.500 0 0 1-13 0C5.500 10 12 3 12 3zM9 15a3 3 0 0 0 3 3', lampada: 'M9 18h6M10 21h4M8.500 15.500C7 14.300 6 12.500 6 10.500a6 6 0 0 1 12 0c0 2-1 3.800-2.500 5z',
  bola: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 8l3.800 2.800-1.500 4.400H9.700l-1.500-4.400zM12 8V3.200M15.800 10.800l4.600-1.500M14.300 15.200l2.900 4M9.700 15.200l-2.900 4M8.200 10.800L3.600 9.300',
  sol: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400', nuvem: 'M7 18h10.500a4 4 0 0 0 .4-8A6 6 0 0 0 6.300 11.500 3.300 3.300 0 0 0 7 18z', chuva: 'M7 14.500h10.500a3.800 3.800 0 0 0 .4-7.600A6 6 0 0 0 6.300 8.300 3.200 3.200 0 0 0 7 14.500zM8.500 17.500l-1 3M12.500 17.500l-1 3M16.500 17.500l-1 3' };
export const icone = n => html`<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="${TRACOS[n]}"/></svg>`;

const TIPOS = { numero: 'number', data: 'date', senha: 'password', tel: 'tel', email: 'email' };
let serie = 0;
/** op: valor, ajuda, opcoes, auto (autocomplete), min, max, linhas, vazio */
export function campo(nome, rotulo, tipo = 'texto', obrig = false, op = {}) {
  const r = obrig && html` required`, v = op.valor ?? '', id = 'c' + ++serie + '-' + nome.replace(/\W/g, '-');
  const atr = (n, x) => x != null && x !== '' && html` ${n}="${x}"`;
  let entrada;
  if (tipo === 'area') entrada = html`<textarea id="${id}" name="${nome}"${atr('rows', op.linhas)}${r}>${v}</textarea>`;
  else if (tipo === 'opcoes') {
    entrada = html`<select id="${id}" name="${nome}"${r}><option value="">${op.vazio || 'Escolha…'}</option>${op.opcoes.map(o => {
      const [a, b] = Array.isArray(o) ? o : [o, o];
      return html`<option value="${a}"${String(v) === String(a) && html` selected`}>${b}</option>`;
    })}</select>`;
  } else entrada = html`<input id="${id}" name="${nome}" type="${TIPOS[tipo] || 'text'}" value="${v}"${tipo === 'numero' && html` step="any" inputmode="decimal"`}${atr('autocomplete', op.auto)}${atr('min', op.min)}${atr('max', op.max)}${r}>`;
  return html`<div class="campo"><label for="${id}">${rotulo}${!obrig && html` <span class="suave">(opcional)</span>`}</label>${op.ajuda && html`<small>${op.ajuda}</small>`}${entrada}</div>`;
}

export function aviso(form, texto, bom) {
  let a = $('.recado', form);
  if (!a) { a = document.createElement('p'); a.setAttribute('role', 'alert'); form.append(a); }
  a.className = 'recado' + (bom ? ' bom' : '');
  a.textContent = texto;
}
export function aoEnviar(form, fazer) {
  form?.addEventListener('submit', async ev => {
    ev.preventDefault();
    const b = $('button:not([type=button])', form);
    b.disabled = true;
    $('.recado', form)?.remove();
    const d = Object.fromEntries([...new FormData(form)].filter(([, v]) => typeof v === 'string'));
    try { await fazer(d, form); } catch (e) { aviso(form, e.message); } finally { b.disabled = false; }
  });
}
/** Mensagem curta no fundo do ecrã, depois de uma acção correr bem. */
export function dizer(texto) {
  let z = $('#dizer');
  if (!z) { z = Object.assign(document.createElement('div'), { id: 'dizer' }); z.setAttribute('role', 'status'); document.body.append(z); }
  z.textContent = texto; z.classList.add('visivel');
  clearTimeout(z.t); z.t = setTimeout(() => z.classList.remove('visivel'), 3500);
}

/** Reduz fotografias antes de enviar, para poupar dados móveis. */
export async function encolher(f) {
  if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size < 400e3) return f;
  try {
    const b = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(b.width, b.height));
    const c = Object.assign(document.createElement('canvas'), { width: b.width * k, height: b.height * k }), x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height);
    return await new Promise(ok => c.toBlob(n => ok(n && n.size < f.size ? n : f), 'image/jpeg', .82));
  } catch { return f; }
}
export async function enviarAnexos(ref, ficheiros) {
  for (const f of ficheiros) {
    try { await api('POST', `/pedidos/${ref}/anexos?nome=${encodeURIComponent(f.name)}`, await encolher(f)); }
    catch (e) { throw new Error(`«${f.name}»: ${e.message}`); }
  }
}

let leaflet;
function carregarMapa() {
  return leaflet ??= new Promise((ok, mal) => {
    document.head.append(
      Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/portal-municipe-belas/lib/leaflet.css' }),
      Object.assign(document.createElement('script'), { src: '/portal-municipe-belas/lib/leaflet.js', onload: () => ok(window.L), onerror: () => { leaflet = null; mal(); } }));
  });
}
const COR = { por_regularizar: '#b8262b', caducado: '#c77700', licenciado: '#1d5b3e', encerrado: '#4b5650', recebida: '#b8262b', em_resolucao: '#c77700', resolvida: '#1d5b3e', arquivada: '#4b5650' };
export async function mapa(el, op = {}) {
  let L;
  try { L = await carregarMapa(); } catch { el.innerHTML = '<p class="suave">Não foi possível abrir o mapa.</p>'; return null; }
  if (!el.isConnected) return null;
  el.innerHTML = '';
  const c = estado.municipio.mapa, m = L.map(el, { scrollWheelZoom: false }).setView([c.lat, c.lng], op.zoom || c.zoom);
  const ruas = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' });
  ruas.addTo(m);
  m.attributionControl.setPrefix('');
  m.ponto = (lat, lng, est) => L.circleMarker([lat, lng], { radius: 9, color: '#fff', weight: 2.5, fillColor: COR[est] || '#b8262b', fillOpacity: 1 }).addTo(m);
  return m;
}
/** Mapa para escolher um ponto. Escreve nos campos escondidos lat e lng do formulário. */
export const campoMapa = (lat, lng, ajuda = 'Toque no mapa para marcar o ponto.') => html`<div class="campo"><span class="rotulo">Localização no mapa <span class="suave">(opcional)</span></span><small>${ajuda}</small><div class="mapa baixo" data-escolha>A abrir o mapa…</div><div><button type="button" class="ligacao" data-aqui>Usar a minha localização</button></div><input type="hidden" name="lat" value="${lat ?? ''}"><input type="hidden" name="lng" value="${lng ?? ''}"></div>`;
export async function ligarMapaEscolha(form, op) {
  const el = form.elements;
  let m = null, p = null;
  const por = (lat, lng, zoom) => {
    el.lat.value = lat.toFixed(6); el.lng.value = lng.toFixed(6);
    if (!m) return;
    p?.remove(); p = m.ponto(lat, lng);
    if (zoom) m.setView([lat, lng], zoom);
  };
  $('[data-aqui]', form).onclick = () => navigator.geolocation?.getCurrentPosition(
    g => por(g.coords.latitude, g.coords.longitude, 15),
    () => aviso(form, 'Não foi possível obter a localização. Marque o ponto no mapa.'));
  m = await mapa($('[data-escolha]', form), op);
  m?.on('click', e => por(e.latlng.lat, e.latlng.lng));
  if (el.lat.value) por(+el.lat.value, +el.lng.value, 14);
}

export function janela(conteudo, classe = '') {
  const d = document.createElement('dialog');
  d.className = classe;
  d.innerHTML = conteudo;
  document.body.append(d);
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-fechar]')) d.close(); });
  d.showModal();
  return d;
}
export const ir = u => { history.pushState(null, '', u[0] === '/' && !u.startsWith('/portal-municipe-belas/') ? '/portal-municipe-belas' + u : u); dispatchEvent(new Event('navegar')); };
