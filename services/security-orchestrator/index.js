const express = require('express');
const cors = require('cors');
const axios = require('axios');
const { v4: uuid } = require('uuid');
const client = require('prom-client');

const app = express();
const PORT = process.env.PORT || 8084;
const DEFAULT_REDIRECT_ZONE = process.env.DEFAULT_REDIRECT_ZONE || 'eu';
const AUDIT_URL = process.env.AUDIT_URL;

axios.defaults.timeout = 30000;

client.collectDefaultMetrics();
const httpHistogram = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'path', 'status'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2, 5],
});
const decisionAllow = new client.Counter({
  name: 'security_decisions_allow_total',
  help: 'Count of allowed decisions',
});
const decisionDeny = new client.Counter({
  name: 'security_decisions_deny_total',
  help: 'Count of denied decisions',
});
const decisionRedirect = new client.Counter({
  name: 'security_decisions_redirect_total',
  help: 'Count of redirect decisions',
});
const policyViolation = new client.Counter({
  name: 'policy_violation_total',
  help: 'Count of policy violations',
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

const localPolicies = {
  EU: { allowed_storage_zones: ['eu'], export_block: ['us', 'cn'], version: 1 },
  US: { allowed_storage_zones: ['us', 'eu'], export_block: ['cn'], version: 1 },
  RU: { allowed_storage_zones: ['ru'], export_block: ['cn', 'us'], version: 1 },
};

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'security-orchestrator' });
});

const sendAudit = async (event) => {
  if (!AUDIT_URL) return;
  try {
    await axios.post(`${AUDIT_URL}/audit`, event);
  } catch (err) {
    console.warn('audit send failed', err.message);
  }
};

app.post('/decision', async (req, res) => {
  const {
    user_country = 'EU',
    target_zone,
    doc_type = 'generic',
    sensitivity = 'high',
    storage_preference,
  } = req.body || {};

  const country = String(user_country).toUpperCase();
  const policy = localPolicies[country] || { allowed_storage_zones: [], export_block: [] };
  const allowed = (policy.allowed_storage_zones || []).map((z) => z.toLowerCase());
  const blocked = (policy.export_block || []).map((z) => z.toLowerCase());
  const desiredZone = (target_zone || storage_preference || allowed[0] || DEFAULT_REDIRECT_ZONE).toLowerCase();

  let decision = 'deny';
  let route = null;

  if (blocked.includes(desiredZone)) {
    decision = 'deny';
    route = null;
  } else if (allowed.includes(desiredZone)) {
    decision = 'allow';
    route = desiredZone;
  } else if (allowed.length > 0) {
    const candidate = allowed.find((z) => !blocked.includes(z));
    if (candidate) {
      decision = 'redirect';
      route = candidate;
    } else {
      decision = 'deny';
      route = null;
    }
  } else {
    decision = 'deny';
    route = null;
  }

  const response = {
    decision,
    target_zone: route,
    policy_version: policy.version || 1,
    reason: decision === 'deny' ? 'policy_restriction' : undefined,
    doc_type,
    sensitivity,
    request_id: uuid(),
  };

  await sendAudit({
    service: 'security-orchestrator',
    decision,
    target_zone: route,
    policy_version: response.policy_version,
    trace_id: response.request_id,
    user_country: country,
    doc_type,
    sensitivity,
  });

  res.json(response);

  if (decision === 'allow') decisionAllow.inc();
  if (decision === 'deny') {
    decisionDeny.inc();
    if (response.reason === 'policy_restriction') policyViolation.inc();
  }
  if (decision === 'redirect') decisionRedirect.inc();
});

const server = app.listen(PORT, () => {
  console.log(`security-orchestrator listening on ${PORT}`);
});
server.setTimeout(30000);
