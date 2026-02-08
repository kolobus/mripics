import { useEffect, useRef, useState } from 'react';
import {
  RenderingEngine,
  Enums as csEnums,
  type Types as csTypes,
  getRenderingEngine,
  imageLoader,
} from '@cornerstonejs/core';
import { ToolGroupManager } from '@cornerstonejs/tools';
import { useStore } from '@/store';
import { TOOL_GROUP_ID, initCornerstone } from '@/lib/cornerstone';
import { parseSRContent } from '@/lib/dicom';

const RENDERING_ENGINE_ID = 'dicomViewerEngine';
const VIEWPORT_ID = 'dicomViewerViewport';

export function Viewport() {
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<RenderingEngine | null>(null);
  const activeSeries = useStore((s) => s.activeSeries);
  const activeStudy = useStore((s) => s.activeStudy);
  const setSliceInfo = useStore((s) => s.setSliceInfo);
  const setWindowLevel = useStore((s) => s.setWindowLevel);
  const setDefaultWindowLevel = useStore((s) => s.setDefaultWindowLevel);
  const setZoom = useStore((s) => s.setZoom);
  const setInitialZoom = useStore((s) => s.setInitialZoom);
  const isCinePlaying = useStore((s) => s.isCinePlaying);
  const setIsCinePlaying = useStore((s) => s.setIsCinePlaying);
  const cineFps = useStore((s) => s.cineFps);

  const cineIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Setup viewport with abort pattern to avoid race conditions on series switch
  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      if (!containerRef.current || !activeSeries) return;

      // Ensure cornerstone is fully initialized before rendering
      await initCornerstone();
      if (cancelled) return;

      const element = containerRef.current;

      // Create or get rendering engine
      let engine = getRenderingEngine(RENDERING_ENGINE_ID);
      if (!engine) {
        engine = new RenderingEngine(RENDERING_ENGINE_ID);
      }
      engineRef.current = engine;

      if (cancelled) return;

      const viewportInput: csTypes.PublicViewportInput = {
        viewportId: VIEWPORT_ID,
        type: csEnums.ViewportType.STACK,
        element,
      };

      engine.enableElement(viewportInput);

      const viewport = engine.getViewport(VIEWPORT_ID) as csTypes.IStackViewport;

      // Add viewport to tool group
      const toolGroup = ToolGroupManager.getToolGroup(TOOL_GROUP_ID);
      if (toolGroup) {
        try {
          toolGroup.addViewport(VIEWPORT_ID, RENDERING_ENGINE_ID);
        } catch {
          // viewport may already be in the group
        }
      }

      // Set the image stack
      const imageIds = activeSeries.instances.map((inst) => inst.imageId);
      const startIndex = Math.floor(imageIds.length / 2);
      await viewport.setStack(imageIds, startIndex);

      if (cancelled) return;

      // Read DICOM default W/L from the middle instance
      const middleInstance = activeSeries.instances[startIndex];
      if (middleInstance?.windowCenter != null && middleInstance?.windowWidth != null) {
        const wc = middleInstance.windowCenter;
        const ww = middleInstance.windowWidth;
        viewport.setProperties({
          voiRange: { lower: wc - ww / 2, upper: wc + ww / 2 },
        });
        setWindowLevel(ww, wc);
        setDefaultWindowLevel(ww, wc);
      } else {
        // Fallback defaults
        setDefaultWindowLevel(400, 40);
      }

      if (cancelled) return;

      viewport.render();

      setSliceInfo(startIndex + 1, imageIds.length);

      // Update zoom and store initial zoom for display
      try {
        const cam = viewport.getCamera();
        if (cam.parallelScale) {
          setZoom(cam.parallelScale);
          // Store initial zoom if not already set
          if (useStore.getState().initialZoom === 0) {
            setInitialZoom(cam.parallelScale);
          }
        }
      } catch {
        // ignore
      }

      if (cancelled) return;

      // Listen for index changes
      const handleNewImage = ((evt: CustomEvent) => {
        const { imageIdIndex } = evt.detail;
        setSliceInfo(imageIdIndex + 1, imageIds.length);
      }) as EventListener;

      // Listen for VOI changes
      const handleVoiChange = (() => {
        try {
          const vp = getRenderingEngine(RENDERING_ENGINE_ID)?.getViewport(VIEWPORT_ID) as csTypes.IStackViewport | undefined;
          if (vp) {
            const props = vp.getProperties();
            if (props.voiRange) {
              const ww = props.voiRange.upper - props.voiRange.lower;
              const wc = (props.voiRange.upper + props.voiRange.lower) / 2;
              useStore.getState().setWindowLevel(Math.round(ww), Math.round(wc));
            }
          }
        } catch {
          // ignore
        }
      }) as EventListener;

      // Listen for camera changes (zoom)
      const handleCameraChange = (() => {
        try {
          const vp = getRenderingEngine(RENDERING_ENGINE_ID)?.getViewport(VIEWPORT_ID) as csTypes.IStackViewport | undefined;
          if (vp) {
            const cam = vp.getCamera();
            if (cam.parallelScale) {
              useStore.getState().setZoom(cam.parallelScale);
            }
          }
        } catch {
          // ignore
        }
      }) as EventListener;

      element.addEventListener(csEnums.Events.STACK_NEW_IMAGE, handleNewImage);
      element.addEventListener(csEnums.Events.VOI_MODIFIED, handleVoiChange);
      element.addEventListener(csEnums.Events.CAMERA_MODIFIED, handleCameraChange);

      // Prefetch ±20 adjacent slices
      const prefetchSlices = () => {
        if (cancelled) return;
        const currentIdx = startIndex;
        const start = Math.max(0, currentIdx - 20);
        const end = Math.min(imageIds.length - 1, currentIdx + 20);
        for (let i = start; i <= end; i++) {
          if (i !== currentIdx) {
            imageLoader.loadAndCacheImage(imageIds[i]).catch(() => { /* ignore prefetch errors */ });
          }
        }
      };
      // Delay prefetch slightly to not block initial render
      setTimeout(prefetchSlices, 500);
    };

    run();

    return () => {
      cancelled = true;
      // Cleanup
      try {
        const engine = getRenderingEngine(RENDERING_ENGINE_ID);
        if (engine) {
          engine.disableElement(VIEWPORT_ID);
        }
      } catch {
        // ignore cleanup errors
      }
    };
  }, [activeSeries, setSliceInfo, setWindowLevel, setDefaultWindowLevel, setZoom, setInitialZoom]);

  // Cine mode
  useEffect(() => {
    if (cineIntervalRef.current) {
      clearInterval(cineIntervalRef.current);
      cineIntervalRef.current = null;
    }

    if (isCinePlaying && activeSeries) {
      const imageIds = activeSeries.instances.map((inst) => inst.imageId);
      cineIntervalRef.current = setInterval(() => {
        const engine = getRenderingEngine(RENDERING_ENGINE_ID);
        if (!engine) return;
        const viewport = engine.getViewport(VIEWPORT_ID) as csTypes.IStackViewport;
        if (!viewport) return;

        const current = viewport.getCurrentImageIdIndex();
        const next = (current + 1) % imageIds.length;
        viewport.setImageIdIndex(next);
      }, 1000 / cineFps);
    }

    return () => {
      if (cineIntervalRef.current) {
        clearInterval(cineIntervalRef.current);
        cineIntervalRef.current = null;
      }
    };
  }, [isCinePlaying, cineFps, activeSeries]);

  // Smart wheel scroll: accumulate delta, ignore trackpad momentum/inertia
  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    let accumDelta = 0;
    let lastWheelTime = 0;
    let lastDirection = 0;
    const PIXEL_THRESHOLD = 50;  // pixels of trackpad delta needed per slice
    const IDLE_TIMEOUT = 120;     // ms — gap longer than this resets accumulator (kills momentum)

    const handleWheel = (e: WheelEvent) => {
      // Stop cine on user scroll
      if (useStore.getState().isCinePlaying) {
        setIsCinePlaying(false);
      }

      e.preventDefault();
      e.stopPropagation();

      const now = performance.now();

      // Classic mouse with discrete "clicks" (deltaMode=1 = lines)
      if (e.deltaMode === 1 || Math.abs(e.deltaY) >= 100) {
        // Reset momentum state on discrete scroll
        accumDelta = 0;
        lastWheelTime = now;
        lastDirection = Math.sign(e.deltaY);
        // Let Cornerstone handle this one — re-dispatch as trusted-like
        forwardToCornerstone(element, e);
        return;
      }

      // Trackpad pixel-based scrolling — accumulate and threshold
      const direction = Math.sign(e.deltaY);
      const timeSinceLast = now - lastWheelTime;

      // Direction change or long pause → reset (kills momentum)
      if (direction !== lastDirection || timeSinceLast > IDLE_TIMEOUT) {
        accumDelta = 0;
      }

      lastDirection = direction;
      lastWheelTime = now;
      accumDelta += e.deltaY;

      // Only scroll when accumulated enough
      if (Math.abs(accumDelta) >= PIXEL_THRESHOLD) {
        accumDelta = 0;
        forwardToCornerstone(element, e);
      }
    };

    function forwardToCornerstone(el: HTMLDivElement, original: WheelEvent) {
      // Remove our capture listener temporarily, dispatch a new wheel event
      el.removeEventListener('wheel', handleWheel, { capture: true } as EventListenerOptions);
      const synth = new WheelEvent('wheel', {
        deltaY: original.deltaY > 0 ? 1 : -1,
        deltaMode: 1, // line mode — 1 slice
        bubbles: true,
        cancelable: true,
        clientX: original.clientX,
        clientY: original.clientY,
      });
      el.dispatchEvent(synth);
      el.addEventListener('wheel', handleWheel, { capture: true, passive: false } as AddEventListenerOptions);
    }

    element.addEventListener('wheel', handleWheel, { capture: true, passive: false } as AddEventListenerOptions);
    return () => element.removeEventListener('wheel', handleWheel, { capture: true } as EventListenerOptions);
  }, [setIsCinePlaying]);

  // Handle resize
  useEffect(() => {
    const handleResize = () => {
      const engine = getRenderingEngine(RENDERING_ENGINE_ID);
      if (engine) {
        engine.resize();
      }
    };

    const observer = new ResizeObserver(handleResize);
    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    return () => observer.disconnect();
  }, []);

  if (!activeSeries) {
    return (
      <div className="flex-1 flex items-center justify-center bg-black text-zinc-500">
        <p>Select a series to view</p>
      </div>
    );
  }

  // SR modality — show text report instead of image viewport
  if (activeSeries.modality === 'SR') {
    return <StructuredReportView series={activeSeries} />;
  }

  return (
    <div className="flex-1 relative bg-black">
      <div
        ref={containerRef}
        className="w-full h-full"
        onContextMenu={(e) => e.preventDefault()}
      />
      {/* Viewport overlays */}
      <ViewportOverlay study={activeStudy} series={activeSeries} />
      {/* Scroll position indicator */}
      <ScrollIndicator />
    </div>
  );
}

