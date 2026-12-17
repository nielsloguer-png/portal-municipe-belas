// Páginas do munícipe: conta, pedidos, documentos e marcações.
import { html, $, api, estado, publico, daEquipa, dia, diaCurto, diaHora, hoje, kz, etiqueta, icone, campo, aoEnviar, aviso, dizer, encolher, enviarAnexos, ir } from './nucleo.js';
import { naoHa, abertura } from './publico.js';

const destino = q => { const s = q.get('seguir') || ''; return /^\/(?![/\\])/.test(s) ? s : daEquipa() ? '/gestao' : '/conta'; };
export const escolherFicheiros = (rotulo = 'Juntar documentos') => html`<div class="campo"><label for="ficheiros">${rotulo}</label><small>PDF ou fotografias, até 5 MB cada. Pode tirar a fotografia com o telemóvel.</small><input id="ficheiros" type="file" multiple accept="application/pdf,image/jpeg,image/png,image/webp"></div>`;
const entrada = (titulo, texto, form) => html`<section class="acesso"><div class="acesso-foto"><img src="/portal-municipe-belas/img/jovem-remate.webp" alt=""></div><div class="acesso-form"><h1>${titulo}</h1>${texto && html`<p>${texto}</p>`}${form}</div></section>`;

export async function entrar(_, q) {
  return {
    titulo: 'Entrar', semRodape: true,
    corpo: entrada('Entrar', '', html`<form class="formulario">${campo('telefone', 'Telefone', 'tel', true, { auto: 'username' })}${campo('senha', 'Palavra-passe', 'senha', true, { auto: 'current-password' })}<button class="botao">Entrar</button><p>Ainda não tem conta? <a href="/portal-municipe-belas/registar?${q}">Criar conta</a></p><p class="suave pequeno">Esqueceu a palavra-passe? Peça uma nova no balcão de atendimento, com o seu BI.</p></form>`),
    ligar(el) { aoEnviar($('form', el), async d => { estado.eu = await api('POST', '/entrar', d); ir(destino(q)); }); },
  };
}

const campoBairro = v => html`<div class="campo"><label for="c-bairro">Bairro ou localidade</label><input id="c-bairro" name="bairro" list="bairros" value="${v || ''}" required><datalist id="bairros">${estado.municipio.bairros_sugeridos.map(b => html`<option value="${b}">`)}</datalist></div>`;

export async function registar(_, q) {
  return {
    titulo: 'Criar conta', semRodape: true,
    corpo: entrada('Criar conta', 'Com a conta faz pedidos, junta documentos e acompanha as respostas.', html`<form class="formulario">${campo('nome', 'Nome completo', 'texto', true, { auto: 'name' })}${campo('telefone', 'Telefone', 'tel', true, { auto: 'username', ajuda: 'É com este número que vai entrar.' })}${campoBairro()}${campo('bi', 'Número do BI', 'texto', false, { ajuda: 'Sem ele, alguns documentos não podem ser emitidos.' })}${campo('email', 'Email', 'email', false, { auto: 'email' })}${campo('senha', 'Palavra-passe', 'senha', true, { auto: 'new-password', ajuda: 'Pelo menos 8 caracteres.' })}
      <label class="aceito"><input type="checkbox" name="aceito" value="1" required><span>Aceito que a administração use estes dados para tratar dos meus pedidos. <a href="/portal-municipe-belas/privacidade" target="_blank">Ler mais</a></span></label><button class="botao">Criar conta</button><p>Já tem conta? <a href="/portal-municipe-belas/entrar?${q}">Entrar</a></p></form>`),
    ligar(el) { aoEnviar($('form', el), async d => { estado.eu = await api('POST', '/registar', d); ir(destino(q)); }); },
  };
}

export const camposServico = s => s.campos.map(([n, r, t, o, op]) => campo(n, r, t, o, { opcoes: op, min: t === 'numero' ? 0 : t === 'data' ? hoje() : '' }));

