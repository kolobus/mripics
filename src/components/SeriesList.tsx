import { useEffect, useRef, useState } from 'react';
import { useStore } from '@/store';
import type { Series } from '@/lib/types';
import { Layers, Image as ImageIcon } from 'lucide-react';

export function SeriesList() {
  const studies = useStore((s) => s.studies);
  const activeSeries = useStore((s) => s.activeSeries);
  const setActiveSeries = useStore((s) => s.setActiveSeries);
  const setActiveStudy = useStore((s) => s.setActiveStudy);

  const handleSelect = (series: Series) => {
    setActiveSeries(series);
    // Find parent study
    const study = studies.find((s) =>
      s.series.some((ser) => ser.seriesUID === series.seriesUID)
    );
    if (study) setActiveStudy(study);
  };

  return (
    <div className="w-56 bg-zinc-900 border-r border-zinc-800 flex flex-col overflow-hidden">
      <div className="px-3 py-3 border-b border-zinc-800">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
          <Layers className="h-3.5 w-3.5" />
          Series
        </h2>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {studies.flatMap((study) =>
          study.series.map((series) => (
            <SeriesCard
              key={series.seriesUID}
              series={series}
              isActive={activeSeries?.seriesUID === series.seriesUID}
              onClick={() => handleSelect(series)}
            />
          ))
        )}
      </div>
    </div>
  );
}

function SeriesCard({
  series,
  isActive,
  onClick,
}: {
  series: Series;
  isActive: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`
        w-full text-left rounded-lg p-2 transition-all
        ${isActive
          ? 'bg-primary/20 ring-1 ring-primary/40'
          : 'hover:bg-zinc-800/80'
        }
      `}
    >
      <SeriesThumbnail series={series} />
      <div className="mt-2">
        <p className="text-xs font-medium text-zinc-200 truncate">
          {series.description}
        </p>
        <p className="text-xs text-zinc-500">
          {series.modality} · {series.instances.length} images
        </p>
      </div>
    </button>
  );
}

function SeriesThumbnail({ series }: { series: Series }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    // Render a simple preview using cornerstone
    let cancelled = false;

    async function renderThumbnail() {
      if (!series.thumbnailImageId || !canvasRef.current) return;

      try {
        const { imageLoader } = await import('@cornerstonejs/core');
        const image = await imageLoader.loadAndCacheImage(series.thumbnailImageId);

        if (cancelled || !canvasRef.current) return;

        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const pixelData = image.getPixelData();
        const width = image.columns;
        const height = image.rows;

        canvas.width = width;
        canvas.height = height;

        const imageData = ctx.createImageData(width, height);

        // Simple window/level
        const wcRaw = image.windowCenter;
        const wwRaw = image.windowWidth;
        const wc: number = Array.isArray(wcRaw) ? wcRaw[0] : (typeof wcRaw === 'number' ? wcRaw : 40);
        const ww: number = Array.isArray(wwRaw) ? wwRaw[0] : (typeof wwRaw === 'number' ? wwRaw : 400);
        const minVal = wc - ww / 2;
        const maxVal = wc + ww / 2;

        for (let i = 0; i < pixelData.length; i++) {
          let val = (pixelData[i] - minVal) / (maxVal - minVal);
          val = Math.max(0, Math.min(1, val));
          const byte = Math.round(val * 255);
          imageData.data[i * 4] = byte;
          imageData.data[i * 4 + 1] = byte;
          imageData.data[i * 4 + 2] = byte;
          imageData.data[i * 4 + 3] = 255;
        }

        ctx.putImageData(imageData, 0, 0);
        setLoaded(true);
      } catch {
        // Failed to load thumbnail
      }
    }

    renderThumbnail();
    return () => { cancelled = true; };
  }, [series.thumbnailImageId]);

  return (
    <div className="aspect-square rounded-md overflow-hidden bg-zinc-800 flex items-center justify-center">
      {!loaded && (
        <ImageIcon className="h-6 w-6 text-zinc-600" />
      )}
      <canvas
        ref={canvasRef}
        className={`w-full h-full object-cover ${loaded ? '' : 'hidden'}`}
      />
    </div>
  );
}
