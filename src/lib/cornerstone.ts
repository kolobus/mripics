import { init as csInit } from '@cornerstonejs/core';
import {
  init as toolsInit,
  addTool,
  ToolGroupManager,
  Enums as toolEnums,
  StackScrollTool,
  WindowLevelTool,
  ZoomTool,
  PanTool,
  LengthTool,
  AngleTool,
  EllipticalROITool,
} from '@cornerstonejs/tools';
import { init as dicomImageLoaderInit } from '@cornerstonejs/dicom-image-loader';

let initialized = false;

export const TOOL_GROUP_ID = 'dicomViewerToolGroup';

export async function initCornerstone(): Promise<void> {
  if (initialized) return;

  await csInit();
  await toolsInit();
  await dicomImageLoaderInit();

  // Register tools
  addTool(StackScrollTool);
  addTool(WindowLevelTool);
  addTool(ZoomTool);
  addTool(PanTool);
  addTool(LengthTool);
  addTool(AngleTool);
  addTool(EllipticalROITool);

  initialized = true;
}

export function createToolGroup(toolGroupId: string = TOOL_GROUP_ID) {
  // Destroy existing if present
  const existing = ToolGroupManager.getToolGroup(toolGroupId);
  if (existing) {
    ToolGroupManager.destroyToolGroup(toolGroupId);
  }

  const toolGroup = ToolGroupManager.createToolGroup(toolGroupId);
  if (!toolGroup) throw new Error('Failed to create tool group');

  toolGroup.addTool(StackScrollTool.toolName);
  toolGroup.addTool(WindowLevelTool.toolName);
  toolGroup.addTool(ZoomTool.toolName);
  toolGroup.addTool(PanTool.toolName);
  toolGroup.addTool(LengthTool.toolName);
  toolGroup.addTool(AngleTool.toolName);
  toolGroup.addTool(EllipticalROITool.toolName);

  // Default: scroll with mouse wheel, W/L with left click
  toolGroup.setToolActive(StackScrollTool.toolName, {
    bindings: [{ mouseButton: toolEnums.MouseBindings.Wheel }],
  });
  toolGroup.setToolActive(WindowLevelTool.toolName, {
    bindings: [{ mouseButton: toolEnums.MouseBindings.Primary }],
  });
  toolGroup.setToolActive(PanTool.toolName, {
    bindings: [{ mouseButton: toolEnums.MouseBindings.Auxiliary }],
  });
  toolGroup.setToolActive(ZoomTool.toolName, {
    bindings: [{ mouseButton: toolEnums.MouseBindings.Secondary }],
  });
  toolGroup.setToolPassive(LengthTool.toolName);
  toolGroup.setToolPassive(AngleTool.toolName);
  toolGroup.setToolPassive(EllipticalROITool.toolName);

  return toolGroup;
}

export function setActiveTool(
  tool: 'windowLevel' | 'zoom' | 'pan' | 'length' | 'angle' | 'ellipticalROI',
  toolGroupId: string = TOOL_GROUP_ID
) {
  const toolGroup = ToolGroupManager.getToolGroup(toolGroupId);
  if (!toolGroup) return;

  const toolMap: Record<string, string> = {
    windowLevel: WindowLevelTool.toolName,
    zoom: ZoomTool.toolName,
    pan: PanTool.toolName,
    length: LengthTool.toolName,
    angle: AngleTool.toolName,
    ellipticalROI: EllipticalROITool.toolName,
  };

  // Set all primary mouse tools passive first
  [
    WindowLevelTool.toolName,
    ZoomTool.toolName,
    PanTool.toolName,
    LengthTool.toolName,
    AngleTool.toolName,
    EllipticalROITool.toolName,
  ].forEach((name) => {
    try {
      toolGroup.setToolPassive(name);
    } catch {
      // ignore
    }
  });

  // Activate the selected tool on primary
  const toolName = toolMap[tool];
  if (toolName) {
    toolGroup.setToolActive(toolName, {
      bindings: [{ mouseButton: toolEnums.MouseBindings.Primary }],
    });
  }

  // Always keep scroll on wheel
  toolGroup.setToolActive(StackScrollTool.toolName, {
    bindings: [{ mouseButton: toolEnums.MouseBindings.Wheel }],
  });
}

export { toolEnums };
