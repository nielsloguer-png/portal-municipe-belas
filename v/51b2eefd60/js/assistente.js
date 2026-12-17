// Assistente virtual: janela de conversa, perguntas por voz e respostas lidas em voz alta.
import { html, $, api, icone } from './nucleo.js';

let contexto = null;
const Fala = window.SpeechRecognition || window.webkitSpeechRecognition;
const SUGESTOES = ['Quero abrir uma loja', 'Que papéis levo para o atestado?', 'Como peço o Passe Jovem?', 'Há água no meu bairro?', 'Quando é o próximo feriado?'];

function ler(t) {
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(t.replace(/•/g, ',')), vozes = speechSynthesis.getVoices();
  u.lang = 'pt-PT';
  u.voice = vozes.find(v => v.lang === 'pt-PT') || vozes.find(v => v.lang.startsWith('pt')) || null;
  speechSynthesis.speak(u);
}

export function assistente(el) {
  el.innerHTML = html`<button class="ajuda-abrir">${icone('conversa')}<span>Precisa de ajuda?</span></button>
    <section class="ajuda-painel" hidden aria-label="Assistente virtual"><header><img src="/portal-municipe-belas/img/icone-64.png" alt=""><h2>Assistente do munícipe</h2><button type="button" aria-label="Fechar">${icone('fechar')}</button></header>
    <div class="conversa" aria-live="polite"><div class="fala">Olá! Pergunte como perguntaria no balcão. Digo-lhe que papéis levar, quanto paga e onde fazer o pedido.</div><div class="sugestoes">${SUGESTOES.map(s => html`<button type="button" data-sugestao>${s}</button>`)}</div></div>
    <form><label class="saltar" for="pergunta">A sua pergunta</label><input id="pergunta" name="pergunta" maxlength="500" autocomplete="off" required placeholder="Escreva a sua pergunta">${Fala && html`<button type="button" class="voz" aria-pressed="false" aria-label="Perguntar por voz">${icone('microfone')}</button>`}<button aria-label="Enviar">${icone('seta')}</button></form></section>`;
  const abrir = $('.ajuda-abrir', el), painel = $('.ajuda-painel', el), form = $('form', el), conversa = $('.conversa', el);
  const fechar = foco => { painel.hidden = true; abrir.hidden = false; if (foco) abrir.focus(); };
  const perguntar = async q => {
    form.elements.pergunta.value = '';
    $('.sugestoes', conversa)?.remove();
    conversa.insertAdjacentHTML('beforeend', html`<div class="fala minha">${q}</div><div class="fala a-pensar"><i></i><i></i><i></i></div>`);
    const b = conversa.lastElementChild;
    conversa.scrollTop = conversa.scrollHeight;
    try {
      const r = await api('POST', '/assistente', { pergunta: q, contexto });
      contexto = r.contexto || contexto;
      b.innerHTML = html`${r.texto}<div class="accoes">${r.accoes.map((a, i) => html`<a class="botao curto${i ? ' sec' : ''}" href="${a.url}">${a.rotulo}</a>`)}${'speechSynthesis' in window && html`<button type="button" class="ouvir" data-ler aria-label="Ouvir a resposta">${icone('som')}</button>`}</div>`;
      const l = $('[data-ler]', b);
      if (l) l.onclick = () => ler(r.texto);
    } catch (e) { b.textContent = e.message; }
    b.classList.remove('a-pensar');
    b.previousElementSibling.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };
  form.onsubmit = e => { e.preventDefault(); const q = form.elements.pergunta.value.trim(); if (q) perguntar(q); };
  abrir.onclick = () => { painel.hidden = false; abrir.hidden = true; $('input', painel).focus(); };
  $('header button', painel).onclick = () => fechar(true);
  painel.addEventListener('keydown', e => { if (e.key === 'Escape') fechar(true); });
  painel.addEventListener('click', e => {
    const s = e.target.closest('[data-sugestao]');
    if (s) perguntar(s.textContent);
    if (e.target.closest('a') && innerWidth < 800) fechar();
  });
  const voz = $('.voz', form);
  if (voz) voz.onclick = () => {
    const f = new Fala();
    f.lang = 'pt-PT';
    voz.setAttribute('aria-pressed', 'true');
    f.onresult = e => perguntar(e.results[0][0].transcript);
    f.onerror = () => { form.elements.pergunta.placeholder = 'Não ouvi bem. Escreva a pergunta'; };
    f.onend = () => voz.setAttribute('aria-pressed', 'false');
    f.start();
  };
}