function ViewportOverlay({ study, series }: {
  study: ReturnType<typeof useStore.getState>['activeStudy'];
  series: ReturnType<typeof useStore.getState>['activeSeries'];
}) {
  const currentSlice = useStore((s) => s.currentSlice);
  const totalSlices = useStore((s) => s.totalSlices);
  const windowWidth = useStore((s) => s.windowWidth);
  const windowCenter = useStore((s) => s.windowCenter);
  const zoom = useStore((s) => s.zoom);
  const initialZoom = useStore((s) => s.initialZoom);

  if (totalSlices === 0) return null;

  return (
    <>
      {/* Top-left: Patient info */}
      <div className="absolute top-2 left-2 text-white text-xs font-mono pointer-events-none select-none space-y-0.5 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
        <div>{study?.patientName ?? 'Unknown'}</div>
        <div className="text-zinc-400">{study?.patientId ?? ''}</div>
      </div>

      {/* Top-right: Study info */}
      <div className="absolute top-2 right-6 text-white text-xs font-mono pointer-events-none select-none text-right space-y-0.5 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
        <div>{study?.studyDate ?? ''}</div>
        <div className="text-zinc-400">{series?.description ?? ''}</div>
        <div className="text-zinc-400">{series?.modality ?? ''}</div>
      </div>

      {/* Bottom-left: W/L and zoom */}
      <div className="absolute bottom-2 left-2 text-white text-xs font-mono pointer-events-none select-none space-y-0.5 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
        <div>W: {windowWidth} L: {windowCenter}</div>
        <div className="text-zinc-400">Zoom: {initialZoom > 0 && zoom > 0 ? (initialZoom / zoom).toFixed(1) : '1.0'}x</div>
      </div>

      {/* Bottom-right: Slice position */}
      <div className="absolute bottom-2 right-6 text-white text-xs font-mono pointer-events-none select-none text-right drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
        <div>Im: {currentSlice}/{totalSlices}</div>
      </div>
    </>
  );
}

