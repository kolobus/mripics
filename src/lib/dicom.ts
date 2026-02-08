import dicomParser from 'dicom-parser';
import type { Study, Series, Instance } from './types';

/** Check if a buffer starts with valid DICOM (DICM magic at offset 128) */
export function isDicomFile(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 132) return false;
  const view = new DataView(buffer);
  const magic =
    String.fromCharCode(view.getUint8(128)) +
    String.fromCharCode(view.getUint8(129)) +
    String.fromCharCode(view.getUint8(130)) +
    String.fromCharCode(view.getUint8(131));
  return magic === 'DICM';
}

function getString(dataSet: dicomParser.DataSet, tag: string): string {
  try {
    const val = dataSet.string(tag);
    return val?.trim() ?? '';
  } catch {
    return '';
  }
}

function getFloat(dataSet: dicomParser.DataSet, tag: string): number | undefined {
  try {
    const val = dataSet.floatString(tag);
    return val ?? undefined;
  } catch {
    return undefined;
  }
}

function getInt(dataSet: dicomParser.DataSet, tag: string): number | undefined {
  try {
    const val = dataSet.intString(tag);
    return val ?? undefined;
  } catch {
    return undefined;
  }
}

function formatDate(raw: string): string {
  if (!raw || raw.length < 8) return raw;
  const y = raw.substring(0, 4);
  const m = raw.substring(4, 6);
  const d = raw.substring(6, 8);
  return `${y}-${m}-${d}`;
}

function formatPatientName(raw: string): string {
  if (!raw) return 'Unknown';
  return raw.replace(/\^/g, ' ').trim() || 'Unknown';
}

interface ParsedDicom {
  studyUID: string;
  seriesUID: string;
  sopInstanceUID: string;
  patientName: string;
  patientId: string;
  studyDate: string;
  studyDescription: string;
  seriesDescription: string;
  seriesNumber: number;
  instanceNumber: number;
  modality: string;
  rows: number | undefined;
  columns: number | undefined;
  sliceLocation: number | undefined;
  windowCenter: number | undefined;
  windowWidth: number | undefined;
  imageId: string;
}

/** Size of the header slice we read for metadata parsing (32KB covers all standard DICOM headers) */
const HEADER_SLICE_SIZE = 32 * 1024;
/** Number of files to process in parallel */
const BATCH_SIZE = 20;
/** Modalities that are not displayable images */
const NON_IMAGE_MODALITIES = new Set(['SR', 'PR', 'KO', 'AU', 'DOC', 'FID']);

/**
 * Parse DICOM metadata from a header-only buffer.
 * The Object URL is created from the original File (zero-copy reference).
 */
export function parseDicomFile(file: File, headerBuffer: ArrayBuffer): ParsedDicom | null {
  try {
    const byteArray = new Uint8Array(headerBuffer);
    // untilTag stops parsing early — we only need metadata, not pixel data
    const dataSet = dicomParser.parseDicom(byteArray, { untilTag: 'x7fe00010' });

    const studyUID = getString(dataSet, 'x0020000d');
    const seriesUID = getString(dataSet, 'x0020000e');
    const sopInstanceUID = getString(dataSet, 'x00080018');

    if (!studyUID || !seriesUID) return null;

    const modality = getString(dataSet, 'x00080060').toUpperCase();
    // Skip non-displayable modalities (Presentation States, Key Objects, etc.)
    // SR is handled separately as text
    if (NON_IMAGE_MODALITIES.has(modality) && modality !== 'SR') return null;

    // Object URL from the FULL file (not the header slice) — Cornerstone needs full pixel data
    const objectUrl = URL.createObjectURL(file);
    const imageId = `wadouri:${objectUrl}`;

    return {
      studyUID,
      seriesUID,
      sopInstanceUID,
      patientName: formatPatientName(getString(dataSet, 'x00100010')),
      patientId: getString(dataSet, 'x00100020'),
      studyDate: formatDate(getString(dataSet, 'x00080020')),
      studyDescription: getString(dataSet, 'x00081030'),
      seriesDescription: getString(dataSet, 'x0008103e'),
      seriesNumber: getInt(dataSet, 'x00200011') ?? 0,
      instanceNumber: getInt(dataSet, 'x00200013') ?? 0,
      modality,
      rows: getInt(dataSet, 'x00280010') ?? undefined,
      columns: getInt(dataSet, 'x00280011') ?? undefined,
      sliceLocation: getFloat(dataSet, 'x00201041') ?? undefined,
      windowCenter: getFloat(dataSet, 'x00281050') ?? undefined,
      windowWidth: getFloat(dataSet, 'x00281051') ?? undefined,
      imageId,
    };
  } catch {
    return null;
  }
}

