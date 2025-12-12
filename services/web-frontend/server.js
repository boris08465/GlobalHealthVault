const path = require('path');
const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');
const morgan = require('morgan');
const client = require('prom-client');

const app = express();
const PORT = process.env.PORT || 3000;
const API_BASE_URL = process.env.API_BASE_URL || 'http://api-gateway';

client.collectDefaultMetrics();
const httpHistogram = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'path', 'status'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2, 5],
});

app.use(morgan('dev'));
app.use((req, res, next) => {
  const end = httpHistogram.startTimer({ method: req.method, path: req.path });
  res.on('finish', () => end({ status: res.statusCode }));
  next();
});
app.use(express.static(path.join(__dirname, 'public')));

app.get('/config.json', (_req, res) => {
  res.json({ apiBaseUrl: API_BASE_URL });
});

app.use(
  '/api',
  createProxyMiddleware({
    target: API_BASE_URL,
    changeOrigin: true,
    pathRewrite: { '^/api': '' },
    logLevel: 'debug',
    onProxyReq(proxyReq, req) {
      console.log('[frontend-proxy] ->', req.method, req.originalUrl, '=>', proxyReq.path);
    },
    onError(err, req, res) {
      console.error('proxy error', err?.message);
      res.status(502).json({ error: 'bad_gateway', detail: err?.message });
    },
  })
);

app.get('/metrics', async (_req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});

const server = app.listen(PORT, () => {
  console.log(`web-frontend listening on ${PORT}, API=${API_BASE_URL}`);
});
server.setTimeout(30000);
