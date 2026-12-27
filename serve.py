"""Arrenca la visualització en un servidor local i mostra'n l'adreça."""

import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(description="Executa la visualització en local.")
    parser.add_argument("--port", type=int, default=8000, help="Port HTTP (per defecte, 8000).")
    args = parser.parse_args()
    if not 0 <= args.port <= 65535:
        parser.error("El port ha d'estar entre 0 i 65535.")

    directory = Path(__file__).resolve().parent / "docs"
    handler = partial(SimpleHTTPRequestHandler, directory=str(directory))
    try:
        server = ThreadingHTTPServer(("127.0.0.1", args.port), handler)
    except OSError as error:
        parser.exit(1, f"No s'ha pogut obrir el port {args.port}. {error}\n")

    with server:
        print("Fes clic a l'enllaç per obrir el web en local.", flush=True)
        print(f"http://localhost:{server.server_port}/", flush=True)
        print("Mantén la terminal oberta. Prem Ctrl+C per aturar el servidor.", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
