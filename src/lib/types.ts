export interface Instance {
  instanceNumber: number;
  imageId: string;
  sopInstanceUID: string;
  rows?: number;
  columns?: number;
  sliceLocation?: number;
  windowCenter?: number;
  windowWidth?: number;
}

export interface Series {
  seriesUID: string;
  seriesNumber: number;
  description: string;
  modality: string;
  instances: Instance[];
  thumbnailImageId?: string;
}

export interface Study {
  studyUID: string;
  patientName: string;
  patientId: string;
  studyDate: string;
  studyDescription: string;
  modality: string;
  series: Series[];
}

export type ActiveTool = 'windowLevel' | 'zoom' | 'pan' | 'length' | 'angle' | 'ellipticalROI' | 'stackScroll';

export interface WindowPreset {
  name: string;
  windowWidth: number;
  windowCenter: number;
}

export const WINDOW_PRESETS: WindowPreset[] = [
  { name: 'Lung', windowWidth: 1500, windowCenter: -600 },
  { name: 'Bone', windowWidth: 2500, windowCenter: 480 },
  { name: 'Brain', windowWidth: 80, windowCenter: 40 },
  { name: 'Abdomen', windowWidth: 350, windowCenter: 40 },
  { name: 'Soft Tissue', windowWidth: 400, windowCenter: 50 },
  { name: 'Chest', windowWidth: 350, windowCenter: 50 },
];

export const COLORMAP_OPTIONS = [
  { name: 'Grayscale', value: '' },
  { name: 'Hot Iron', value: 'Hot Iron' },
  { name: 'Cool', value: 'Cool to Warm' },
  { name: 'PET', value: 'PET-Rainbow' },
] as const;
