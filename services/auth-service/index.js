const express = require('express');
const cors = require('cors');
const { v4: uuid } = require('uuid');
const bcrypt = require('bcryptjs');
const client = require('prom-client');

const app = express();
const PORT = process.env.PORT || 8089;
const SALT_ROUNDS = 10;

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

const users = new Map();

const createTokens = (userId = 'demo-user') => ({
  access_token: `access-${uuid()}`,
  refresh_token: `refresh-${uuid()}`,
  token_type: 'bearer',
  expires_in: 900,
  user_id: userId,
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'auth-service' });
});

app.post('/auth/register', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    res.status(400).json({ error: 'email_and_password_required' });
    return;
  }
  if (users.has(email)) {
    res.status(409).json({ error: 'email_exists' });
    return;
  }
  if (typeof password !== 'string' || password.length < 6) {
    res.status(400).json({ error: 'weak_password', detail: 'min 6 chars' });
    return;
  }
  const userId = uuid();
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  users.set(email, { id: userId, email, passwordHash });
  res.status(201).json({ user_id: userId, email, ...createTokens(userId) });
});

app.post('/auth/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    res.status(400).json({ error: 'email_and_password_required' });
    return;
  }
  const user = users.get(email);
  if (!user) {
    res.status(401).json({ error: 'invalid_credentials' });
    return;
  }
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) {
    res.status(401).json({ error: 'invalid_credentials' });
    return;
  }
  res.json({ user_id: user.id, email, ...createTokens(user.id) });
});

app.post('/auth/refresh', (req, res) => {
  const userId = req.body?.user_id || 'demo-user';
  res.json({ ...createTokens(userId) });
});

app.post('/auth/logout', (_req, res) => {
  res.status(204).end();
});

const server = app.listen(PORT, () => {
  console.log(`auth-service listening on ${PORT}`);
});
server.setTimeout(30000);
