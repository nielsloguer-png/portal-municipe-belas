// O estado do bairro, dito por quem lá mora, e o tempo que vai fazer.
import { html, $, $$, api, estado, publico, kz, icone, campo, dizer, hoje, aoEnviar } from './nucleo.js';
import { abertura } from './publico.js';

const M = () => estado.municipio, CHAVE = 'bairro';
export const TEMAS = [['agua', 'gota', 'Água', 'Há água hoje?', 'Há água', 'Não há'], ['luz', 'lampada', 'Luz', 'Há luz agora?', 'Há luz', 'Não há'], ['lixo', 'cesto', 'Lixo', 'Recolheram o lixo?', 'Recolheram', 'Está por recolher']];
export const meuBairro = () => { let b = ''; try { b = localStorage[CHAVE] || ''; } catch { /* sem memória */ } const bs = M().bairros_sugeridos; return bs.includes(b) ? b : bs.includes(estado.eu?.bairro) ? estado.eu.bairro : ''; };
export const guardarBairro = b => { try { localStorage[CHAVE] = b; } catch { /* sem memória */ } };
export const escolherBairro = (valor, id = 'bairro') => html`<select id="${id}" data-bairro aria-label="Bairro"><option value="">Escolha o seu bairro</option>${M().bairros_sugeridos.map(b => html`<option${b === valor && html` selected`}>${b}</option>`)}</select>`;

const haQuanto = q => { const m = Math.max(0, Math.round((Date.now() - new Date(q)) / 60000)); return m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : 'ontem'; };
/** Os três botões do bairro: água, luz e lixo. */
export const paineisBairro = b => html`${TEMAS.map(([t, i, nome, pergunta, sim, nao]) => { const e = b?.temas[t]; return html`<div class="pulso${e ? ' p-' + e.estado : ''}" data-tema="${t}">${icone(i)}<strong>${e ? (e.estado === 'ok' ? sim : nao) : pergunta}</strong><small>${e ? `${e[e.estado]} de ${e.ok + e.mau} vizinhos, ${haQuanto(e.quando)}${e.exemplo ? ' (exemplo)' : ''}` : b ? 'Ainda ninguém respondeu' : 'Escolha o bairro'}</small><div class="pulso-botoes"><button type="button" data-estado="ok">${sim}</button><button type="button" data-estado="mau">${nao}</button></div></div>`; })}`;

export function ligarPaineis(el, dados, mudou = () => {}) {
  const zona = $('[data-paineis]', el), sel = $('[data-bairro]', el);
  const desenhar = () => { zona.innerHTML = paineisBairro(dados.find(b => b.nome === sel.value)); mudou(sel.value); };
  sel.addEventListener('change', () => { guardarBairro(sel.value); desenhar(); });
  zona.addEventListener('click', async e => {
    const b = e.target.closest('[data-estado]'); if (!b) return;
    if (!sel.value) { sel.focus(); return dizer('Escolha primeiro o bairro.'); }
    const z = b.closest('[data-tema]'); $$('button', z).forEach(x => { x.disabled = true; });
    try { const novo = await api('POST', '/pulso', { bairro: sel.value, tema: z.dataset.tema, estado: b.dataset.estado }); dados[dados.findIndex(x => x.nome === novo.nome)] = novo; publico(true); desenhar(); dizer('Obrigado. O bairro já vê a sua resposta.'); } catch (x) { dizer(x.message); desenhar(); }
  });
  desenhar();
  return desenhar;
}

