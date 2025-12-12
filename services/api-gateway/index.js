const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const { createProxyMiddleware } = require('http-proxy-middleware');
const client = require('prom-client');

const app = express();
const PORT = process.env.PORT || 80;

const allowedOrigins = (process.env.ALLOWED_ORIGINS || '*').split(',').map(s => s.trim());
const corsOrigin = allowedOrigins.includes('*') ? '*' : allowedOrigins;

client.collectDefaultMetrics();
const httpHistogram = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'path', 'status'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2, 5],
});

app.use(
  cors({
    origin: corsOrigin,
    credentials: false,
  })
);
app.options('*', cors());
app.use(morgan('dev'));

app.use((req, res, next) => {
  const end = httpHistogram.startTimer({ method: req.method, path: req.path });
  res.on('finish', () => end({ status: res.statusCode }));
  next();
});

const map = {
  '/auth': process.env.TARGET_AUTH || 'http://auth-service:8089',
  '/profiles': process.env.TARGET_PROFILE || 'http://user-profile-service:8081',
  '/policies': process.env.TARGET_POLICY || 'http://policy-service:8082',
  '/documents': process.env.TARGET_DOCUMENT || 'http://document-service:8083',
  '/decision': process.env.TARGET_ORCHESTRATOR || 'http://security-orchestrator:8084',
  '/audit': process.env.TARGET_AUDIT || 'http://audit-service:8085',
};

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'api-gateway' });
});

app.get('/metrics', async (_req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});

const proxyOptions = (target) => ({
  target,
  changeOrigin: true,
  timeout: 30000,
  proxyTimeout: 30000,
  pathRewrite: (_path, req) => req.originalUrl,
  onError(err, req, res) {
    console.error('proxy error', target, err?.message);
    res.status(502).json({ error: 'bad_gateway', detail: err?.message });
  },
});

Object.entries(map).forEach(([path, target]) => {
  app.use(path, createProxyMiddleware(proxyOptions(target)));
});

app.use((req, res, next) => {
  console.warn('gateway unmatched', req.method, req.path);
  next();
});

const authTarget = map['/auth'];
app.use(
  ['/register', '/login'],
  createProxyMiddleware({
    ...proxyOptions(authTarget),
    pathRewrite: { '^/register': '/auth/register', '^/login': '/auth/login' },
  })
);

app.use((req, res) => {
  res.status(404).json({ error: 'not_found', path: req.path });
});

const server = app.listen(PORT, () => {
  console.log(`api-gateway listening on ${PORT}`);
});
server.setTimeout(30000);