export async function servico([id]) {
  const { servicos: ss } = await publico(), s = ss.find(x => x.id === id), eu = estado.eu;
  if (!s) return naoHa();
  const docs = s.documentos.split('\n').filter(Boolean);
  return {
    titulo: s.nome,
    corpo: html`${abertura(s.nome, s.descricao)}<section class="seccao"><div class="largura duas"><div><h2>Fazer o pedido</h2>${eu
      ? html`<form class="formulario">${camposServico(s)}${escolherFicheiros()}<button class="botao">Enviar pedido</button></form>`
      : html`<p>Para fazer o pedido e receber a resposta, precisa de uma conta. Só demora um minuto.</p><div class="accoes"><a class="botao" href="/portal-municipe-belas/registar?seguir=/servico/${s.id}">Criar conta</a><a class="botao sec" href="/portal-municipe-belas/entrar?seguir=/servico/${s.id}">Já tenho conta</a></div>`}</div>
      <aside class="painel"><h2>O que precisa</h2><ul class="visto">${docs.map(d => html`<li>${d}</li>`)}</ul><p class="suave pequeno">Se lhe faltar algum, envie na mesma. A administração diz-lhe como resolver.</p><dl class="ficha"><dt>Taxa</dt><dd>${s.taxa || 'A administração indica o valor na resposta'}</dd>${s.prazo && html`<dt>Prazo</dt><dd>${s.prazo}</dd>`}<dt>Quem trata</dt><dd>${s.area}</dd></dl>${s.categoria === 'Negócios' && html`<p><a href="/portal-municipe-belas/negocios">Calcular a taxa do alvará</a></p>`}<p><a href="/portal-municipe-belas/marcacoes">Prefiro ser atendido no balcão</a></p></aside></div></section>`,
    ligar(el) {
      const f = $('form', el);
      aoEnviar(f, async dados => {
        const { ref } = await api('POST', '/pedidos', { servico: s.id, dados });
        try { await enviarAnexos(ref, $('#ficheiros', f).files); ir('/pedido/' + ref + '?feito=1'); }
        catch (e) { ir('/pedido/' + ref + '?feito=1&falha=' + encodeURIComponent(e.message)); }
      });
    },
  };
}

const PASSOS = { submetido: 'Pedido submetido', em_analise: 'Em análise', pendente: 'Falta algo da sua parte', aprovado: 'Aprovado', concluido: 'Concluído', rejeitado: 'Recusado' };
export const linhaTempo = evs => html`<ol class="tempo">${evs.map(e => html`<li class="t-${e.estado}"><b>${PASSOS[e.estado]}</b><span class="suave pequeno">${diaHora(e.criado)}</span>${e.nota && html`<p>${e.nota}</p>`}</li>`)}</ol>`;

