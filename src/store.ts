import { create } from 'zustand';
import type { Study, Series, ActiveTool } from './lib/types';

/** Revoke all object URLs held by study instances to prevent memory leaks */
function revokeStudyUrls(studies: Study[]): void {
  for (const study of studies) {
    for (const series of study.series) {
      for (const instance of series.instances) {
        try {
          URL.revokeObjectURL(instance.imageId.replace('wadouri:', ''));
        } catch {
          // ignore
        }
      }
    }
  }
}

interface ViewerState {
  // Studies loaded from files
  studies: Study[];
  setStudies: (studies: Study[]) => void;

  // Active series being viewed
  activeSeries: Series | null;
  setActiveSeries: (series: Series | null) => void;

  // Active study
  activeStudy: Study | null;
  setActiveStudy: (study: Study | null) => void;

  // Viewer state
  activeTool: ActiveTool;
  setActiveTool: (tool: ActiveTool) => void;

  currentSlice: number;
  totalSlices: number;
  setSliceInfo: (current: number, total: number) => void;

  windowWidth: number;
  windowCenter: number;
  setWindowLevel: (ww: number, wc: number) => void;

  // DICOM default W/L values
  defaultWindowWidth: number;
  defaultWindowCenter: number;
  setDefaultWindowLevel: (ww: number, wc: number) => void;

  zoom: number;
  setZoom: (zoom: number) => void;

  initialZoom: number;
  setInitialZoom: (z: number) => void;

  // Invert state
  isInverted: boolean;
  setIsInverted: (inverted: boolean) => void;

  // Rotation state
  rotation: number;
  setRotation: (rotation: number) => void;

  // Flip state
  isFlippedH: boolean;
  setIsFlippedH: (flipped: boolean) => void;

  // Cine mode
  isCinePlaying: boolean;
  setIsCinePlaying: (playing: boolean) => void;
  cineFps: number;
  setCineFps: (fps: number) => void;

  // Colormap
  activeColormap: string;
  setActiveColormap: (colormap: string) => void;

  // Loading state
  isLoading: boolean;
  setIsLoading: (loading: boolean) => void;
  loadProgress: { current: number; total: number; parsed: number; errors: number } | null;
  setLoadProgress: (progress: { current: number; total: number; parsed: number; errors: number } | null) => void;

  // Error state
  error: string | null;
  setError: (error: string | null) => void;

  // Metadata panel
  metadataOpen: boolean;
  setMetadataOpen: (open: boolean) => void;

  // Shared/demo view (hide share button)
  isSharedView: boolean;
  setIsSharedView: (shared: boolean) => void;

  // Reset
  reset: () => void;
}

export const useStore = create<ViewerState>((set) => ({
  studies: [],
  setStudies: (studies) => set({ studies }),

  activeSeries: null,
  setActiveSeries: (activeSeries) => set({ activeSeries }),

  activeStudy: null,
  setActiveStudy: (activeStudy) => set({ activeStudy }),

  activeTool: 'windowLevel',
  setActiveTool: (activeTool) => set({ activeTool }),

  currentSlice: 0,
  totalSlices: 0,
  setSliceInfo: (current, total) => set({ currentSlice: current, totalSlices: total }),

  windowWidth: 400,
  windowCenter: 40,
  setWindowLevel: (windowWidth, windowCenter) => set({ windowWidth, windowCenter }),

  defaultWindowWidth: 400,
  defaultWindowCenter: 40,
  setDefaultWindowLevel: (defaultWindowWidth, defaultWindowCenter) =>
    set({ defaultWindowWidth, defaultWindowCenter }),

  zoom: 1,
  setZoom: (zoom) => set({ zoom }),

  initialZoom: 0,
  setInitialZoom: (initialZoom) => set({ initialZoom }),

  isInverted: false,
  setIsInverted: (isInverted) => set({ isInverted }),

  rotation: 0,
  setRotation: (rotation) => set({ rotation }),

  isFlippedH: false,
  setIsFlippedH: (isFlippedH) => set({ isFlippedH }),

  isCinePlaying: false,
  setIsCinePlaying: (isCinePlaying) => set({ isCinePlaying }),
  cineFps: 15,
  setCineFps: (cineFps) => set({ cineFps }),

  activeColormap: '',
  setActiveColormap: (activeColormap) => set({ activeColormap }),

  isLoading: false,
  setIsLoading: (isLoading) => set({ isLoading }),
  loadProgress: null,
  setLoadProgress: (loadProgress) => set({ loadProgress }),

  error: null,
  setError: (error) => set({ error }),

  metadataOpen: true,
  setMetadataOpen: (metadataOpen) => set({ metadataOpen }),

  isSharedView: false,
  setIsSharedView: (isSharedView) => set({ isSharedView }),

  reset: () =>
    set((state) => {
      revokeStudyUrls(state.studies);
      return {
        studies: [],
        activeSeries: null,
        activeStudy: null,
        activeTool: 'windowLevel',
        currentSlice: 0,
        totalSlices: 0,
        windowWidth: 400,
        windowCenter: 40,
        defaultWindowWidth: 400,
        defaultWindowCenter: 40,
        zoom: 1,
        initialZoom: 0,
        isInverted: false,
        rotation: 0,
        isFlippedH: false,
        isCinePlaying: false,
        cineFps: 15,
        activeColormap: '',
        isLoading: false,
        loadProgress: null,
        error: null,
        metadataOpen: true,
        isSharedView: false,
      };
    }),
}));
