"""Arranca o portal neste computador.  Uso:  python servidor.py [porta]

Num servidor a sério, use o objecto WSGI `application` deste ficheiro atrás de HTTPS.
"""
import os
import sys
from socketserver import ThreadingMixIn
from wsgiref.simple_server import WSGIRequestHandler, WSGIServer, make_server

from app.base import CONFIG, DADOS, preparar
from app.portal import aplicacao as application

preparar()


class Servidor(ThreadingMixIn, WSGIServer):
    daemon_threads = True


class Silencioso(WSGIRequestHandler):
    def log_message(self, *a):
        pass

    def address_string(self):
        return self.client_address[0]


if __name__ == "__main__":
    porta = int(sys.argv[1] if len(sys.argv) > 1 else os.environ.get("PORT", 8080))
    print(f"Portal do Munícipe de {CONFIG['nome']}: http://localhost:{porta}", flush=True)
    print(f"Acessos iniciais em: {DADOS / 'acessos.txt'}", flush=True)
    make_server("127.0.0.1", porta, application, Servidor, Silencioso).serve_forever()
