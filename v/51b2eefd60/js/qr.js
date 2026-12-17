// Código QR em SVG, sem bibliotecas. Modo de bytes, correcção M, versões 1 a 6 (até 106 caracteres).
const POR_VERSAO = [null, [16, 10, 1], [28, 16, 1], [44, 26, 1], [64, 18, 2], [86, 24, 2], [108, 16, 4]]; // dados, correcção por bloco, blocos

const EXP = [], LOG = [];
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x > 255) x ^= 0x11d; }
const vezes = (a, b) => a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0;

function correccao(dados, n) {
  let g = [1];
  for (let i = 0; i < n; i++) {
    const r = Array(g.length + 1).fill(0);
    g.forEach((c, j) => { r[j] ^= c; r[j + 1] ^= vezes(c, EXP[i]); });
    g = r;
  }
  const r = [...dados, ...Array(n).fill(0)];
  for (let i = 0; i < dados.length; i++) { const c = r[i]; if (c) g.forEach((v, j) => { r[i + j] ^= vezes(v, c); }); }
  return r.slice(dados.length);
}

function palavras(bytes, [total, ec, blocos]) {
  const bits = [0, 1, 0, 0];
  const por = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push(v >> i & 1); };
  por(bytes.length, 8);
  bytes.forEach(b => por(b, 8));
  for (let i = 0; i < 4 && bits.length < total * 8; i++) bits.push(0);
  while (bits.length % 8) bits.push(0);
  const d = [];
  for (let i = 0; i < bits.length; i += 8) d.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let i = 0; d.length < total; i++) d.push(i % 2 ? 17 : 236);
  // Os blocos mais pequenos vêm primeiro.
  const base = Math.floor(total / blocos), grandes = total % blocos, partes = [];
  for (let b = 0, i = 0; b < blocos; b++) { const n = base + (b >= blocos - grandes ? 1 : 0); partes.push(d.slice(i, i + n)); i += n; }
  const ecs = partes.map(p => correccao(p, ec)), saida = [];
  for (let i = 0; i <= base; i++) partes.forEach(p => i < p.length && saida.push(p[i]));
  for (let i = 0; i < ec; i++) ecs.forEach(e => saida.push(e[i]));
  return saida;
}

export function matriz(texto) {
  const bytes = [...new TextEncoder().encode(texto)];
  const v = POR_VERSAO.findIndex((x, i) => i && bytes.length + 2 <= x[0]);
  if (v < 1) throw new Error('Texto demasiado longo para o código QR.');
  const n = 17 + 4 * v, m = Array.from({ length: n }, () => Array(n).fill(null)), fixo = Array.from({ length: n }, () => Array(n).fill(false));
  const por = (y, x, c) => { if (y >= 0 && x >= 0 && y < n && x < n) { m[y][x] = c ? 1 : 0; fixo[y][x] = true; } };
  const canto = (y, x) => { for (let i = -1; i < 8; i++) for (let j = -1; j < 8; j++) { const d = Math.max(Math.abs(i - 3), Math.abs(j - 3)); por(y + i, x + j, d !== 2 && d < 4); } };
  canto(0, 0); canto(0, n - 7); canto(n - 7, 0);
  for (let i = 8; i < n - 8; i++) { por(6, i, i % 2 === 0); por(i, 6, i % 2 === 0); }
  if (v > 1) for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) por(n - 7 + i, n - 7 + j, Math.max(Math.abs(i), Math.abs(j)) !== 1);
  const f = 0x5412; // formato fixo: correcção M com a máscara 0
  for (let i = 0; i < 15; i++) {
    const b = f >> i & 1;
    if (i < 6) por(i, 8, b); else if (i < 8) por(i + 1, 8, b); else por(n - 15 + i, 8, b);
    if (i < 8) por(8, n - 1 - i, b); else if (i < 9) por(8, 7, b); else por(8, 14 - i, b);
  }
  por(n - 8, 8, 1);
  const bits = palavras(bytes, POR_VERSAO[v]).flatMap(b => Array.from({ length: 8 }, (_, i) => b >> (7 - i) & 1));
  let k = 0, sobe = true;
  for (let x = n - 1; x > 0; x -= 2) {
    if (x === 6) x--;
    for (let i = 0; i < n; i++) {
      const y = sobe ? n - 1 - i : i;
      for (const c of [x, x - 1]) if (!fixo[y][c]) { m[y][c] = (bits[k] || 0) ^ ((y + c) % 2 === 0 ? 1 : 0); k++; }
    }
    sobe = !sobe;
  }
  return m;
}

export function qr(texto) {
  const m = matriz(texto), n = m.length + 8;
  const d = m.flatMap((l, y) => l.map((c, x) => c ? `M${x + 4} ${y + 4}h1v1h-1z` : '')).join('');
  return `<svg class="qr" viewBox="0 0 ${n} ${n}" role="img" aria-label="Código QR de verificação" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path d="${d}"/></svg>`;
}
