// Versão de demonstração: aviso permanente, entrada com um toque e ligação ao servidor que corre no navegador.
(() => {
  const B = '/portal-municipe-belas', V = B + '/v/51b2eefd60', MARCA = 'demo-51b2eefd60', ler = k => { try { return localStorage[k]; } catch { return null; } };
  let obra, n = 0, activo = !!ler(MARCA), aberto = false; const espera = new Map();

  const mostrarEspera = v => { let e = document.querySelector('#demo-espera'); if (!e && v) { e = document.createElement('div'); e.id = 'demo-espera'; e.setAttribute('role', 'status'); e.innerHTML = '<span><i></i>A preparar a demonstração. Só demora da primeira vez.</span>'; document.body.append(e); } if (e) e.hidden = !v; };
  function pedir(m, passagem = []) {
    if (!obra) { obra = new Worker(V + '/demo/servidor.js'); obra.onmessage = ({ data }) => { espera.get(data.n)?.(data); espera.delete(data.n); }; obra.onerror = e => { console.error(e); espera.forEach(f => f({ falha: 1 })); espera.clear(); obra = null; }; }
    return new Promise(ok => { espera.set(++n, ok); obra.postMessage({ n, ...m }, passagem); });
  }
  const preparar = () => pedir({}).then(r => { if (!r.falha) aberto = true; return r; });

  window.demoPedir = async (url, op = {}) => {
    const u = new URL(url, location.origin), caminho = u.pathname.startsWith(B + '/') ? u.pathname.slice(B.length) : u.pathname, metodo = op.method || 'GET';
    // Quem só visita não precisa de descarregar o servidor: as páginas públicas já vêm prontas.
    if (!activo && metodo === 'GET' && (caminho === '/api/inicio' || caminho === '/api/publico')) return fetch(`${V}/demo${caminho.slice(4)}.json`);
    activo = true; try { localStorage[MARCA] = 1; } catch { /* janela privada */ }
    const t = aberto ? 0 : setTimeout(() => mostrarEspera(true), 250);
    const corpo = op.body instanceof Blob ? await op.body.arrayBuffer() : op.body ? new TextEncoder().encode(op.body).buffer : null;
    const r = await pedir({ metodo, caminho, consulta: u.search.slice(1), corpo }, corpo ? [corpo] : []);
    clearTimeout(t); mostrarEspera(false);
    if (r.falha) throw new Error('A demonstração precisa de internet para abrir esta parte. Tente de novo.');
    aberto = true;
    return new Response([204, 304].includes(r.estado) ? null : r.corpo, { status: r.estado, headers: r.cab });
  };

  // Ficheiros que num servidor teriam endereço próprio: anexos, exportações e fotografias enviadas.
  const local = u => { try { const p = new URL(u, location.href); return p.origin === location.origin && /^\/(api|fotos)\//.test(p.pathname.slice(B.length)) && p.pathname.startsWith(B); } catch { return false; } };
  addEventListener('click', async e => {
    const a = e.target.closest?.('a[href]'); if (!a || !local(a.href)) return;
    e.preventDefault();
    const j = a.hasAttribute('download') ? null : open('', '_blank');
    try {
      const r = await demoPedir(a.href); if (!r.ok) throw new Error((await r.json()).erro);
      const nome = /filename="?([^";]+)/.exec(r.headers.get('Content-Disposition') || '')?.[1], u = URL.createObjectURL(await r.blob());
      if (j) j.location = u; else Object.assign(document.createElement('a'), { href: u, download: nome || 'ficheiro' }).click();
    } catch (err) { j?.close(); alert(err.message); }
  }, true);
  const fotos = new Map(), trocar = i => {
    const s = i.getAttribute('src'); if (!s || !local(s)) return;
    i.removeAttribute('src');
    if (!fotos.has(s)) fotos.set(s, demoPedir(s).then(r => r.ok ? r.blob() : null).then(b => b && URL.createObjectURL(b)).catch(() => null));
    fotos.get(s).then(u => { if (u) i.src = u; });
  };
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(x => { if (x.nodeType === 1) { if (x.tagName === 'IMG') trocar(x); x.querySelectorAll('img').forEach(trocar); } }))).observe(document.documentElement, { childList: true, subtree: true });

  // Páginas onde o servidor vai ser preciso: começa-se já a prepará-lo.
  const adiantar = () => { if (!aberto && !obra && /^\/(entrar|registar|ocorrencias|marcacoes|verificar|participar|bairro|passe|jovem|talentos|espacos|voluntariado|servico\/)/.test(location.pathname.slice(B.length))) preparar(); };
  addEventListener('navegar', adiantar); adiantar();
  // No computador, adianta-se em segundo plano. No telemóvel só quando for preciso, para poupar dados (são cerca de 6 MB).
  if (innerWidth > 900 && !navigator.connection?.saveData) addEventListener('load', () => setTimeout(() => { if (!obra) preparar(); }, 3500));

  const entrarComo = async (tel, para) => {
    const c = await import(V + '/js/nucleo.js');
    try {
      if (tel) await c.api('POST', '/entrar', { telefone: tel, senha: 'demonstracao' }); else await c.api('POST', '/sair');
      const d = await c.api('GET', '/inicio'); Object.assign(c.estado, { eu: d.eu, porLer: d.por_ler }); c.publico(true); c.ir(para);
    } catch (e) { c.dizer(e.message); }
  };
  const faixa = document.createElement('aside'); faixa.id = 'demo'; faixa.setAttribute('aria-label', 'Aviso de demonstração');
  faixa.innerHTML = `<p><b>Proposta em demonstração.</b> <span>Não é o site oficial.</span></p>
    <details><summary>Experimentar</summary><div><strong>Entrar com um toque</strong>
      <button type="button" data-como="900000003" data-para="/conta"><b>Morador</b>Pedidos, marcações, Passe Jovem</button>
      <button type="button" data-como="900000002" data-para="/gestao"><b>Técnico</b>Trata os pedidos e as ocorrências</button>
      <button type="button" data-como="900000001" data-para="/gestao"><b>Administrador</b>Vê e decide tudo</button>
      <button type="button" data-como="" data-para="/"><b>Visitante</b>Sair da conta</button>
      <p>Pedidos, pessoas de apelido «Exemplo», talentos e respostas dos bairros são inventados. O que escrever fica só neste aparelho e ninguém o recebe. Para pedidos verdadeiros, dirija-se à Administração Municipal.</p>
      <button type="button" class="demo-limpar" data-limpar>Recomeçar a demonstração</button></div></details>`;
  faixa.addEventListener('click', e => {
    const b = e.target.closest('[data-como]');
    if (b) { faixa.querySelector('details').open = false; entrarComo(b.dataset.como, b.dataset.para); }
    if (e.target.closest('[data-limpar]') && confirm('Apagar o que fez nesta demonstração, neste aparelho?')) {
      obra?.terminate(); try { localStorage.removeItem(MARCA); } catch { /* nada guardado */ }
      const p = indexedDB.deleteDatabase('/dados-51b2eefd60'); p.onsuccess = p.onerror = p.onblocked = () => { location.href = B + '/'; };
    }
  });
  document.addEventListener('click', e => { if (!faixa.contains(e.target)) faixa.querySelector('details').open = false; });
  faixa.querySelector('details').addEventListener('toggle', e => { if (e.target.open && !aberto && !obra) preparar(); });
  document.body.prepend(faixa);
})();
