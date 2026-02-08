import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '@/store';
import { initCornerstone, createToolGroup, setActiveTool as setCsActiveTool } from '@/lib/cornerstone';
import { Viewport } from './Viewport';
import { SeriesList } from './SeriesList';
import { Toolbar } from './Toolbar';
import { MetadataPanel } from './MetadataPanel';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getRenderingEngine } from '@cornerstonejs/core';
import type { Types as csTypes } from '@cornerstonejs/core';

const RENDERING_ENGINE_ID = 'dicomViewerEngine';
const VIEWPORT_ID = 'dicomViewerViewport';

export function Viewer() {
  const studies = useStore((s) => s.studies);
  const activeSeries = useStore((s) => s.activeSeries);
  const reset = useStore((s) => s.reset);
  const navigate = useNavigate();

  // Redirect to landing if no studies loaded
  useEffect(() => {
    if (studies.length === 0) {
      navigate('/');
    }
  }, [studies, navigate]);

  // Init cornerstone & tool group
  useEffect(() => {
    let mounted = true;

    async function init() {
      await initCornerstone();
      if (mounted) {
        createToolGroup();
      }
    }

    init();

    return () => {
      mounted = false;
    };
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      // Skip if user is typing in an input
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      const engine = getRenderingEngine(RENDERING_ENGINE_ID);
      const viewport = engine?.getViewport(VIEWPORT_ID) as csTypes.IStackViewport | undefined;

      switch (e.key) {
        case 'ArrowUp':
        case 'ArrowLeft': {
          e.preventDefault();
          if (viewport) {
            const current = viewport.getCurrentImageIdIndex();
            if (current > 0) {
              viewport.setImageIdIndex(current - 1);
            }
          }
          break;
        }
        case 'ArrowDown':
        case 'ArrowRight': {
          e.preventDefault();
          if (viewport) {
            const current = viewport.getCurrentImageIdIndex();
            const imageIds = viewport.getImageIds();
            if (current < imageIds.length - 1) {
              viewport.setImageIdIndex(current + 1);
            }
          }
          break;
        }
        case 'r':
        case 'R': {
          if (viewport) {
            viewport.resetCamera();
            viewport.resetProperties();
            // Reset to DICOM default W/L
            const state = useStore.getState();
            const ww = state.defaultWindowWidth;
            const wc = state.defaultWindowCenter;
            viewport.setProperties({
              voiRange: { lower: wc - ww / 2, upper: wc + ww / 2 },
            });
            viewport.render();
            state.setIsInverted(false);
            state.setRotation(0);
            state.setIsFlippedH(false);
            state.setActiveColormap('');
          }
          break;
        }
        case 'f':
        case 'F': {
          const el = document.getElementById('viewer-container');
          if (el) {
            if (document.fullscreenElement) {
              document.exitFullscreen();
            } else {
              el.requestFullscreen();
            }
          }
          break;
        }
        case 'w':
        case 'W': {
          useStore.getState().setActiveTool('windowLevel');
          setCsActiveTool('windowLevel');
          break;
        }
        case 'z':
        case 'Z': {
          useStore.getState().setActiveTool('zoom');
          setCsActiveTool('zoom');
          break;
        }
        case 'p':
        case 'P': {
          useStore.getState().setActiveTool('pan');
          setCsActiveTool('pan');
          break;
        }
        case 'm':
        case 'M': {
          useStore.getState().setActiveTool('length');
          setCsActiveTool('length');
          break;
        }
        case 'A':
        case 'a': {
          useStore.getState().setActiveTool('angle');
          setCsActiveTool('angle');
          break;
        }
        case 'E':
        case 'e': {
          useStore.getState().setActiveTool('ellipticalROI');
          setCsActiveTool('ellipticalROI');
          break;
        }
        case 'i':
        case 'I': {
          // Toggle invert
          if (viewport) {
            const state = useStore.getState();
            const newInvert = !state.isInverted;
            viewport.setProperties({ invert: newInvert });
            viewport.render();
            state.setIsInverted(newInvert);
          }
          break;
        }
        case ' ': {
          // Toggle cine play/pause
          e.preventDefault();
          const state = useStore.getState();
          state.setIsCinePlaying(!state.isCinePlaying);
          break;
        }
        case ']': {
          // Rotate CW
          if (viewport) {
            const state = useStore.getState();
            const newRotation = (state.rotation + 90) % 360;
            const vp = viewport as any;
            if (typeof vp.setRotation === 'function') {
              vp.setRotation(newRotation);
            } else {
              viewport.setProperties({ rotation: newRotation } as any);
            }
            viewport.render();
            state.setRotation(newRotation);
          }
          break;
        }
        case '[': {
          // Rotate CCW
          if (viewport) {
            const state = useStore.getState();
            const newRotation = (state.rotation - 90 + 360) % 360;
            const vp = viewport as any;
            if (typeof vp.setRotation === 'function') {
              vp.setRotation(newRotation);
            } else {
              viewport.setProperties({ rotation: newRotation } as any);
            }
            viewport.render();
            state.setRotation(newRotation);
          }
          break;
        }
        case 'Escape': {
          useStore.getState().setActiveTool('windowLevel');
          setCsActiveTool('windowLevel');
          break;
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleBack = () => {
    reset();
    navigate('/');
  };

  if (studies.length === 0) {
    return null;
  }

  return (
    <div id="viewer-container" className="h-screen flex flex-col bg-zinc-950 dark">
      {/* Header */}
      <div className="h-10 bg-zinc-900 border-b border-zinc-800 flex items-center px-3 gap-3 shrink-0">
        <Button
          variant="ghost"
          size="sm"
          onClick={handleBack}
          className="h-7 text-zinc-400 hover:text-white hover:bg-zinc-800 gap-1.5 text-xs"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </Button>
        <span className="text-sm font-semibold text-zinc-200">
          MRI.pics
        </span>
        {activeSeries && (
          <>
            <span className="text-zinc-600">·</span>
            <span className="text-xs text-zinc-400 truncate">
              {activeSeries.description}
            </span>
          </>
        )}
      </div>

      {/* Toolbar */}
      <Toolbar />

      {/* Main area */}
      <div className="flex-1 flex overflow-hidden">
        <SeriesList />
        <Viewport />
        <MetadataPanel />
      </div>
    </div>
  );
}
