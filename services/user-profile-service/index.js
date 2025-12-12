const express = require('express');
const cors = require('cors');
const { v4: uuid } = require('uuid');
const client = require('prom-client');

const app = express();
const PORT = process.env.PORT || 8081;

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

const profiles = new Map();

const defaultProfile = (userId) => ({
  user_id: userId,
  country_code: 'EU',
  allowed_storage_zones: ['eu'],
  sensitivity_level: 'high',
  consents: ['gdpr_processing'],
  name: '',
  phone: '',
  updated_at: new Date().toISOString(),
});

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'user-profile-service' });
});

app.get('/profiles/:userId', (req, res) => {
  const { userId } = req.params;
  const profile = profiles.get(userId) || defaultProfile(userId);
  profiles.set(userId, profile);
  res.json(profile);
});

app.put('/profiles/:userId', (req, res) => {
  const { userId } = req.params;
  const profile = {
    ...(profiles.get(userId) || defaultProfile(userId)),
    ...req.body,
    user_id: userId,
    updated_at: new Date().toISOString(),
  };
  profiles.set(userId, profile);
  res.json(profile);
});

app.get('/profiles/:userId/jurisdiction', (req, res) => {
  const { userId } = req.params;
  const profile = profiles.get(userId) || defaultProfile(userId);
  profiles.set(userId, profile);
  res.json({
    user_id: userId,
    country_code: profile.country_code,
    allowed_storage_zones: profile.allowed_storage_zones,
  });
});

app.put('/profiles/:userId/consents', (req, res) => {
  const { userId } = req.params;
  const { consents = [] } = req.body || {};
  const profile = profiles.get(userId) || defaultProfile(userId);
  profile.consents = consents;
  profile.updated_at = new Date().toISOString();
  profiles.set(userId, profile);
  res.json(profile);
});

const server = app.listen(PORT, () => {
  console.log(`user-profile-service listening on ${PORT}`);
});
server.setTimeout(30000);
