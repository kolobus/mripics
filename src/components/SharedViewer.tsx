import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useStore } from '@/store';
import { parseFiles } from '@/lib/dicom';

const SHARE_API = import.meta.env.VITE_SHARE_API || '';

type Stage = 'loading' | 'decrypting' | 'parsing' | 'done' | 'error';

export function SharedViewer() {
  const { studyId } = useParams<{ studyId: string }>();
  const navigate = useNavigate();
  const setStudies = useStore((s) => s.setStudies);
  const setActiveSeries = useStore((s) => s.setActiveSeries);
  const setActiveStudy = useStore((s) => s.setActiveStudy);
  const setIsSharedView = useStore((s) => s.setIsSharedView);
  const [stage, setStage] = useState<Stage>('loading');
  const [progress, setProgress] = useState(0);
  const [downloadInfo, setDownloadInfo] = useState<{ loaded: number; total: number } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        // Get encryption key from fragment
        const keyB64 = window.location.hash.slice(1);
        if (!keyB64) throw new Error('Missing encryption key in URL');

        // 1. Get download URL from API
        setStage('loading');
        const res = await fetch(`${SHARE_API}/api/share/${studyId}`);
        if (res.status === 404) throw new Error('Study not found or expired');
        if (!res.ok) throw new Error('Failed to get download link');

        const { downloadUrl } = await res.json() as { downloadUrl: string };
        if (cancelled) return;

        // 2. Download encrypted blob with progress
        const dlRes = await fetch(downloadUrl);
        if (!dlRes.ok) throw new Error('Download failed');

        const contentLength = parseInt(dlRes.headers.get('Content-Length') || '0', 10);
        const reader = dlRes.body?.getReader();
        if (!reader) throw new Error('Download failed');

        const chunks: Uint8Array[] = [];
        let loaded = 0;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          loaded += value.length;
          setDownloadInfo({ loaded, total: contentLength });
          setProgress(Math.round((loaded / contentLength) * 40)); // 0-40%
        }

        // Combine chunks
        const encryptedBuf = new Uint8Array(loaded);
        let offset = 0;
        for (const chunk of chunks) {
          encryptedBuf.set(chunk, offset);
          offset += chunk.length;
        }
        if (cancelled) return;

        // 3. Decrypt
        setStage('decrypting');
        setDownloadInfo(null);
        const keyBytes = base64urlToBytes(keyB64);
        const iv = encryptedBuf.slice(0, 12);
        const ciphertext = encryptedBuf.slice(12);

        const cryptoKey = await crypto.subtle.importKey(
          'raw', keyBytes.buffer as ArrayBuffer, 'AES-GCM', false, ['decrypt']
        );

        const plainBuf = await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv },
          cryptoKey,
          ciphertext
        );
        if (cancelled) return;
        setProgress(60);

        // 4. Unzip
        setStage('parsing');
        const { default: JSZip } = await import('jszip');
        const zip = await JSZip.loadAsync(plainBuf);

        const files: File[] = [];
        const entries = Object.values(zip.files).filter((f) => !f.dir);
        let i = 0;
        for (const entry of entries) {
          const blob = await entry.async('blob');
          files.push(new File([blob], entry.name, { type: 'application/dicom' }));
          i++;
          setProgress(60 + Math.round((i / entries.length) * 30)); // 60-90%
        }
        if (cancelled) return;

        // 5. Parse DICOM files (reuse existing loader)
        const { studies } = await parseFiles(files);
        if (cancelled) return;

        if (studies.length === 0) throw new Error('No valid DICOM data found');

        setStudies(studies);
        setActiveStudy(studies[0]);
        setActiveSeries(studies[0].series[0]);
        setIsSharedView(true); // Hide share button for shared studies
        setProgress(100);
        setStage('done');

        // Navigate to viewer
        navigate('/view', { replace: true });

      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load study');
          setStage('error');
        }
      }
    }

    load();
    return () => { cancelled = true; };
  }, [studyId, navigate, setStudies, setActiveSeries, setActiveStudy, setIsSharedView]);

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center p-4">
      <div className="max-w-sm w-full text-center">
        {stage === 'error' ? (
          <>
            <div className="text-4xl mb-4">🔒</div>
            <h2 className="text-lg font-semibold mb-2">Cannot open study</h2>
            <p className="text-sm text-red-400 mb-6">{error}</p>
            <a href="/" className="text-sm text-blue-400 hover:text-blue-300">
              ← Go to MRI.pics
            </a>
          </>
        ) : (
          <>
            <div className="text-4xl mb-4">🔓</div>
            <h2 className="text-lg font-semibold mb-2">
              {stage === 'loading' && 'Downloading...'}
              {stage === 'decrypting' && 'Decrypting...'}
              {stage === 'parsing' && 'Loading images...'}
              {stage === 'done' && 'Opening viewer...'}
            </h2>
            {stage === 'loading' && downloadInfo && (
              <p className="text-sm text-zinc-400 font-mono mb-2">
                {formatBytes(downloadInfo.loaded)} / {formatBytes(downloadInfo.total)}
              </p>
            )}
            <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden mt-4">
              <div
                className="h-full bg-blue-500 rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="text-xs text-zinc-500 mt-3">
              End-to-end encrypted · Decrypted in your browser
            </p>
          </>
        )}
      </div>
    </div>
  );
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
}

function base64urlToBytes(b64url: string): Uint8Array {
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