export async function pedido([ref], q) {
  const p = await api('GET', '/pedidos/' + ref), fechado = ['concluido', 'rejeitado'].includes(p.estado);
  if (!p.meu) return { titulo: ref, corpo: '', ligar() { ir('/gestao/pedido/' + ref); } };
  const etapas = ['submetido', 'em_analise', 'aprovado', 'concluido'], onde = p.estado === 'pendente' ? 1 : etapas.indexOf(p.estado);
  return {
    titulo: 'Pedido ' + p.ref,
    corpo: html`${abertura(p.servico, `Pedido ${p.ref}, feito a ${dia(p.criado)}`, p.estado === 'rejeitado' ? etiqueta(p.estado) : html`<ol class="caminho" aria-label="Estado do pedido">${etapas.map((e, i) => html`<li${i <= onde && html` class="feito"`}${i === onde && html` aria-current="step"`}>${['Recebido', p.estado === 'pendente' ? 'Falta algo' : 'Em análise', 'Aprovado', 'Pronto'][i]}</li>`)}</ol>`)}<section class="seccao"><div class="largura">
      ${q.get('feito') && html`<p class="recado bom">Pedido enviado. Pode acompanhar a resposta nesta página.</p>`}${q.get('falha') && html`<p class="recado">Um documento não foi enviado. ${q.get('falha')} Tente juntá-lo de novo em baixo.</p>`}
      ${p.tem_documento && html`<div class="pronto">${icone('selo')}<div><strong>O seu documento está pronto</strong><span>Pode abrir, imprimir e entregar.</span></div><a class="botao claro" href="/portal-municipe-belas/documento/${p.ref}">Abrir documento</a></div>`}
      ${p.pagamentos.filter(g => g.estado !== 'anulado').map(g => html`<div class="guia-pagamento"><div><p>${etiqueta(g.estado)}</p><strong>${kz(g.valor)}</strong><span>${g.descricao}</span></div><div><small>Referência</small><b class="codigo">${g.referencia}</b></div>${g.estado === 'por_pagar' && html`<form class="formulario" data-pagar="${g.id}"><p class="pequeno">${estado.municipio.pagamentos.instrucoes}</p><input type="file" name="f" aria-label="Comprovativo de pagamento" accept="application/pdf,image/jpeg,image/png,image/webp"><button class="botao curto">Enviar comprovativo</button></form>`}</div>`)}
      <div class="duas"><div><h2>O que já aconteceu</h2>${linhaTempo(p.eventos)}</div>
      <div><h2>Dados do pedido</h2><dl class="ficha">${p.respostas.map(([r, v]) => html`<dt>${r}</dt><dd>${v}</dd>`)}${p.responsavel && html`<dt>Quem está a tratar</dt><dd>${p.responsavel}</dd>`}</dl>
        <h2>Documentos enviados</h2>${p.anexos.length ? html`<ul class="visto">${p.anexos.map(a => html`<li><a href="/portal-municipe-belas/api/anexos/${a.id}" target="_blank">${a.nome}</a></li>`)}</ul>` : html`<p class="suave">Ainda não enviou documentos.</p>`}
        ${!fechado && html`<form class="formulario" data-anexar>${escolherFicheiros()}<button class="botao sec">Enviar documentos</button></form>`}</div></div></div></section>`,
    ligar(el) {
      aoEnviar($('[data-anexar]', el), async (_, f) => {
        const fs = $('#ficheiros', f).files;
        if (!fs.length) throw new Error('Escolha primeiro o ficheiro.');
        await enviarAnexos(p.ref, fs); dizer('Documentos enviados.'); ir('/pedido/' + p.ref);
      });
      el.querySelectorAll('[data-pagar]').forEach(g => aoEnviar(g, async () => {
        const f = g.elements.f.files[0];
        if (!f) throw new Error('Escolha primeiro o comprovativo.');
        await api('POST', `/pagamentos/${g.dataset.pagar}/comprovativo?nome=${encodeURIComponent(f.name)}`, await encolher(f));
        dizer('Comprovativo enviado. A administração vai confirmá-lo.'); ir('/pedido/' + p.ref);
      }));
    },
  };
}

/** Documento final, pronto para imprimir em A4. */
export async function documento([ref]) {
  const d = await api('GET', '/documento/' + ref), m = estado.municipio, { qr } = await import('./qr.js');
  const [titulo, ...resto] = d.documento.split('\n\n'), codigoQr = qr(`${location.origin}/portal-municipe-belas/verificar?codigo=${d.codigo}`);
  return {
    titulo: 'Documento ' + ref, semRodape: true,
    corpo: html`<div class="folha-barra nao-imprimir largura"><a href="/portal-municipe-belas/pedido/${ref}">Voltar ao pedido</a><button class="botao" data-imprimir>Imprimir ou guardar em PDF</button></div>
    <article class="folha"><header><img src="/portal-municipe-belas/img/insignia.webp" alt="Insígnia da República de Angola"><p>República de Angola<br>Governo Provincial do ${m.provincia}<br><b>Administração Municipal do ${m.nome}</b></p></header>
      <h1>${titulo}</h1><div class="folha-corpo">${resto.map(t => html`<p>${t}</p>`)}</div>
      <p class="folha-data">${m.nome}, ${dia(d.actualizado)}.</p><div class="assinatura"><i></i><span>O Responsável</span></div>
      <footer><span data-qr></span><div><b>${d.codigo}</b><p>Confirme se este documento é verdadeiro: aponte a câmara ao código ou escreva-o em ${location.host}/portal-municipe-belas/verificar</p><p>Processo ${d.ref}</p></div></footer></article>`,
    ligar(el) { $('[data-qr]', el).innerHTML = codigoQr; $('[data-imprimir]', el).onclick = () => print(); },
  };
}

