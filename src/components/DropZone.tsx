import { useCallback, useRef, useState } from 'react';
import { Upload, FolderOpen, FileUp, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { useStore } from '@/store';
import { unzip } from 'fflate';
import { useNavigate } from 'react-router-dom';

type DropState = 'idle' | 'dragover' | 'loading' | 'error';

export function DropZone() {
  const [dropState, setDropState] = useState<DropState>('idle');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const {
    setStudies,
    setActiveSeries,
    setActiveStudy,
    setIsLoading,
    setLoadProgress,
    loadProgress,
    isLoading,
    error,
    setError,
    setIsSharedView,
  } = useStore();

  const navigate = useNavigate();

  const processFiles = useCallback(
    async (fileList: File[]) => {
      if (fileList.length === 0) return;

      setDropState('loading');
      setIsLoading(true);
      setError(null);
      setLoadProgress({ current: 0, total: fileList.length, parsed: 0, errors: 0 });

      try {
        // Check for ZIP files and extract
        let allFiles: File[] = [];
        for (const file of fileList) {
          if (
            file.name.toLowerCase().endsWith('.zip') ||
            file.type === 'application/zip'
          ) {
            try {
              const buffer = await file.arrayBuffer();
              if (buffer.byteLength > 2 * 1024 * 1024 * 1024) {
                throw new Error('ZIP file too large (max 2GB)');
              }
              const unzipped = await new Promise<Record<string, Uint8Array>>((resolve, reject) => {
                unzip(new Uint8Array(buffer), (err, data) => {
                  if (err) reject(err);
                  else resolve(data);
                });
              });
              for (const [path, data] of Object.entries(unzipped)) {
                if (path.endsWith('/')) continue; // skip directories
                const blob = new Blob([data.buffer as ArrayBuffer]);
                const extractedFile = new File([blob], path.split('/').pop() || path, {
                  type: 'application/dicom',
                });
                allFiles.push(extractedFile);
              }
            } catch {
              // If ZIP extraction fails, try as regular file
              allFiles.push(file);
            }
          } else {
            allFiles.push(file);
          }
        }

        setLoadProgress({ current: 0, total: allFiles.length, parsed: 0, errors: 0 });

        let navigated = false;

        // Dynamic import to avoid loading Cornerstone on landing
        const { parseFiles } = await import('@/lib/dicom');
        const { studies, errors } = await parseFiles(
          allFiles,
          (progress) => {
            setLoadProgress(progress);
          },
          // Progressive: navigate as soon as first series is ready
          (earlyStudies) => {
            if (navigated) return;
            navigated = true;
            setStudies(earlyStudies);
            const firstStudy = earlyStudies[0];
            const firstSeries = firstStudy.series[0];
            setActiveStudy(firstStudy);
            setActiveSeries(firstSeries);
            navigate('/view');
          }
        );

        if (studies.length === 0) {
          setError(
            'No DICOM images found in these files. Look for a folder named DICOM on your disc, or files with .dcm extension.'
          );
          setDropState('error');
          setIsLoading(false);
          return;
        }

        // Update with complete data (adds remaining series/instances)
        setStudies(studies);
        if (!navigated) {
          const firstStudy = studies[0];
          const firstSeries = firstStudy.series[0];
          setActiveStudy(firstStudy);
          setActiveSeries(firstSeries);
          navigate('/view');
        }

        if (errors > 0) {
          console.warn(`Loaded with ${errors} errors`);
        }

        setIsLoading(false);
        setDropState('idle');
      } catch (err) {
        console.error('Failed to parse files:', err);
        setError('Failed to read the files. Please try again.');
        setDropState('error');
        setIsLoading(false);
      }
    },
    [setStudies, setActiveSeries, setActiveStudy, setIsLoading, setLoadProgress, setError, navigate]
  );

  const handleLoadDemo = useCallback(async () => {
    if (isLoading) return;
    setDropState('loading');
    setIsLoading(true);
    setError(null);
    setIsSharedView(true); // Hide share button for demo
    setLoadProgress({ current: 0, total: 1, parsed: 0, errors: 0 });

    try {
      const response = await fetch('/demo/sample.zip');
      if (!response.ok) throw new Error('Failed to download demo');
      const buffer = await response.arrayBuffer();

      const unzipped = await new Promise<Record<string, Uint8Array>>((resolve, reject) => {
        unzip(new Uint8Array(buffer), (err, data) => {
          if (err) reject(err);
          else resolve(data);
        });
      });

      const files: File[] = [];
      for (const [path, data] of Object.entries(unzipped)) {
        if (path.endsWith('/')) continue;
        const blob = new Blob([data.buffer as ArrayBuffer]);
        files.push(new File([blob], path.split('/').pop() || path, { type: 'application/dicom' }));
      }

      processFiles(files);
    } catch (err) {
      console.error('Failed to load demo:', err);
      setError('Failed to load demo scan. Please try again.');
      setDropState('error');
      setIsLoading(false);
    }
  }, [isLoading, processFiles, setIsLoading, setError, setLoadProgress, setIsSharedView]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDropState('dragover');
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDropState('idle');
  }, []);

  const handleDrop = useCallback(
    async (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();

      const items = e.dataTransfer.items;
      const files: File[] = [];

      // Handle folder drops via webkitGetAsEntry
      const entries: FileSystemEntry[] = [];
      for (let i = 0; i < items.length; i++) {
        const entry = items[i].webkitGetAsEntry?.();
        if (entry) entries.push(entry);
      }

      if (entries.length > 0) {
        const allFiles = await readEntries(entries);
        processFiles(allFiles);
        return;
      }

      // Fallback: simple file list
      for (let i = 0; i < e.dataTransfer.files.length; i++) {
        files.push(e.dataTransfer.files[i]);
      }
      processFiles(files);
    },
    [processFiles]
  );

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files || []);
      processFiles(files);
      // Reset input
      e.target.value = '';
    },
    [processFiles]
  );

  const progressPercent = loadProgress
    ? Math.round((loadProgress.current / Math.max(loadProgress.total, 1)) * 100)
    : 0;

  return (
    <>
    <div
      className={`
        relative rounded-2xl border-2 border-dashed transition-all duration-300 ease-in-out
        ${dropState === 'dragover'
          ? 'border-primary bg-primary/5 scale-[1.02] shadow-lg shadow-primary/10'
          : dropState === 'error'
            ? 'border-destructive bg-destructive/5'
            : dropState === 'loading'
              ? 'border-primary/50 bg-primary/5'
              : 'border-muted-foreground/25 hover:border-muted-foreground/40 hover:bg-muted/50'
        }
      `}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className="flex flex-col items-center justify-center px-8 py-16 text-center">
        {isLoading ? (
          <>
            <Loader2 className="h-12 w-12 text-primary animate-spin mb-4" />
            <p className="text-lg font-medium text-foreground mb-2">
              Parsing DICOM files...
            </p>
            {loadProgress && (
              <div className="w-full max-w-xs space-y-2">
                <Progress value={progressPercent} className="h-2" />
                <p className="text-sm text-muted-foreground">
                  {loadProgress.current} of {loadProgress.total} files
                  {loadProgress.parsed > 0 && ` · ${loadProgress.parsed} images found`}
                </p>
              </div>
            )}
          </>
        ) : error ? (
          <>
            <div className="h-12 w-12 rounded-full bg-destructive/10 flex items-center justify-center mb-4">
              <span className="text-2xl">⚠️</span>
            </div>
            <p className="text-lg font-medium text-foreground mb-2">
              No DICOM images found
            </p>
            <p className="text-sm text-muted-foreground max-w-md mb-4">{error}</p>
            <Button
              variant="outline"
              onClick={() => {
                setError(null);
                setDropState('idle');
              }}
            >
              Try again
            </Button>
          </>
        ) : (
          <>
            <div className="h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-6">
              <Upload className="h-8 w-8 text-primary" />
            </div>
            <p className="text-xl font-semibold text-foreground mb-2">
              Drag & drop DICOM files here
            </p>
            <p className="text-sm text-muted-foreground mb-6">
              Files, folders, or .zip archives
            </p>
            <div className="flex flex-wrap gap-3 justify-center">
              <Button
                variant="default"
                onClick={() => fileInputRef.current?.click()}
                className="gap-2"
              >
                <FileUp className="h-4 w-4" />
                Select Files
              </Button>
              <Button
                variant="outline"
                onClick={() => folderInputRef.current?.click()}
                className="gap-2"
              >
                <FolderOpen className="h-4 w-4" />
                Select Folder
              </Button>
            </div>
            <button
              onClick={handleLoadDemo}
              disabled={isLoading}
              className="mt-5 text-sm text-primary/70 hover:text-primary transition font-medium"
            >
              👀 or try a demo scan
            </button>
            <p className="mt-6 text-xs text-muted-foreground/60">
              🔒 Everything stays in your browser. Nothing is uploaded unless you choose to share.
            </p>
          </>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="*/*"
        className="hidden"
        onChange={handleFileSelect}
      />
      <input
        ref={folderInputRef}
        type="file"
        // @ts-expect-error webkitdirectory is a non-standard attribute
        webkitdirectory=""
        directory=""
        multiple
        className="hidden"
        onChange={handleFileSelect}
      />
    </div>
    <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded-lg px-4 py-2 mt-4 text-center">
      ⚠️ For viewing purposes only — not a diagnostic tool. Always consult your healthcare provider.
    </p>
    </>
  );
}

// Read all entries from a directory reader (handles batching)
async function readAllDirEntries(reader: FileSystemDirectoryReader): Promise<FileSystemEntry[]> {
  const entries: FileSystemEntry[] = [];
  let batch: FileSystemEntry[];
  do {
    batch = await new Promise<FileSystemEntry[]>((resolve, reject) => {
      reader.readEntries(resolve, reject);
    });
    entries.push(...batch);
  } while (batch.length > 0);
  return entries;
}

// Recursively read file entries from drag & drop
async function readEntries(entries: FileSystemEntry[]): Promise<File[]> {
  const files: File[] = [];

  async function readEntry(entry: FileSystemEntry): Promise<void> {
    if (entry.isFile) {
      const fileEntry = entry as FileSystemFileEntry;
      const file = await new Promise<File>((resolve, reject) => {
        fileEntry.file(resolve, reject);
      });
      files.push(file);
    } else if (entry.isDirectory) {
      const dirEntry = entry as FileSystemDirectoryEntry;
      const reader = dirEntry.createReader();
      const subEntries = await readAllDirEntries(reader);
      for (const subEntry of subEntries) {
        await readEntry(subEntry);
      }
    }
  }

  for (const entry of entries) {
    await readEntry(entry);
  }

  return files;
}
