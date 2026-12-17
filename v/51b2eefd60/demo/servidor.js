// O servidor do portal (Python e SQLite) a correr dentro do navegador, para a demonstração funcionar sem servidor.
const PY = 'https://cdn.jsdelivr.net/pyodide/v0.29.5/full/';
const PASTA = '/dados-51b2eefd60';
let pronto, tratar, fs;

const gravar = ler => new Promise((ok, mal) => fs.syncfs(ler, e => e ? mal(e) : ok()));
async function arrancar() {
  importScripts(PY + 'pyodide.js');
  const [py, pacote] = await Promise.all([
    loadPyodide({ indexURL: PY }).then(async p => { await p.loadPackage('sqlite3'); return p; }),
    fetch('servidor.zip').then(r => { if (!r.ok) throw new Error('servidor.zip'); return r.arrayBuffer(); }),
  ]);
  fs = py.FS;
  py.unpackArchive(pacote, 'zip', { extractDir: '/portal' });
  fs.mkdir(PASTA);
  // O que a pessoa fizer fica guardado só neste navegador.
  try { fs.mount(fs.filesystems.IDBFS, {}, PASTA); await gravar(true); } catch (e) { console.warn('Sem memória neste navegador:', e); }
  py.globals.set('PASTA', PASTA);
  tratar = py.runPython(`
import io, json, os, sys
os.environ["PORTAL_DADOS"] = PASTA
sys.path.insert(0, "/portal")
from app import base
# Aqui só há contas de exemplo: dispensa-se a cifra do portal verdadeiro, que obrigava a descarregar mais uma biblioteca.
base.cifrar = lambda s: "demo$" + base.resumo_chave(s)
base.confere = lambda s, g: g == base.cifrar(s)
from app.base import cifrar, ligar, preparar
from app.portal import aplicacao
preparar()
_con = ligar()
if not os.path.exists(PASTA + "/demo"):
    _con.execute("UPDATE utilizadores SET senha=? WHERE telefone IN ('900000001','900000002','900000003')", (cifrar("demonstracao"),))
    _con.commit()
    open(PASTA + "/demo", "w").close()
_con.close()
_bolacha = PASTA + "/sessao"

def tratar(metodo, caminho, consulta, corpo, portal):
    dados = corpo.to_bytes() if corpo is not None else b""
    env = {"REQUEST_METHOD": metodo, "PATH_INFO": caminho.encode().decode("latin-1"), "QUERY_STRING": consulta, "REMOTE_ADDR": "demo",
           "CONTENT_LENGTH": str(len(dados)), "wsgi.input": io.BytesIO(dados),
           "HTTP_COOKIE": open(_bolacha).read() if os.path.exists(_bolacha) else ""}
    if portal:
        env["HTTP_X_PORTAL"] = "1"
    r = {}
    def responder(estado, cabecalhos):
        r["estado"], r["cab"] = int(estado[:3]), [c for c in cabecalhos if c[0] != "Set-Cookie"]
        for k, v in cabecalhos:
            if k == "Set-Cookie":
                with open(_bolacha, "w") as f:
                    f.write(v.split(";")[0])
    saida = b"".join(aplicacao(env, responder))
    return json.dumps(r), saida
tratar`);
  await gravar(false).catch(() => {});
}

onmessage = async ({ data: { n, metodo, caminho, consulta, corpo } }) => {
  try {
    await (pronto ||= arrancar());
    if (!metodo) return postMessage({ n, estado: 200 });
    const r = tratar(metodo, caminho, consulta, corpo ? new Uint8Array(corpo) : undefined, true);
    const [cab, saida] = [JSON.parse(r.get(0)), r.get(1)], b = saida.toJs(); saida.destroy(); r.destroy();
    if (metodo !== 'GET') gravar(false).catch(() => {});
    postMessage({ n, estado: cab.estado, cab: cab.cab, corpo: b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) });
  } catch (e) { pronto = tratar ? pronto : null; console.error(e); postMessage({ n, falha: String(e) }); }
};
