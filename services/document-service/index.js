const express = require('express');
const cors = require('cors');
const axios = require('axios');
const { v4: uuid } = require('uuid');
const client = require('prom-client');

const app = express();
const PORT = process.env.PORT || 8083;
const ORCHESTRATOR_URL = process.env.ORCHESTRATOR_URL || 'http://localhost:8084';

axios.defaults.timeout = 30000;

client.collectDefaultMetrics();
const httpHistogram = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'path', 'status'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2, 5],
});

app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.use((req, res, next) => {
  const end = httpHistogram.startTimer({ method: req.method, path: req.path });
  res.on('finish', () => end({ status: res.statusCode }));
  next();
});

app.get('/metrics', async (_req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});

const documents = new Map();

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'document-service' });
});

app.get('/documents', (_req, res) => {
  res.json(Array.from(documents.values()));
});

app.get('/documents/:id', (req, res) => {
  const doc = documents.get(req.params.id);
  if (!doc) {
    res.status(404).json({ error: 'not_found' });
    return;
  }
  res.json(doc);
});

app.post('/documents', async (req, res) => {
  const {
    name = 'document',
    type = 'pdf',
    size = 0,
    user_id = 'demo-user',
    user_country = 'EU',
    target_zone = undefined,
  } = req.body || {};

  let decision = { decision: 'allow', target_zone: target_zone || 'eu', policy_version: 1 };
  try {
    const result = await axios.post(
      `${ORCHESTRATOR_URL}/decision`,
      { user_country, target_zone: target_zone || 'eu', doc_type: type, sensitivity: 'high' },
      { timeout: 30000 }
    );
    decision = result.data;
  } catch (err) {
    console.warn('orchestrator unavailable, default allow', err.message);
  }

  const id = uuid();
  const record = {
    id,
    name,
    type,
    size,
    user_id,
    storage_zone: decision.target_zone,
    decision: decision.decision,
    created_at: new Date().toISOString(),
    policy_version: decision.policy_version,
  };
  documents.set(id, record);
  res.status(201).json(record);
});

app.delete('/documents/:id', (req, res) => {
  const existed = documents.delete(req.params.id);
  res.status(existed ? 204 : 404).end();
});

const server = app.listen(PORT, () => {
  console.log(`document-service listening on ${PORT}`);
});
server.setTimeout(30000);