export async function conta() {
  const [ps, ms, os, ns] = await Promise.all(['/pedidos', '/marcacoes', '/ocorrencias', '/notificacoes'].map(u => api('GET', u)));
  const eu = estado.eu, faltam = ps.filter(p => p.estado === 'pendente' || p.por_pagar);
  estado.porLer = 0;
  return {
    titulo: 'A minha conta',
    corpo: html`${abertura('Olá, ' + eu.nome.split(' ')[0], faltam.length ? 'Há pedidos à sua espera.' : 'Está tudo em dia do seu lado.', html`<div class="accoes"><a class="botao" href="/portal-municipe-belas/servicos">Fazer um pedido</a><a class="botao sec" href="/portal-municipe-belas/marcacoes">Marcar atendimento</a><a class="botao sec" href="/portal-municipe-belas/passe">Passe Jovem</a>${daEquipa() && html`<a class="botao sec" href="/portal-municipe-belas/gestao">Abrir a gestão</a>`}</div>`)}<section class="seccao"><div class="largura">
      ${faltam.map(p => html`<a class="chamada" href="/portal-municipe-belas/pedido/${p.ref}">${icone('alerta')}<span><strong>${p.por_pagar ? 'Tem um pagamento por fazer' : 'Falta algo da sua parte'}</strong>${p.servico}</span>${icone('seta')}</a>`)}
      <div class="duas"><div><h2>Pedidos</h2>${ps.length ? html`<ul class="servicos">${ps.map(p => html`<li><a href="/portal-municipe-belas/pedido/${p.ref}"><div><strong>${p.servico}</strong><span>${p.ref}, ${diaCurto(p.criado)}</span></div>${etiqueta(p.estado)}</a></li>`)}</ul>` : html`<p>Ainda não fez pedidos. <a href="/portal-municipe-belas/servicos">Ver o que pode tratar aqui</a>.</p>`}
      ${os.length > 0 && html`<h2>Problemas comunicados</h2><ul class="simples">${os.map(o => html`<li><span><strong>${o.categoria}</strong><small>${o.local}, ${diaCurto(o.criado)}</small>${o.resposta && html`<small><b>Resposta:</b> ${o.resposta}</small>`}</span>${etiqueta(o.estado)}</li>`)}</ul>`}
      <h2>Marcações</h2>${ms.length ? html`<ul class="simples">${ms.map(m => html`<li><span><strong>${dia(m.data)}, ${m.hora}</strong><small>${m.area}: ${m.assunto}</small></span><button class="ligacao" data-desmarcar="${m.id}">Cancelar</button></li>`)}</ul>` : html`<p class="suave">Não tem marcações.</p>`}</div>
      <aside><h2>Avisos</h2>${ns.length ? html`<ul class="avisos-conta">${ns.slice(0, 12).map(n => html`<li${!n.lida && html` class="novo"`}>${n.url ? html`<a href="${n.url}">${n.texto}</a>` : n.texto}<small>${diaHora(n.criado)}</small></li>`)}</ul>` : html`<p class="suave">Quando houver novidades nos seus pedidos, aparecem aqui.</p>`}
        <details><summary>Os meus dados</summary><form class="formulario" data-perfil>${campo('nome', 'Nome completo', 'texto', true, { valor: eu.nome, auto: 'name' })}${campo('bi', 'Número do BI', 'texto', false, { valor: eu.bi })}${campo('email', 'Email', 'email', false, { valor: eu.email, auto: 'email' })}${campoBairro(eu.bairro)}<button class="botao sec">Guardar</button></form></details>
        <details><summary>Mudar a palavra-passe</summary><form class="formulario" data-senha>${campo('actual', 'Palavra-passe actual', 'senha', true, { auto: 'current-password' })}${campo('nova', 'Palavra-passe nova', 'senha', true, { auto: 'new-password' })}<button class="botao sec">Guardar</button></form></details>
        <p><button class="ligacao" data-sair>Sair da conta</button></p></aside></div></div></section>`,
    ligar(el) {
      aoEnviar($('[data-perfil]', el), async d => { await api('POST', '/perfil', d); Object.assign(eu, d); dizer('Dados guardados.'); });
      aoEnviar($('[data-senha]', el), async (d, f) => { await api('POST', '/senha', d); f.reset(); aviso(f, 'Palavra-passe mudada.', true); });
      el.addEventListener('click', async e => {
        if (e.target.matches('[data-sair]')) return sair();
        const b = e.target.closest('[data-desmarcar]');
        if (b && confirm('Cancelar esta marcação?')) { await api('DELETE', '/marcacoes/' + b.dataset.desmarcar); ir('/conta'); }
      });
    },
  };
}
export async function sair() { await api('POST', '/sair'); estado.eu = null; ir('/'); }

