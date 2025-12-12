const express = require('express');
const cors = require('cors');
const { v4: uuid } = require('uuid');
const client = require('prom-client');

const app = express();
const PORT = process.env.PORT || 8085;

client.collectDefaultMetrics();
const httpHistogram = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'path', 'status'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2, 5],
});

app.use(cors());
app.use(express.json({ limit: '2mb' }));

app.use((req, res, next) => {
  const end = httpHistogram.startTimer({ method: req.method, path: req.path });
  res.on('finish', () => end({ status: res.statusCode }));
  next();
});

app.get('/metrics', async (_req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});

const events = new Map();

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'audit-service' });
});

app.post('/audit', (req, res) => {
  const id = uuid();
  const record = {
    id,
    ts: new Date().toISOString(),
    ...req.body,
  };
  events.set(id, record);
  res.status(201).json(record);
});

app.get('/audit', (req, res) => {
  const { decision, service } = req.query;
  let result = Array.from(events.values());
  if (decision) result = result.filter((e) => e.decision === decision);
  if (service) result = result.filter((e) => e.service === service);
  res.json(result);
});

app.get('/audit/:id', (req, res) => {
  const event = events.get(req.params.id);
  if (!event) {
    res.status(404).json({ error: 'not_found' });
    return;
  }
  res.json(event);
});

const server = app.listen(PORT, () => {
  console.log(`audit-service listening on ${PORT}`);
});
server.setTimeout(30000);
