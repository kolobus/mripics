# MRI.pics Share Worker

Zero-knowledge DICOM study sharing backend. Stateless Cloudflare Worker + R2.

## Architecture

All data is encrypted client-side before upload. The worker never sees unencrypted data.

```
Browser → Worker → R2 (encrypted blobs)
```

## Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/share` | Get pre-signed PUT URL for upload |
| GET | `/api/share/:id` | Get pre-signed GET URL for download |
| DELETE | `/api/share/:id` | Delete study (requires secret) |

## Setup

1. **Create R2 bucket:**
   ```bash
   wrangler r2 bucket create your-bucket-name
   ```

2. **Set lifecycle rule** (auto-delete after 7 days):
   Cloudflare Dashboard → R2 → your-bucket → Settings → Object lifecycle

3. **Update `wrangler.toml`:**
   - Set `ALLOWED_ORIGINS` to your frontend URL(s)
   - Set `R2_BUCKET_NAME` and `bucket_name` to your bucket

4. **Set secrets:**
   ```bash
   wrangler secret put TURNSTILE_SECRET
   wrangler secret put R2_ACCOUNT_ID
   wrangler secret put R2_ACCESS_KEY_ID
   wrangler secret put R2_SECRET_ACCESS_KEY
   ```

5. **Deploy:**
   ```bash
   npm install
   npm run deploy
   ```

## Development

```bash
npm run dev
```

## File structure

```
src/
  worker.ts     — single-file worker: routing, handlers, S3v4 signing, crypto
```

## Zero dependencies

No npm runtime dependencies. AWS S3v4 signing implemented from scratch using Web Crypto API.
