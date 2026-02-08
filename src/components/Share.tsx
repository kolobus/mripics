import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '@/store';

const SHARE_API = import.meta.env.VITE_SHARE_API || '';
const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || '';

type Stage = 'ready' | 'compressing' | 'encrypting' | 'uploading' | 'done' | 'error';

export function Share() {
  const navigate = useNavigate();
  const studies = useStore((s) => s.studies);
  const [stage, setStage] = useState<Stage>('ready');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [viewLink, setViewLink] = useState('');
  const [deleteLink, setDeleteLink] = useState('');
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [copied, setCopied] = useState<'view' | 'delete' | null>(null);
  const turnstileRef = useRef<HTMLDivElement>(null);
  const turnstileWidgetId = useRef<string | null>(null);

  // Load Turnstile widget - re-run when stage changes to 'ready'
  useEffect(() => {
    if (stage !== 'ready') return;
    if (!TURNSTILE_SITE_KEY || !turnstileRef.current) return;

    const container = turnstileRef.current;

    const renderWidget = () => {
      if (!(window as any).turnstile) return;
      // Remove old widget if exists
      if (turnstileWidgetId.current !== null) {
        try { (window as any).turnstile.remove(turnstileWidgetId.current); } catch {}
        turnstileWidgetId.current = null;
      }
      // Clear container
      container.innerHTML = '';
      // Render new widget
      turnstileWidgetId.current = (window as any).turnstile.render(container, {
        sitekey: TURNSTILE_SITE_KEY,
        callback: (token: string) => setTurnstileToken(token),
        'expired-callback': () => setTurnstileToken(null),
        'error-callback': () => setTurnstileToken(null),
      });
    };

    if ((window as any).turnstile) {
      renderWidget();
    } else {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.onload = renderWidget;
      document.head.appendChild(script);
    }
  }, [stage]);

  const handleShare = useCallback(async () => {
    try {
      if (!turnstileToken) { setError('Please complete the captcha'); setStage('error'); return; }

      // 2. Collect all DICOM blobs from Object URLs
      setStage('compressing');
      setProgress(0);

      const allInstances = studies.flatMap((s) =>
        s.series.flatMap((sr) => sr.instances)
      );

      const files: { name: string; blob: Blob }[] = [];
      for (let i = 0; i < allInstances.length; i++) {
        const inst = allInstances[i];
        const url = inst.imageId.replace('wadouri:', '');
        const res = await fetch(url);
        const blob = await res.blob();
        files.push({ name: `${inst.sopInstanceUID}.dcm`, blob });
        setProgress(Math.round(((i + 1) / allInstances.length) * 30)); // 0-30%
      }

      // 3. ZIP
      const { default: JSZip } = await import('jszip');
      const zip = new JSZip();
      for (const f of files) {
        zip.file(f.name, f.blob);
      }
      const zipBlob = await zip.generateAsync(
        { type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 1 } },
        (meta) => setProgress(30 + Math.round(meta.percent * 0.2)) // 30-50%
      );

      // 4. Encrypt
      setStage('encrypting');
      const encryptionKey = crypto.getRandomValues(new Uint8Array(32));
      const deleteSecret = crypto.getRandomValues(new Uint8Array(32));
      const iv = crypto.getRandomValues(new Uint8Array(12));

      const cryptoKey = await crypto.subtle.importKey(
        'raw', encryptionKey.buffer as ArrayBuffer, 'AES-GCM', false, ['encrypt']
      );

      const plainBytes = await zipBlob.arrayBuffer();
      const cipherBytes = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        cryptoKey,
        plainBytes
      );

      // Prepend IV to ciphertext
      const encryptedBlob = new Blob([iv, cipherBytes]);
      setProgress(60);

      // 5. Get pre-signed upload URL
      setStage('uploading');
      const deleteHash = await sha256hex(deleteSecret);

      const initRes = await fetch(`${SHARE_API}/api/share`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          turnstileToken,
          sizeBytes: encryptedBlob.size,
          deleteHash,
        }),
      });

      if (!initRes.ok) {
        const err = await initRes.json().catch(() => ({ error: 'Upload failed' }));
        throw new Error((err as { error: string }).error);
      }

      const { studyId, uploadUrl } = await initRes.json() as { studyId: string; uploadUrl: string };

      // 6. Upload encrypted blob directly to R2
      const uploadRes = await fetch(uploadUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/octet-stream',
          'x-amz-meta-deletehash': deleteHash,
        },
        body: encryptedBlob,
      });

      if (!uploadRes.ok) throw new Error('Upload to storage failed');

      setProgress(100);

      // 7. Build links (use current domain)
      const keyB64 = bufToBase64url(encryptionKey);
      const delB64 = bufToBase64url(deleteSecret);
      const baseUrl = window.location.origin;
      const vLink = `${baseUrl}/s/${studyId}#${keyB64}`;
      const dLink = `${baseUrl}/s/${studyId}/delete#${delB64}`;

      setViewLink(vLink);
      setDeleteLink(dLink);
      setStage('done');

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
      setStage('error');
    }
  }, [studies, turnstileToken]);

  const copyToClipboard = (text: string, type: 'view' | 'delete') => {
    navigator.clipboard.writeText(text);
    setCopied(type);
    setTimeout(() => setCopied(null), 2000);
  };

  if (studies.length === 0) {
    return (
      <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center p-4">
        <div className="text-center">
          <p className="text-zinc-400 mb-4">No study loaded. Open DICOM files first.</p>
          <a href="/" className="text-sm text-blue-400 hover:text-blue-300">← Go to MRI.pics</a>
        </div>
      </div>
    );
  }

  const totalInstances = studies.reduce((acc, s) => acc + s.series.reduce((a, sr) => a + sr.instances.length, 0), 0);

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-zinc-900 rounded-lg border border-zinc-800 p-6">
        <h2 className="text-lg font-semibold mb-1">Share Study</h2>
        <p className="text-sm text-zinc-400 mb-4">
          {totalInstances} images · Link expires in 7 days
        </p>

        {/* Ready */}
        {stage === 'ready' && (
          <>
            <div className="text-xs text-zinc-500 mb-4 space-y-2 bg-zinc-800/50 rounded-md p-3">
              <p className="font-medium text-zinc-400">What happens when you click "Encrypt & Share":</p>
              <p>1. Your files are compressed into a ZIP archive</p>
              <p>2. The archive is encrypted with AES-256-GCM (military-grade) using a random key generated in your browser</p>
              <p>3. Only the encrypted data is uploaded — the server never sees your actual images</p>
              <p>4. You get a link containing the decryption key (after #) — only people with this link can view the study</p>
            </div>
            <div className="text-xs text-zinc-500 mb-4 space-y-1">
              <p>🔒 Nothing leaves your browser until you click the button</p>
              <p>🚫 We cannot decrypt or view your images</p>
              <p>🗑️ You'll get a separate link to delete the study anytime</p>
            </div>
            <div ref={turnstileRef} className="flex justify-center mb-4" />
            <button
              onClick={handleShare}
              disabled={!turnstileToken}
              className={`w-full py-2.5 rounded-md text-sm font-medium transition-colors ${
                turnstileToken
                  ? 'bg-blue-600 hover:bg-blue-700'
                  : 'bg-zinc-700 cursor-not-allowed text-zinc-400'
              }`}
            >
              Encrypt & Share
            </button>
            <button
              onClick={() => navigate('/view')}
              className="w-full mt-2 py-2 text-zinc-400 hover:text-white text-sm transition-colors"
            >
              Cancel
            </button>
          </>
        )}

        {/* Progress */}
        {['compressing', 'encrypting', 'uploading'].includes(stage) && (
          <div>
            <div className="flex justify-between text-xs text-zinc-400 mb-2">
              <span>
                {stage === 'compressing' && 'Compressing...'}
                {stage === 'encrypting' && 'Encrypting...'}
                {stage === 'uploading' && 'Uploading...'}
              </span>
              <span>{progress}%</span>
            </div>
            <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-500 rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {/* Done */}
        {stage === 'done' && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">📤 View link (share this)</label>
              <div className="flex gap-2">
                <input
                  readOnly
                  value={viewLink}
                  className="flex-1 bg-zinc-800 border border-zinc-700 rounded px-2 py-1.5 text-xs text-zinc-300 font-mono truncate"
                />
                <button
                  onClick={() => copyToClipboard(viewLink, 'view')}
                  className={`px-3 py-1.5 rounded text-xs font-medium shrink-0 transition-colors ${
                    copied === 'view' ? 'bg-green-600' : 'bg-blue-600 hover:bg-blue-700'
                  }`}
                >
                  {copied === 'view' ? '✓ Copied' : 'Copy'}
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">🗑️ Delete link (keep private)</label>
              <div className="flex gap-2">
                <input
                  readOnly
                  value={deleteLink}
                  className="flex-1 bg-zinc-800 border border-zinc-700 rounded px-2 py-1.5 text-xs text-zinc-300 font-mono truncate"
                />
                <button
                  onClick={() => copyToClipboard(deleteLink, 'delete')}
                  className={`px-3 py-1.5 rounded text-xs font-medium shrink-0 transition-colors ${
                    copied === 'delete' ? 'bg-green-600' : 'bg-zinc-700 hover:bg-zinc-600'
                  }`}
                >
                  {copied === 'delete' ? '✓ Copied' : 'Copy'}
                </button>
              </div>
            </div>
            <button
              onClick={() => navigate('/view')}
              className="w-full mt-2 py-2 text-zinc-400 hover:text-white text-sm transition-colors"
            >
              ← Back to viewer
            </button>
          </div>
        )}

        {/* Error */}
        {stage === 'error' && (
          <div>
            <p className="text-red-400 text-sm mb-4">{error}</p>
            <button
              onClick={() => { setStage('ready'); setError(''); setProgress(0); }}
              className="w-full py-2.5 bg-zinc-800 hover:bg-zinc-700 rounded-md text-sm transition-colors"
            >
              Try again
            </button>
          </div>
        )}

      </div>
    </div>
  );
}

// ─── Helpers ────────────────────────────────────────────────────

async function sha256hex(data: Uint8Array): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', data.buffer as ArrayBuffer);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function bufToBase64url(buf: Uint8Array): string {
  let binary = '';
  for (const byte of buf) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Old invisible turnstile helpers removed — widget is now rendered on mount
