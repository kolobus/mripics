/**
 * MRI.pics Share Worker — zero-knowledge DICOM study sharing.
 *
 * Stateless. No KV, no DB. Only R2 for encrypted blob storage.
 * All data encrypted client-side — worker never sees encryption keys.
 *
 * Endpoints:
 *   POST   /api/share          → pre-signed PUT URL (upload)
 *   GET    /api/share/:id      → pre-signed GET URL (download)
 *   DELETE /api/share/:id      → delete study (requires deleteSecret)
 */

// ─── Types ──────────────────────────────────────────────────────

interface Env {
  BUCKET: R2Bucket;
  TURNSTILE_SECRET: string;
  ALLOWED_ORIGINS: string;
  MAX_UPLOAD_BYTES: string;
  PRESIGNED_PUT_TTL: string;
  PRESIGNED_GET_TTL: string;
  R2_ACCOUNT_ID: string;
  R2_ACCESS_KEY_ID: string;
  R2_SECRET_ACCESS_KEY: string;
  R2_BUCKET_NAME: string;
}

// ─── Entry point ────────────────────────────────────────────────

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const method = request.method;
    const allowedOrigins = env.ALLOWED_ORIGINS.split(',');
    const reqOrigin = request.headers.get('Origin') || '';
    const origin = allowedOrigins.includes(reqOrigin) ? reqOrigin : allowedOrigins[0];

    // CORS preflight
    if (method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors(origin) });
    }

    // Origin check
    if (reqOrigin && !allowedOrigins.includes(reqOrigin)) {
      return json(403, { error: 'Forbidden origin' }, origin);
    }

    try {
      // POST /api/share — upload session
      if (method === 'POST' && url.pathname === '/api/share') {
        return await handleUpload(request, env, origin);
      }

      // Match /api/share/:id (12 chars)
      const match = url.pathname.match(/^\/api\/share\/([a-zA-Z0-9_-]{12})$/);
      if (!match) return json(404, { error: 'Not found' }, origin);

      const studyId = match[1];

      // GET — download URL
      if (method === 'GET') {
        return await handleDownload(studyId, env, origin);
      }

      // DELETE — delete study
      if (method === 'DELETE') {
        return await handleDelete(request, studyId, env, origin);
      }

      return json(405, { error: 'Method not allowed' }, origin);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Internal error';
      return json(500, { error: msg }, origin);
    }
  },
};

// ─── Handlers ───────────────────────────────────────────────────

async function handleUpload(request: Request, env: Env, origin: string): Promise<Response> {
  const body = await request.json<{
    turnstileToken?: string;
    sizeBytes?: number;
    deleteHash?: string;
  }>();

  // Validate
  if (!body.turnstileToken) return json(400, { error: 'Missing turnstileToken' }, origin);
  if (!body.sizeBytes || body.sizeBytes <= 0) return json(400, { error: 'Invalid sizeBytes' }, origin);
  if (body.sizeBytes > parseInt(env.MAX_UPLOAD_BYTES)) return json(400, { error: 'File too large (max 2 GB)' }, origin);
  if (!body.deleteHash || !/^[a-f0-9]{64}$/.test(body.deleteHash)) return json(400, { error: 'Invalid deleteHash' }, origin);

  // Turnstile
  const ip = request.headers.get('CF-Connecting-IP');
  if (!await verifyTurnstile(body.turnstileToken, env.TURNSTILE_SECRET, ip)) {
    return json(403, { error: 'Bot check failed' }, origin);
  }

  // Generate ID & pre-signed PUT
  const studyId = nanoid();
  const ttl = parseInt(env.PRESIGNED_PUT_TTL);
  const uploadUrl = await presign(env, `${studyId}.enc`, 'PUT', ttl, {
    'x-amz-meta-deletehash': body.deleteHash,
  });

  return json(200, { studyId, uploadUrl, expiresIn: ttl }, origin);
}

async function handleDownload(studyId: string, env: Env, origin: string): Promise<Response> {

  // Check existence
  const head = await env.BUCKET.head(`${studyId}.enc`);
  if (!head) return json(404, { error: 'Study not found' }, origin);

  // Pre-signed GET
  const ttl = parseInt(env.PRESIGNED_GET_TTL);
  const downloadUrl = await presign(env, `${studyId}.enc`, 'GET', ttl);

  return json(200, { downloadUrl, expiresIn: ttl }, origin);
}

