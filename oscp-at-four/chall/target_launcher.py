"""Bind the review service to the container interface."""
from http.server import ThreadingHTTPServer

import server

ThreadingHTTPServer(("0.0.0.0", server.PORT), server.Handler).serve_forever()
