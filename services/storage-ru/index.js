const express = require('express');
const cors = require('cors');
const { v4: uuid } = require('uuid');
const client = require('prom-client');

const app = express();
const PORT = process.env.PORT || 8091;
const REGION = process.env.REGION || 'ru';

client.collectDefaultMetrics();
const httpHistogram = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'path', 'status'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2, 5],
});

app.use(cors());
app.use(express.json({ limit: '15mb' }));

app.use((req, res, next) => {
  const end = httpHistogram.startTimer({ method: req.method, path: req.path });
  res.on('finish', () => end({ status: res.statusCode }));
  next();
});

app.get('/metrics', async (_req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});

const objects = new Map();

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'storage-ru', region: REGION });
});

app.put('/objects', (req, res) => {
  const id = uuid();
  const { name = 'file', content = '', type = 'application/octet-stream' } = req.body || {};
  const record = {
    id,
    name,
    type,
    size: Buffer.byteLength(content, 'utf8'),
    region: REGION,
    created_at: new Date().toISOString(),
  };
  objects.set(id, record);
  res.status(201).json(record);
});

app.get('/objects/:id', (req, res) => {
  const obj = objects.get(req.params.id);
  if (!obj) {
    res.status(404).json({ error: 'not_found' });
    return;
  }
  res.json(obj);
});

app.delete('/objects/:id', (req, res) => {
  const existed = objects.delete(req.params.id);
  res.status(existed ? 204 : 404).end();
});

const server = app.listen(PORT, () => {
  console.log(`storage-ru listening on ${PORT} region=${REGION}`);
});
server.setTimeout(30000);
