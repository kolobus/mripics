import {
  Sun,
  ZoomIn,
  Move,
  Ruler,
  RotateCcw,
  Maximize,
  ChevronDown,
  Contrast,
  RotateCw,
  FlipHorizontal,
  Download,
  Play,
  Pause,
  Triangle,
  Circle,
  Share2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { useStore } from '@/store';
import { setActiveTool as setCsActiveTool } from '@/lib/cornerstone';
import { WINDOW_PRESETS, COLORMAP_OPTIONS } from '@/lib/types';
import type { ActiveTool } from '@/lib/types';
import { getRenderingEngine } from '@cornerstonejs/core';
import type { Types as csTypes } from '@cornerstonejs/core';

const RENDERING_ENGINE_ID = 'dicomViewerEngine';
const VIEWPORT_ID = 'dicomViewerViewport';

function getViewport() {
  const engine = getRenderingEngine(RENDERING_ENGINE_ID);
  if (!engine) return null;
  return engine.getViewport(VIEWPORT_ID) as csTypes.IStackViewport | null;
}

export function Toolbar() {
  const navigate = useNavigate();
  const activeTool = useStore((s) => s.activeTool);
  const setActiveTool = useStore((s) => s.setActiveTool);
  const isInverted = useStore((s) => s.isInverted);
  const setIsInverted = useStore((s) => s.setIsInverted);
  const rotation = useStore((s) => s.rotation);
  const setRotation = useStore((s) => s.setRotation);
  const isFlippedH = useStore((s) => s.isFlippedH);
  const setIsFlippedH = useStore((s) => s.setIsFlippedH);
  const isCinePlaying = useStore((s) => s.isCinePlaying);
  const setIsCinePlaying = useStore((s) => s.setIsCinePlaying);
  const cineFps = useStore((s) => s.cineFps);
  const setCineFps = useStore((s) => s.setCineFps);
  const activeColormap = useStore((s) => s.activeColormap);
  const setActiveColormap = useStore((s) => s.setActiveColormap);
  const activeStudy = useStore((s) => s.activeStudy);
  const activeSeries = useStore((s) => s.activeSeries);
  const currentSlice = useStore((s) => s.currentSlice);
  const defaultWindowWidth = useStore((s) => s.defaultWindowWidth);
  const defaultWindowCenter = useStore((s) => s.defaultWindowCenter);
  const isSharedView = useStore((s) => s.isSharedView);

  const handleToolChange = (tool: ActiveTool) => {
    setActiveTool(tool);
    if (tool !== 'stackScroll') {
      setCsActiveTool(tool as 'windowLevel' | 'zoom' | 'pan' | 'length' | 'angle' | 'ellipticalROI');
    }
  };

  const handlePreset = (ww: number, wc: number) => {
    const viewport = getViewport();
    if (!viewport) return;
    viewport.setProperties({
      voiRange: { lower: wc - ww / 2, upper: wc + ww / 2 },
    });
    viewport.render();
  };

  const handleReset = () => {
    const viewport = getViewport();
    if (!viewport) return;
    viewport.resetCamera();
    viewport.resetProperties();
    // Reset to DICOM default W/L
    const ww = defaultWindowWidth;
    const wc = defaultWindowCenter;
    viewport.setProperties({
      voiRange: { lower: wc - ww / 2, upper: wc + ww / 2 },
    });
    viewport.render();
    setIsInverted(false);
    setRotation(0);
    setIsFlippedH(false);
    setActiveColormap('');
  };

  const handleFullscreen = () => {
    const el = document.getElementById('viewer-container');
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      el.requestFullscreen();
    }
  };

  const handleInvert = () => {
    const viewport = getViewport();
    if (!viewport) return;
    const newInvert = !isInverted;
    viewport.setProperties({ invert: newInvert });
    viewport.render();
    setIsInverted(newInvert);
  };

  const handleRotateCW = () => {
    const viewport = getViewport();
    if (!viewport) return;
    const newRotation = (rotation + 90) % 360;
    const vp = viewport as any;
    if (typeof vp.setRotation === 'function') {
      vp.setRotation(newRotation);
    } else {
      viewport.setProperties({ rotation: newRotation } as any);
    }
    viewport.render();
    setRotation(newRotation);
  };

  const handleFlipH = () => {
    const viewport = getViewport();
    if (!viewport) return;
    const newFlip = !isFlippedH;
    if (typeof (viewport as any).flip === 'function') {
      (viewport as any).flip({ flipHorizontal: true });
    } else {
      viewport.setProperties({ flipHorizontal: !isFlippedH } as any);
    }
    viewport.render();
    setIsFlippedH(newFlip);
  };

  const getExportFilename = (ext: string) => {
    const patientName = (activeStudy?.patientName ?? 'Unknown').replace(/\s+/g, '_');
    const seriesDesc = (activeSeries?.description ?? 'Series').replace(/\s+/g, '_');
    return `${patientName}_${seriesDesc}_slice${currentSlice}.${ext}`;
  };

  const handleExport = (format: 'png' | 'jpeg') => {
    const viewport = getViewport();
    if (!viewport) return;
    const element = viewport.element;
    const canvas = element.querySelector('canvas');
    if (!canvas) return;

    const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const quality = format === 'jpeg' ? 0.92 : undefined;
    const dataUrl = canvas.toDataURL(mimeType, quality);
    const link = document.createElement('a');
    link.download = getExportFilename(format);
    link.href = dataUrl;
    link.click();
  };

  const handleExportPdf = async () => {
    const viewport = getViewport();
    if (!viewport) return;
    const element = viewport.element;
    const canvas = element.querySelector('canvas');
    if (!canvas) return;

    const { jsPDF } = await import('jspdf');

    const imgData = canvas.toDataURL('image/jpeg', 0.95);
    const cw = canvas.width;
    const ch = canvas.height;

    // Fit image into A4 with margins
    const orientation = cw >= ch ? 'landscape' as const : 'portrait' as const;
    const pdf = new jsPDF({ orientation, unit: 'mm', format: 'a4' });
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const margin = 10;
    const maxW = pageW - margin * 2;
    const maxH = pageH - margin * 2 - 15; // extra space for text

    const scale = Math.min(maxW / cw, maxH / ch);
    const imgW = cw * scale;
    const imgH = ch * scale;
    const x = (pageW - imgW) / 2;
    const y = margin;

    pdf.addImage(imgData, 'JPEG', x, y, imgW, imgH);

    // Add info text below image
    pdf.setFontSize(8);
    pdf.setTextColor(100);
    const info = `${activeStudy?.patientName ?? 'Unknown'} | ${activeSeries?.description ?? ''} | Slice ${currentSlice} | Exported from MRI.pics`;
    pdf.text(info, pageW / 2, y + imgH + 5, { align: 'center' });
    pdf.text('For viewing purposes only — not a diagnostic tool.', pageW / 2, y + imgH + 9, { align: 'center' });

    pdf.save(getExportFilename('pdf'));
  };

  const handleCineToggle = () => {
    setIsCinePlaying(!isCinePlaying);
  };

  const handleColormapChange = (colormapName: string) => {
    const viewport = getViewport();
    if (!viewport) return;
    setActiveColormap(colormapName);
    if (colormapName === '') {
      // Reset to grayscale by removing colormap
      viewport.setProperties({ colormap: undefined });
    } else {
      viewport.setProperties({ colormap: { name: colormapName } });
    }
    viewport.render();
  };

  const interactionTools: { id: ActiveTool; icon: typeof Sun; label: string }[] = [
    { id: 'windowLevel', icon: Sun, label: 'Window/Level (W)' },
    { id: 'zoom', icon: ZoomIn, label: 'Zoom (Z)' },
    { id: 'pan', icon: Move, label: 'Pan (P)' },
    { id: 'length', icon: Ruler, label: 'Measure Length (M)' },
    { id: 'angle', icon: Triangle, label: 'Measure Angle (A)' },
    { id: 'ellipticalROI', icon: Circle, label: 'Elliptical ROI (E)' },
  ];

  return (
    <TooltipProvider delayDuration={200}>
      <div className="h-12 bg-zinc-900 border-b border-zinc-800 flex items-center px-3 gap-1 overflow-x-auto">
        {/* Group 1: W/L Presets & Colormap */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="text-zinc-300 hover:text-white hover:bg-zinc-800 gap-1 text-xs shrink-0">
              W/L
              <ChevronDown className="h-3 w-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="bg-zinc-900 border-zinc-700">
            {WINDOW_PRESETS.map((preset) => (
              <DropdownMenuItem
                key={preset.name}
                onClick={() => handlePreset(preset.windowWidth, preset.windowCenter)}
                className="text-zinc-200 focus:bg-zinc-800 focus:text-white text-xs"
              >
                {preset.name}
                <span className="ml-auto text-zinc-500 text-xs">
                  {preset.windowWidth}/{preset.windowCenter}
                </span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="text-zinc-300 hover:text-white hover:bg-zinc-800 gap-1 text-xs shrink-0">
              {COLORMAP_OPTIONS.find((c) => c.value === activeColormap)?.name ?? 'LUT'}
              <ChevronDown className="h-3 w-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="bg-zinc-900 border-zinc-700">
            {COLORMAP_OPTIONS.map((cm) => (
              <DropdownMenuItem
                key={cm.value}
                onClick={() => handleColormapChange(cm.value)}
                className={`text-zinc-200 focus:bg-zinc-800 focus:text-white text-xs ${activeColormap === cm.value ? 'bg-zinc-800' : ''}`}
              >
                {cm.name}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="w-px h-6 bg-zinc-700 mx-1 shrink-0" />

        {/* Group 2: Interaction Tools */}
        {interactionTools.map((tool) => (
          <Tooltip key={tool.id}>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleToolChange(tool.id)}
                className={`
                  h-8 w-8 p-0 shrink-0
                  ${activeTool === tool.id
                    ? 'bg-blue-600/30 text-blue-400 ring-1 ring-blue-500/50'
                    : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                  }
                `}
              >
                <tool.icon className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="text-xs">
              {tool.label}
            </TooltipContent>
          </Tooltip>
        ))}

        <div className="w-px h-6 bg-zinc-700 mx-1 shrink-0" />

        {/* Group 3: Actions — Invert, Rotate, Flip, Cine */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleInvert}
              className={`h-8 w-8 p-0 shrink-0 ${isInverted ? 'bg-blue-600/30 text-blue-400 ring-1 ring-blue-500/50' : 'text-zinc-400 hover:text-white hover:bg-zinc-800'}`}
            >
              <Contrast className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="text-xs">
            Invert (I)
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleRotateCW}
              className="h-8 w-8 p-0 shrink-0 text-zinc-400 hover:text-white hover:bg-zinc-800"
            >
              <RotateCw className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="text-xs">
            Rotate 90° CW (])
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleFlipH}
              className={`h-8 w-8 p-0 shrink-0 ${isFlippedH ? 'bg-blue-600/30 text-blue-400 ring-1 ring-blue-500/50' : 'text-zinc-400 hover:text-white hover:bg-zinc-800'}`}
            >
              <FlipHorizontal className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="text-xs">
            Flip Horizontal
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleCineToggle}
              className={`h-8 w-8 p-0 shrink-0 ${isCinePlaying ? 'bg-blue-600/30 text-blue-400 ring-1 ring-blue-500/50' : 'text-zinc-400 hover:text-white hover:bg-zinc-800'}`}
            >
              {isCinePlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="text-xs">
            Cine Play/Pause (Space)
          </TooltipContent>
        </Tooltip>

        {isCinePlaying && (
          <div className="flex items-center gap-1.5 shrink-0 ml-1">
            <span className="text-xs text-zinc-400 font-mono">{cineFps}fps</span>
            <input
              type="range"
              min={1}
              max={30}
              value={cineFps}
              onChange={(e) => setCineFps(Number(e.target.value))}
              className="w-16 h-1 accent-blue-500"
            />
          </div>
        )}

        <div className="flex-1" />

        {/* Group 4: Export, Fullscreen, Reset */}
        <DropdownMenu>
          <Tooltip>
            <TooltipTrigger asChild>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 p-0 px-1.5 shrink-0 text-zinc-400 hover:text-white hover:bg-zinc-800 gap-0.5"
                >
                  <Download className="h-4 w-4" />
                  <ChevronDown className="h-3 w-3" />
                </Button>
              </DropdownMenuTrigger>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="text-xs">
              Export Slice
            </TooltipContent>
          </Tooltip>
          <DropdownMenuContent className="bg-zinc-900 border-zinc-700">
            <DropdownMenuItem
              onClick={() => handleExport('png')}
              className="text-zinc-200 focus:bg-zinc-800 focus:text-white text-xs"
            >
              Export as PNG
              <span className="ml-auto text-zinc-500 text-xs">Lossless</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => handleExport('jpeg')}
              className="text-zinc-200 focus:bg-zinc-800 focus:text-white text-xs"
            >
              Export as JPEG
              <span className="ml-auto text-zinc-500 text-xs">Smaller</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={handleExportPdf}
              className="text-zinc-200 focus:bg-zinc-800 focus:text-white text-xs"
            >
              Export as PDF
              <span className="ml-auto text-zinc-500 text-xs">Printable</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {!isSharedView && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/share')}
                className="h-8 w-8 p-0 shrink-0 text-zinc-400 hover:text-white hover:bg-zinc-800"
              >
                <Share2 className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="text-xs">
              Share Study
            </TooltipContent>
          </Tooltip>
        )}

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleFullscreen}
              className="h-8 w-8 p-0 shrink-0 text-zinc-400 hover:text-white hover:bg-zinc-800"
            >
              <Maximize className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="text-xs">
            Fullscreen (F)
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleReset}
              className="h-8 w-8 p-0 shrink-0 text-zinc-400 hover:text-white hover:bg-zinc-800"
            >
              <RotateCcw className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="text-xs">
            Reset (R)
          </TooltipContent>
        </Tooltip>
      </div>
    </TooltipProvider>
  );
}
