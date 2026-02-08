# MRI.pics

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-6-646cff?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-38bdf8?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

**Free, private medical image viewer in your browser.**

View CT scans, MRIs, X-rays, and other DICOM images — instantly, with zero uploads. All processing happens client-side using WebAssembly and WebGL.

🔗 **[mri.pics](https://mri.pics)** · 📖 [FAQ](https://mri.pics/faq) · 🔒 [Privacy](https://mri.pics/privacy)

![MRI.pics](docs/screenshot-landing.png)

## Features

- 🔒 **100% Private** — files never leave your device
- 📂 **Drag & drop** — files, folders, or ZIP archives
- 🖼️ **Full viewer** — window/level, zoom, pan, scroll, rotate, flip
- 📏 **Measurements** — length, angle, elliptical ROI
- 🎬 **Cine mode** — auto-scroll through slices
- 🎨 **Color maps** — grayscale, hot, cool, bone, and more
- 📤 **Export** — save slices as PNG, JPEG, or PDF
- 🔗 **Encrypted sharing** — share studies via zero-knowledge encrypted links
- ⚡ **Fast** — parallel loading, progressive display

## Quick Start

```bash
git clone https://github.com/kolobus/mripics.git
cd mripics
npm install
npm run dev
```

Open `http://localhost:5173` and drop some DICOM files.

## Build

```bash
npm run build
```

Static output in `dist/` — deploy anywhere (Cloudflare Pages, Vercel, Netlify, etc).

## Tech Stack

| | |
|---|---|
| **Rendering** | [Cornerstone3D](https://github.com/cornerstonejs/cornerstone3D) |
| **Framework** | React 19 + TypeScript |
| **Build** | Vite 6 |
| **Styling** | Tailwind CSS 4 + shadcn/ui |
| **State** | Zustand |
| **Encryption** | Web Crypto API (AES-256-GCM) |

## How It Works

1. Drop DICOM files in the browser
2. Files are parsed client-side (only 32KB headers read for metadata)
3. Cornerstone3D renders images using WebGL
4. Nothing is uploaded — no server, no tracking

### Sharing (optional)

When you use the Share feature:
1. Files are compressed (DEFLATE) and encrypted (AES-256-GCM) **in your browser**
2. Only encrypted bytes are uploaded to storage
3. The decryption key stays in the URL fragment (`#key`) — never sent to servers
4. Recipients decrypt in their browser — we can't see the data

## Keyboard Shortcuts

| Key | Action |
|---|---|
| `W` | Window/Level |
| `Z` | Zoom |
| `P` | Pan |
| `M` | Measure length |
| `A` | Measure angle |
| `E` | Elliptical ROI |
| `I` | Invert |
| `R` | Reset view |
| `F` | Fullscreen |
| `Space` | Cine play/pause |
| `[` `]` | Rotate |
| `↑↓` | Previous/next slice |

## Project Structure

```
src/
├── components/       # React components
│   ├── Viewer.tsx    # Main viewer with toolbar
│   ├── Viewport.tsx  # Cornerstone3D rendering
│   ├── Share.tsx     # Encrypted sharing UI
│   └── ...
├── lib/
│   ├── cornerstone.ts  # Cornerstone3D setup
│   ├── dicom.ts        # DICOM parsing logic
│   └── types.ts        # TypeScript types
├── store.ts          # Zustand state
└── App.tsx           # Routes
worker/               # Cloudflare Worker for sharing backend
```

## Environment Variables

Copy `.env.example` to `.env` for local development:

```bash
VITE_SHARE_API=https://your-worker.workers.dev   # Your sharing backend URL
VITE_TURNSTILE_SITE_KEY=your-turnstile-key       # Cloudflare Turnstile (for share)
```

For the live site, these are set in Cloudflare Pages environment variables.

**Note:** Google Analytics ID in `index.html` and `public/gtag-init.js` should be removed or replaced with your own for forks.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Privacy

- **Viewing**: Zero network requests for image data. Works offline.
- **Sharing**: End-to-end encrypted. We store only encrypted bytes.
- **Analytics**: Optional Google Analytics on landing page only (not in viewer).

Full details: [mri.pics/privacy](https://mri.pics/privacy)

## License

[MIT](LICENSE) — use it however you want.

---

**Not a diagnostic tool.** Always consult your healthcare provider for medical decisions.