function StructuredReportView({ series }: { series: NonNullable<ReturnType<typeof useStore.getState>['activeSeries']> }) {
  const [content, setContent] = useState<string>('Loading report...');

  useEffect(() => {
    let cancelled = false;

    async function load() {
      // Get the original File from the Object URL
      const imageId = series.instances[0]?.imageId;
      if (!imageId) {
        setContent('No report content available.');
        return;
      }

      const url = imageId.replace('wadouri:', '');
      try {
        const response = await fetch(url);
        const blob = await response.blob();
        const file = new File([blob], 'report.dcm', { type: 'application/dicom' });
        const text = await parseSRContent(file);
        if (!cancelled) setContent(text);
      } catch {
        if (!cancelled) setContent('Failed to load report.');
      }
    }

    load();
    return () => { cancelled = true; };
  }, [series]);

  return (
    <div className="flex-1 bg-zinc-950 overflow-auto p-6">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center gap-2 mb-4">
          <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400 bg-zinc-800 px-2 py-1 rounded">
            📄 Structured Report
          </span>
          <span className="text-xs text-zinc-500">{series.description}</span>
        </div>
        <pre className="text-sm text-zinc-300 font-mono whitespace-pre-wrap leading-relaxed">
          {content}
        </pre>
      </div>
    </div>
  );
}

function ScrollIndicator() {
  const currentSlice = useStore((s) => s.currentSlice);
  const totalSlices = useStore((s) => s.totalSlices);

  if (totalSlices <= 1) return null;

  const progress = ((currentSlice - 1) / (totalSlices - 1)) * 100;

  return (
    <div className="absolute top-0 right-0 w-1.5 h-full bg-zinc-800/50 pointer-events-none">
      <div
        className="absolute w-full bg-blue-500/80 rounded-full transition-all duration-100"
        style={{
          top: `${progress}%`,
          height: `${Math.max(100 / totalSlices, 2)}%`,
        }}
      />
    </div>
  );
}
