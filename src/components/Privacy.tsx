import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export function Privacy() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-slate-50">
      <header className="border-b border-slate-100">
        <div className="max-w-3xl mx-auto px-6 py-4 flex items-center gap-4">
          <Link to="/" className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 transition">
            <ArrowLeft className="h-4 w-4" />
            Back
          </Link>
          <span className="text-xl font-bold text-slate-900">MRI.pics</span>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-6 py-12">
        <h1 className="text-3xl font-bold text-slate-900 mb-8">Privacy Policy</h1>

        <div className="prose prose-slate prose-sm max-w-none space-y-6">
          <p className="text-base text-slate-600 leading-relaxed">
            <strong>The short version:</strong> MRI.pics does not collect, store, or transmit your medical images or personal data. Everything happens in your browser.
          </p>

          <h2 className="text-lg font-semibold text-slate-800 mt-8">Your Medical Images</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            When you open DICOM files on MRI.pics, they are processed entirely within your web browser using JavaScript, WebAssembly, and WebGL. Your files are never uploaded to any server. No image data leaves your device — ever. You can verify this by disconnecting from the internet before using the viewer.
          </p>

          <h2 className="text-lg font-semibold text-slate-800 mt-8">Analytics</h2>
          <p className="text-sm text-slate-600 leading-relaxed mb-2">
            MRI.pics uses Cloudflare Web Analytics to understand basic usage patterns (page views, visitor counts). Cloudflare Analytics is privacy-focused — it does not use cookies, does not track individual users, and does not collect personal data. See{' '}
            <a href="https://www.cloudflare.com/web-analytics/" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">Cloudflare Web Analytics</a>.
          </p>
          <p className="text-sm text-slate-600 leading-relaxed">
            We also use Google Analytics to understand how visitors use our site (pages visited, time on site, general location). Google Analytics may use cookies. You can opt out via{' '}
            <a href="https://tools.google.com/dlpage/gaoptout" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">Google's opt-out browser add-on</a>.
            Analytics data is never linked to your medical images.
          </p>

          <h2 className="text-lg font-semibold text-slate-800 mt-8">Advertising</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            MRI.pics may display ads via Google AdSense on the landing page. Google may use cookies to serve ads based on your prior visits to this or other websites. You can opt out of personalized advertising at{' '}
            <a href="https://www.google.com/settings/ads" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">google.com/settings/ads</a>.
            Ads are never shown inside the image viewer itself.
          </p>

          <h2 className="text-lg font-semibold text-slate-800 mt-8">Hosting</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            MRI.pics is hosted on Cloudflare Pages. Cloudflare may collect standard web server logs (IP address, browser type, page requests) as part of their infrastructure. We do not access or process these logs. See{' '}
            <a href="https://www.cloudflare.com/privacypolicy/" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">Cloudflare's Privacy Policy</a>.
          </p>

          <h2 className="text-lg font-semibold text-slate-800 mt-8">Study Sharing</h2>
          <p className="text-sm text-slate-600 leading-relaxed mb-3">
            MRI.pics offers an optional sharing feature that uses <strong>zero-knowledge encryption</strong>. Here's how it works:
          </p>
          <ul className="text-sm text-slate-600 leading-relaxed list-disc pl-5 space-y-2">
            <li>
              <strong>Encryption happens in your browser</strong> — Before anything leaves your device, your DICOM files are compressed and encrypted using <strong>AES-256-GCM</strong>, a military-grade encryption standard. The encryption key is generated randomly in your browser.
            </li>
            <li>
              <strong>The server never sees your data</strong> — Our server only receives and stores encrypted bytes. We cannot decrypt, view, or analyze your medical images. This is called "zero-knowledge" architecture.
            </li>
            <li>
              <strong>The key stays in the URL fragment</strong> — When you share a link like <code className="bg-slate-100 px-1 rounded">mri.pics/s/abc123#secretkey</code>, the part after <code className="bg-slate-100 px-1 rounded">#</code> (the encryption key) is never sent to the server. It only exists in the link you share. This is how browsers work — URL fragments are client-side only.
            </li>
            <li>
              <strong>Only link holders can decrypt</strong> — Anyone with the full link can decrypt and view the study. Anyone without it (including us) sees only meaningless encrypted data.
            </li>
            <li>
              <strong>You control deletion</strong> — When you share a study, you receive a separate delete link. Only you can delete the study using this link.
            </li>
            <li>
              <strong>Storage</strong> — Encrypted data is stored on Cloudflare R2 (object storage) for up to 7 days, then automatically deleted.
            </li>
          </ul>
          <p className="text-sm text-slate-600 leading-relaxed mt-3">
            Technical details: We use the Web Crypto API for AES-256-GCM encryption with a random 256-bit key and 96-bit IV. The IV is prepended to the ciphertext. Shared files are compressed with DEFLATE before encryption.
          </p>

          <h2 className="text-lg font-semibold text-slate-800 mt-8">Open Source</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            MRI.pics is open source. You can inspect the code to verify that no data is collected or transmitted:{' '}
            <a href="https://github.com/kolobus/mripics" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">github.com/kolobus/mripics</a>
          </p>

          <h2 className="text-lg font-semibold text-slate-800 mt-8">Contact</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Questions? Reach us at{' '}
            <a href="mailto:hello@mri.pics" className="text-blue-600 hover:underline">hello@mri.pics</a>.
          </p>
          <p className="text-sm text-slate-600 leading-relaxed mt-2">
            To report abuse:{' '}
            <a href="mailto:abuse@mri.pics" className="text-blue-600 hover:underline">abuse@mri.pics</a>
          </p>

          <p className="text-xs text-slate-400 mt-12">
            Last updated: February 2026
          </p>
        </div>
      </main>
    </div>
  );
}