export function groupIntoStudies(parsed: ParsedDicom[]): Study[] {
  const studyMap = new Map<string, {
    info: ParsedDicom;
    seriesMap: Map<string, { info: ParsedDicom; instances: Instance[] }>;
  }>();

  for (const p of parsed) {
    if (!studyMap.has(p.studyUID)) {
      studyMap.set(p.studyUID, { info: p, seriesMap: new Map() });
    }
    const study = studyMap.get(p.studyUID)!;

    if (!study.seriesMap.has(p.seriesUID)) {
      study.seriesMap.set(p.seriesUID, { info: p, instances: [] });
    }
    const series = study.seriesMap.get(p.seriesUID)!;

    series.instances.push({
      instanceNumber: p.instanceNumber,
      imageId: p.imageId,
      sopInstanceUID: p.sopInstanceUID,
      rows: p.rows,
      columns: p.columns,
      sliceLocation: p.sliceLocation,
      windowCenter: p.windowCenter,
      windowWidth: p.windowWidth,
    });
  }

  const studies: Study[] = [];

  for (const [studyUID, studyData] of studyMap) {
    const seriesList: Series[] = [];

    for (const [seriesUID, seriesData] of studyData.seriesMap) {
      seriesData.instances.sort((a, b) => {
        if (a.sliceLocation !== undefined && b.sliceLocation !== undefined) {
          return a.sliceLocation - b.sliceLocation;
        }
        return a.instanceNumber - b.instanceNumber;
      });

      const middleIdx = Math.floor(seriesData.instances.length / 2);

      seriesList.push({
        seriesUID,
        seriesNumber: seriesData.info.seriesNumber,
        description: seriesData.info.seriesDescription || `Series ${seriesData.info.seriesNumber}`,
        modality: seriesData.info.modality,
        instances: seriesData.instances,
        thumbnailImageId: seriesData.instances[middleIdx]?.imageId,
      });
    }

    seriesList.sort((a, b) => a.seriesNumber - b.seriesNumber);

    studies.push({
      studyUID,
      patientName: studyData.info.patientName,
      patientId: studyData.info.patientId,
      studyDate: studyData.info.studyDate,
      studyDescription: studyData.info.studyDescription,
      modality: studyData.info.modality,
      series: seriesList,
    });
  }

  return studies;
}