async function handleDelete(request: Request, studyId: string, env: Env, origin: string): Promise<Response> {
  const body = await request.json<{ deleteSecret?: string }>();

  if (!body.deleteSecret) return json(400, { error: 'Missing deleteSecret' }, origin);

  // Read metadata
  const head = await env.BUCKET.head(`${studyId}.enc`);
  if (!head) return json(404, { error: 'Study not found' }, origin);

  const storedHash = head.customMetadata?.deletehash;
  if (!storedHash) return json(500, { error: 'Missing delete metadata' }, origin);

  // Verify: SHA-256(decoded secret bytes) must match stored hash
  const secretBytes = base64urlToBytes(body.deleteSecret);
  const providedHash = await sha256bytes(secretBytes);
  if (providedHash !== storedHash) return json(403, { error: 'Invalid delete secret' }, origin);

  await env.BUCKET.delete(`${studyId}.enc`);
  return new Response(null, { status: 204, headers: cors(origin) });
}

// ─── Turnstile ──────────────────────────────────────────────────

async function verifyTurnstile(token: string, secret: string, ip: string | null): Promise<boolean> {
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ secret, response: token, ...(ip ? { remoteip: ip } : {}) }),
  });
  if (!res.ok) return false;
  const data = await res.json<{ success: boolean }>();
  return data.success === true;
}

// ─── S3v4 Pre-signed URLs ──────────────────────────────────────

async function presign(
  env: Env,
  key: string,
  method: string,
  ttlSeconds: number,
  extraHeaders?: Record<string, string>,
): Promise<string> {
  const endpoint = `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`;
  const url = new URL(`/${env.R2_BUCKET_NAME}/${key}`, endpoint);
  const now = new Date();
  const dateStamp = now.toISOString().slice(0, 10).replace(/-/g, '');
  const amzDate = now.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const scope = `${dateStamp}/auto/s3/aws4_request`;

  // Signed headers: host + any extra (metadata)
  const signedHeaders: Record<string, string> = { host: url.host, ...(extraHeaders || {}) };
  const signedHeaderNames = Object.keys(signedHeaders).sort().join(';');

  // Query params
  url.searchParams.set('X-Amz-Algorithm', 'AWS4-HMAC-SHA256');
  url.searchParams.set('X-Amz-Credential', `${env.R2_ACCESS_KEY_ID}/${scope}`);
  url.searchParams.set('X-Amz-Date', amzDate);
  url.searchParams.set('X-Amz-Expires', ttlSeconds.toString());
  url.searchParams.set('X-Amz-SignedHeaders', signedHeaderNames);

  // Canonical request
  const canonicalHeaders = Object.keys(signedHeaders)
    .sort()
    .map((k) => `${k}:${signedHeaders[k].trim()}`)
    .join('\n') + '\n';

  const canonicalQS = [...url.searchParams.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${enc(k)}=${enc(v)}`)
    .join('&');

  const canonicalRequest = [method, url.pathname, canonicalQS, canonicalHeaders, signedHeaderNames, 'UNSIGNED-PAYLOAD'].join('\n');

  // String to sign
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, await sha256hex(canonicalRequest)].join('\n');

  // Signing key
  const kDate = await hmac(new TextEncoder().encode(`AWS4${env.R2_SECRET_ACCESS_KEY}`), dateStamp);
  const kRegion = await hmac(kDate, 'auto');
  const kService = await hmac(kRegion, 's3');
  const signingKey = await hmac(kService, 'aws4_request');

  // Signature
  const signature = bufToHex(new Uint8Array(await hmac(signingKey, stringToSign)));
  url.searchParams.set('X-Amz-Signature', signature);

  return url.toString();
}

// ─── Crypto helpers ─────────────────────────────────────────────

const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_-';

function nanoid(size = 12): string {
  const bytes = crypto.getRandomValues(new Uint8Array(size));
  let id = '';
  for (let i = 0; i < size; i++) id += ALPHABET[bytes[i] & 63];
  return id;
}

async function sha256hex(input: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return bufToHex(new Uint8Array(hash));
}

async function sha256bytes(input: Uint8Array): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', input);
  return bufToHex(new Uint8Array(hash));
}

function base64urlToBytes(b64: string): Uint8Array {
  const std = b64.replace(/-/g, '+').replace(/_/g, '/');
  const pad = std + '='.repeat((4 - (std.length % 4)) % 4);
  const binary = atob(pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function hmac(key: ArrayBuffer | Uint8Array, data: string): Promise<ArrayBuffer> {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return crypto.subtle.sign('HMAC', k, new TextEncoder().encode(data));
}

function bufToHex(buf: Uint8Array): string {
  return [...buf].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function enc(s: string): string {
  return encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

// ─── Response helpers ───────────────────────────────────────────

function cors(origin: string): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
  };
}

function json(status: number, data: Record<string, unknown>, origin: string): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...cors(origin) },
  });
}
