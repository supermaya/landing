const fs = require('fs');
const http = require('http');
const path = require('path');

const publicRoot = path.resolve(__dirname, '..', 'public');
const port = Number(process.env.PORT) || 3000;
const host = '127.0.0.1';

const contentTypes = {
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
};

function sendFile(filePath, response) {
  const contentType = contentTypes[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
  response.writeHead(200, {
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    'Content-Type': contentType,
  });
  fs.createReadStream(filePath)
    .on('error', () => {
      if (!response.headersSent) response.writeHead(500);
      response.end('Internal server error');
    })
    .pipe(response);
}

const server = http.createServer((request, response) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, `http://${host}:${port}`).pathname);
  } catch {
    response.writeHead(400);
    response.end('Bad request');
    return;
  }

  const requestedPath = path.resolve(publicRoot, `.${pathname}`);
  if (requestedPath !== publicRoot && !requestedPath.startsWith(`${publicRoot}${path.sep}`)) {
    response.writeHead(403);
    response.end('Forbidden');
    return;
  }

  const candidates = pathname.endsWith('/')
    ? [path.join(requestedPath, 'index.html')]
    : [requestedPath, ...(path.extname(requestedPath) ? [] : [`${requestedPath}.html`])];

  function serveCandidate(index) {
    if (index >= candidates.length) {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Not found');
      return;
    }

    const filePath = candidates[index];
    fs.stat(filePath, (error, stats) => {
      if (!error && stats.isFile()) {
        sendFile(filePath, response);
        return;
      }
      if (!error && stats.isDirectory()) {
        candidates.splice(index + 1, 0, path.join(filePath, 'index.html'));
      }
      serveCandidate(index + 1);
    });
  }

  serveCandidate(0);
});

server.listen(port, host, () => {
  console.log(`Landing development server: http://localhost:${port}`);
  console.log(`Serving: ${publicRoot}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