export async function marcacoes() {
  const iso = n => new Date(Date.parse(hoje()) + n * 864e5).toISOString().slice(0, 10);
  return {
    titulo: 'Marcar atendimento',
    corpo: html`${abertura('Marcar atendimento', 'Escolha o dia e a hora e seja atendido sem esperar na fila.')}<section class="seccao"><div class="largura">${estado.eu
      ? html`<form class="formulario">${campo('area', 'Com quem quer falar?', 'opcoes', true, { opcoes: estado.municipio.areas_atendimento })}${campo('data', 'Dia', 'data', true, { min: iso(1), max: iso(60), ajuda: 'De segunda a sexta-feira.' })}<fieldset class="campo"><legend>Hora</legend><div class="opcoes horas" data-horas aria-live="polite"><span class="suave">Escolha primeiro a área e o dia.</span></div></fieldset>${campo('assunto', 'Assunto', 'texto', true)}<button class="botao">Marcar</button></form>`
      : html`<p>Para marcar, entre na sua conta ou crie uma.</p><div class="accoes"><a class="botao" href="/portal-municipe-belas/entrar?seguir=/marcacoes">Entrar</a><a class="botao sec" href="/portal-municipe-belas/registar?seguir=/marcacoes">Criar conta</a></div>`}</div></section>`,
    ligar(el) {
      const f = $('form', el);
      if (!f) return;
      const horas = async () => {
        const { area, data } = f.elements, z = $('[data-horas]', f);
        if (!area.value || !data.value) return;
        try {
          const hs = await api('GET', `/horas?area=${encodeURIComponent(area.value)}&data=${data.value}`);
          z.innerHTML = hs.length ? html`${hs.map(h => html`<label><input type="radio" name="hora" value="${h}" required><span>${h}</span></label>`)}` : 'Já não há horas livres nesse dia.';
        } catch (e) { z.textContent = e.message; }
      };
      f.elements.area.onchange = f.elements.data.onchange = horas;
      aoEnviar(f, async d => { if (!d.hora) throw new Error('Escolha uma hora.'); try { await api('POST', '/marcacoes', d); } catch (e) { horas(); throw e; } dizer('Atendimento marcado.'); ir('/conta'); });
    },
  };
}