/** Extract text content from a DICOM SR (Structured Report) file */
export async function parseSRContent(file: File): Promise<string> {
  try {
    const buffer = await file.arrayBuffer();
    const byteArray = new Uint8Array(buffer);
    const dataSet = dicomParser.parseDicom(byteArray);

    const lines: string[] = [];

    // Try to get completion flag, verification, etc.
    const completionFlag = getString(dataSet, 'x0040a491');
    const verificationFlag = getString(dataSet, 'x0040a493');
    if (completionFlag) lines.push(`Status: ${completionFlag}`);
    if (verificationFlag) lines.push(`Verification: ${verificationFlag}`);

    // Extract text from Content Sequence (0040,A730) recursively
    function extractText(element: dicomParser.Element, depth = 0) {
      if (!element.items) return;
      for (const item of element.items) {
        if (!item.dataSet) continue;
        const ds = item.dataSet;

        // Concept name
        const conceptSeq = ds.elements['x0040a043'];
        let label = '';
        if (conceptSeq?.items?.[0]?.dataSet) {
          label = getString(conceptSeq.items[0].dataSet as any, 'x00080104'); // CodeMeaning
        }

        // Text value
        const textValue = getString(ds, 'x0040a160');
        // Person name
        const personName = getString(ds, 'x0040a123');
        // UID ref
        const uidRef = getString(ds, 'x0040a124');
        // DateTime
        const dateTime = getString(ds, 'x0040a120');
        // Numeric
        const numericValue = getString(ds, 'x0040a30a');

        const prefix = '  '.repeat(depth);
        const content = textValue || personName || uidRef || dateTime || numericValue;

        if (label && content) {
          lines.push(`${prefix}${label}: ${content}`);
        } else if (label) {
          lines.push(`${prefix}${label}`);
        } else if (content) {
          lines.push(`${prefix}${content}`);
        }

        // Recurse into nested content sequence
        const nestedSeq = ds.elements['x0040a730'];
        if (nestedSeq) {
          extractText(nestedSeq, depth + 1);
        }
      }
    }

    const contentSeq = dataSet.elements['x0040a730'];
    if (contentSeq) {
      extractText(contentSeq);
    }

    // Fallback: try TextValue at root level
    if (lines.length <= 2) {
      const rootText = getString(dataSet, 'x0040a160');
      if (rootText) lines.push(rootText);
    }

    return lines.join('\n') || 'No text content found in this report.';
  } catch {
    return 'Failed to parse structured report.';
  }
}

export interface ParseProgress {
  total: number;
  current: number;
  parsed: number;
  errors: number;
}

/** Process a single file: read header slice → parse DICOM metadata */
async function processFile(file: File): Promise<ParsedDicom | null> {
  // Read only the header portion for metadata parsing
  const slice = file.slice(0, Math.min(file.size, HEADER_SLICE_SIZE));
  const headerBuffer = await slice.arrayBuffer();

  if (!isDicomFile(headerBuffer)) {
    // Try parsing anyway — some DICOM files lack the preamble
    return parseDicomFile(file, headerBuffer);
  }

  return parseDicomFile(file, headerBuffer);
}

export async function parseFiles(
  files: File[],
  onProgress?: (progress: ParseProgress) => void,
  onFirstSeriesReady?: (studies: Study[]) => void
): Promise<{ studies: Study[]; errors: number }> {
  const parsed: ParsedDicom[] = [];
  let errors = 0;
  const total = files.length;
  let firstSeriesFired = false;

  // Process files in parallel batches
  for (let batchStart = 0; batchStart < files.length; batchStart += BATCH_SIZE) {
    const batchEnd = Math.min(batchStart + BATCH_SIZE, files.length);
    const batch = files.slice(batchStart, batchEnd);

    const results = await Promise.allSettled(
      batch.map((file) => processFile(file))
    );

    for (const result of results) {
      if (result.status === 'fulfilled' && result.value) {
        parsed.push(result.value);
      } else if (result.status === 'rejected') {
        errors++;
      }
      // null results (non-DICOM files) are silently skipped
    }

    if (onProgress) {
      onProgress({ total, current: batchEnd, parsed: parsed.length, errors });
    }

    // Fire callback when first series has enough images to display
    if (!firstSeriesFired && onFirstSeriesReady && parsed.length >= 10) {
      const earlyStudies = groupIntoStudies(parsed);
      if (earlyStudies.length > 0 && earlyStudies[0].series[0]?.instances.length >= 5) {
        firstSeriesFired = true;
        onFirstSeriesReady(earlyStudies);
      }
    }

    // Yield to main thread between batches
    await new Promise((r) => setTimeout(r, 0));
  }

  const studies = groupIntoStudies(parsed);
  return { studies, errors };
}
