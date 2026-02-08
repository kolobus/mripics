# Contributing to MRI.pics

Thanks for your interest in contributing! Here's how to get started.

## Development Setup

```bash
# Clone the repo
git clone https://github.com/kolobus/mripics.git
cd mripics

# Install dependencies
npm install

# Start dev server
npm run dev
```

The app will be running at `http://localhost:5173`.

## Build

```bash
npm run build
```

Output goes to `dist/`. Deploy anywhere that serves static files.

## Project Structure

```
src/
├── components/      # React components
│   ├── Landing.tsx   # Landing page with drop zone
│   ├── Viewer.tsx    # Main viewer layout
│   ├── Viewport.tsx  # Cornerstone3D viewport
│   ├── Toolbar.tsx   # Viewer tools
│   ├── SeriesList.tsx # Series sidebar
│   └── ui/           # shadcn/ui components
├── lib/
│   ├── cornerstone.ts # Cornerstone3D init & tools
│   ├── dicom.ts       # DICOM parsing & grouping
│   └── types.ts       # TypeScript types
├── store.ts          # Zustand state
└── main.tsx          # Entry point
```

## Tech Stack

- **React 19** + TypeScript
- **Vite 6** — build tool
- **Cornerstone3D** — medical image rendering
- **Tailwind CSS 4** + shadcn/ui
- **Zustand** — state management
- **fflate** — ZIP extraction
- **jsPDF** — PDF export (lazy-loaded)

## Guidelines

- All DICOM processing must stay client-side. No server calls for image data.
- Keep the landing page lightweight — lazy-load heavy dependencies.
- Test with real DICOM files (CT, MRI, X-ray) before submitting PRs.
- Run `npm run build` and make sure it passes with no errors.

## License

By contributing, you agree that your contributions will be licensed under the MIT License.
