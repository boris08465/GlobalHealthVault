const express = require('express');
const cors = require('cors');
const { v4: uuid } = require('uuid');
const client = require('prom-client');

const app = express();
const PORT = process.env.PORT || 8082;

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

let policyVersion = 1;
let updatedAt = new Date().toISOString();

const policies = new Map([
  ['EU', { allowed_storage_zones: ['eu'], export_block: ['us', 'cn'] }],
  ['US', { allowed_storage_zones: ['us', 'eu'], export_block: ['cn'] }],
  ['RU', { allowed_storage_zones: ['ru'], export_block: ['cn', 'us'] }],
]);

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'policy-service' });
});

app.get('/policies/version', (_req, res) => {
  res.json({ version: policyVersion, updated_at: updatedAt });
});

app.get('/policies/:country', (req, res) => {
  const country = req.params.country?.toUpperCase();
  const policy = policies.get(country) || { allowed_storage_zones: [], export_block: [] };
  res.json({ country, ...policy, version: policyVersion });
});

app.put('/policies/:country', (req, res) => {
  const country = req.params.country?.toUpperCase();
  const { allowed_storage_zones = [], export_block = [] } = req.body || {};
  policies.set(country, { allowed_storage_zones, export_block });
  policyVersion += 1;
  updatedAt = new Date().toISOString();
  res.json({ country, allowed_storage_zones, export_block, version: policyVersion });
});

app.post('/policies/validate', (req, res) => {
  const { allowed_storage_zones = [], export_block = [] } = req.body || {};
  const validZones = Array.isArray(allowed_storage_zones);
  const validBlocks = Array.isArray(export_block);
  const ok = validZones && validBlocks;
  if (!ok) {
    res.status(400).json({ valid: false, reason: 'allowed_storage_zones and export_block must be arrays' });
    return;
  }
  res.json({ valid: true });
});

const server = app.listen(PORT, () => {
  console.log(`policy-service listening on ${PORT}`);
});
server.setTimeout(30000);
