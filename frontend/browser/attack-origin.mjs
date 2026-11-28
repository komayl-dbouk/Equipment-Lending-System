import http from 'node:http';
http.createServer((_request, response) => {
  response.setHeader('content-type', 'text/html');
  response.end('<!doctype html><title>Isolated security test origin</title><p>Synthetic test origin</p>');
}).listen(14133, '127.0.0.1');