/* ---------- Tempo ---------- */
let previsao;
export function tempo() {
  const { lat, lng } = M().mapa;
  return previsao ??= fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lng.toFixed(2)}&current=temperature_2m,weather_code,is_day&hourly=precipitation_probability,precipitation&timezone=Africa%2FLuanda&forecast_days=2`).then(r => r.json()).then(d => {
    const agora = d.current.time.slice(0, 13), i = d.hourly.time.findIndex(t => t.slice(0, 13) === agora);
    const k = d.hourly.time.findIndex((t, n) => n >= i && n < i + 18 && d.hourly.precipitation_probability[n] >= 50 && d.hourly.precipitation[n] >= .5), c = d.current.weather_code;
    const mm = k < 0 ? 0 : d.hourly.precipitation.slice(k, k + 6).reduce((a, b) => a + b, 0), h = k < 0 ? '' : d.hourly.time[k].slice(11, 13).replace(/^0/, '') + 'h';
    return { graus: Math.round(d.current.temperature_2m), icone: c >= 51 ? 'chuva' : c >= 2 || !d.current.is_day ? 'nuvem' : 'sol', chuva: k >= 0, forte: mm >= 15, texto: k < 0 ? 'Sem chuva à vista' : `Chuva provável às ${h}${d.hourly.time[k].slice(0, 10) !== hoje() ? ' de amanhã' : ''}` };
  }).catch(() => { previsao = null; return null; });
}
/** A administração está aberta agora? */
export function aberta(eventos) {
  const a = M().atendimento, n = new Date(), d = n.getDay(), h = n.toTimeString().slice(0, 5), feriado = eventos.some(e => e.tipo === 'Feriado' && e.data === hoje());
  const fecha = d === 5 ? a.sexta : a.fecha, sim = d > 0 && d < 6 && !feriado && h >= a.abre && h < fecha;
  return { sim, texto: sim ? `Atende até às ${fecha.replace(':', 'h')}` : feriado ? 'Fechada, é feriado' : d > 0 && d < 6 && h < a.abre ? 'Abre às ' + a.abre.replace(/^0/, '').replace(':', 'h') : d === 5 || d === 6 ? 'Abre na segunda-feira' : d === 0 ? 'Abre amanhã às 8h00' : 'Abre amanhã às 8h00' };
}

/* ---------- Página ---------- */
export async function bairro() {
  const d = await publico(), dados = d.bairros, c = M().censo, atual = meuBairro();
  const linha = b => html`<tr data-linha="${b.nome}"><th scope="row"><button type="button" class="ligacao">${b.nome}</button></th>${TEMAS.map(([t, , , , sim, nao]) => { const e = b.temas[t]; return html`<td>${e ? html`<span class="sinal s-${e.estado}">${e.estado === 'ok' ? sim : nao}</span>` : html`<span class="suave">Sem respostas</span>`}</td>`; })}<td>${b.preco ? kz(b.preco) : html`<span class="suave">Sem respostas</span>`}</td></tr>`;
  return {
    titulo: 'O meu bairro',
    corpo: html`${abertura('O meu bairro', 'Diga se há água, luz e recolha de lixo. Não precisa de conta.')}
    <section class="seccao"><div class="largura"><div class="bairro-topo"><label for="bairro">O meu bairro</label>${escolherBairro(atual)}<p data-tempo class="tempo-linha"></p></div><div class="pulsos" data-paineis></div>
      <p class="pequeno suave">Mostramos a resposta da maioria nas últimas 48 horas.${dados.some(b => Object.values(b.temas).some(t => t.exemplo)) && ' Algumas respostas são exemplos, para mostrar como funciona.'}</p></div></section>
    <section class="seccao tom"><div class="largura duas"><div><h2>Quanto pagou pela cisterna?</h2><p>Em Belas, 53 em cada 100 famílias compram água de camião ou de motorizada. Se todos disserem o preço, ninguém paga a mais.</p><p class="pequeno suave">Em Janeiro de 2025, 20 000 litros custavam entre 40 000 e 60 000 Kz em Luanda. <a href="https://www.verangola.net/va/pt/012025/Sociedade/43017/" target="_blank" rel="noopener">Ver Angola</a> e <a href="${c.fonte}" target="_blank" rel="noopener">INE, Censo 2024</a>.</p></div>
      <form class="formulario painel">${campo('litros', 'Quantos litros?', 'opcoes', true, { opcoes: [[1000, '1 000 litros'], [5000, '5 000 litros'], [10000, '10 000 litros'], [15000, '15 000 litros'], [20000, '20 000 litros'], [30000, '30 000 litros']] })}${campo('preco', 'Quanto pagou, em kwanzas?', 'numero', true, { min: 1 })}<button class="botao">Partilhar o preço</button><p data-preco aria-live="polite"></p></form></div></section>
    <section class="seccao"><div class="largura"><h2>Todos os bairros</h2><div class="tabela"><table class="bairros"><thead><tr><th>Bairro</th>${TEMAS.map(t => html`<th>${t[2]}</th>`)}<th>1 000 litros de cisterna</th></tr></thead><tbody>${dados.map(linha)}</tbody></table></div></div></section>
    <section class="seccao tom"><div class="largura chama-produtor"><div><h2>É mais do que isto?</h2><p>Cano roto, poste caído, vala entupida ou ravina a crescer: mande a fotografia e o sítio.</p></div><a class="botao" href="/portal-municipe-belas/ocorrencias">Comunicar um problema</a></div></section>`,
    ligar(el) {
      const sel = $('[data-bairro]', el), f = $('form', el), corpo = $('tbody', el);
      const dizerPreco = () => { const b = dados.find(x => x.nome === sel.value); $('[data-preco]', f).innerHTML = b?.preco ? html`${b.nome}: <b>${kz(b.preco)}</b> por 1 000 litros, em ${b.precos === 1 ? '1 resposta' : b.precos + ' respostas'}.` : ''; };
      const redesenhar = ligarPaineis(el, dados, () => { corpo.innerHTML = html`${dados.map(linha)}`; dizerPreco(); });
      corpo.addEventListener('click', e => { const l = e.target.closest('[data-linha]'); if (l && e.target.closest('button')) { sel.value = l.dataset.linha; guardarBairro(sel.value); redesenhar(); $('.bairro-topo', el).scrollIntoView({ block: 'center' }); } });
      aoEnviar(f, async x => { if (!sel.value) { sel.focus(); throw new Error('Escolha primeiro o bairro, no topo da página.'); } const n = await api('POST', '/pulso', { bairro: sel.value, tema: 'agua', estado: 'ok', ...x }); dados[dados.findIndex(b => b.nome === n.nome)] = n; publico(true); f.reset(); redesenhar(); dizer('Preço partilhado. Obrigado.'); });
      tempo().then(t => { if (t) $('[data-tempo]', el).innerHTML = html`${icone(t.icone)} ${t.graus}°. ${t.texto}.`; });
    },
  };
}
