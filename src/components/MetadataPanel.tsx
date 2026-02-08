import { useStore } from '@/store';
import { useNavigate } from 'react-router-dom';
import { Info, ChevronLeft, ChevronRight, Share2, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function MetadataPanel() {
  const navigate = useNavigate();
  const activeStudy = useStore((s) => s.activeStudy);
  const activeSeries = useStore((s) => s.activeSeries);
  const metadataOpen = useStore((s) => s.metadataOpen);
  const setMetadataOpen = useStore((s) => s.setMetadataOpen);
  const isSharedView = useStore((s) => s.isSharedView);

  if (!metadataOpen) {
    return (
      <div className="bg-zinc-900 border-l border-zinc-800 flex flex-col">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setMetadataOpen(true)}
          className="h-12 w-10 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-none"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  return (
    <div className="w-64 bg-zinc-900 border-l border-zinc-800 flex flex-col overflow-hidden">
      <div className="px-3 py-3 border-b border-zinc-800 flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
          <Info className="h-3.5 w-3.5" />
          Info
        </h2>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setMetadataOpen(false)}
          className="h-6 w-6 p-0 text-zinc-500 hover:text-white hover:bg-zinc-800"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {activeStudy && (
          <MetadataSection title="Patient">
            <MetadataRow label="Name" value={activeStudy.patientName} />
            <MetadataRow label="ID" value={activeStudy.patientId} />
          </MetadataSection>
        )}

        {activeStudy && (
          <MetadataSection title="Study">
            <MetadataRow label="Date" value={activeStudy.studyDate} />
            <MetadataRow label="Description" value={activeStudy.studyDescription} />
            <MetadataRow label="Modality" value={activeStudy.modality} />
          </MetadataSection>
        )}

        {activeSeries && (
          <MetadataSection title="Series">
            <MetadataRow label="Description" value={activeSeries.description} />
            <MetadataRow label="Modality" value={activeSeries.modality} />
            <MetadataRow
              label="Images"
              value={String(activeSeries.instances.length)}
            />
            {activeSeries.instances[0]?.rows != null && activeSeries.instances[0]?.columns != null &&
              !isNaN(activeSeries.instances[0].rows) && !isNaN(activeSeries.instances[0].columns) &&
              activeSeries.instances[0].rows > 0 && activeSeries.instances[0].columns > 0 && (
              <MetadataRow
                label="Size"
                value={`${activeSeries.instances[0].columns}×${activeSeries.instances[0].rows}`}
              />
            )}
          </MetadataSection>
        )}
      </div>

      {/* Share CTA */}
      {!isSharedView && (
        <div className="p-3 border-t border-zinc-800">
          <div className="bg-zinc-800/50 rounded-lg p-3 border border-zinc-700/50">
            <div className="flex items-center gap-2 mb-2">
              <Share2 className="h-4 w-4 text-zinc-400" />
              <span className="text-sm font-medium text-zinc-300">Share Study</span>
            </div>
            <p className="text-xs text-zinc-500 mb-3">
              Send a secure link. Encrypted in your browser.
            </p>
            <Button
              onClick={() => navigate('/share')}
              variant="ghost"
              className="w-full text-sm h-8 bg-zinc-700/50 hover:bg-zinc-600/50 text-zinc-300 hover:text-zinc-100"
            >
              <Lock className="h-3.5 w-3.5 mr-1.5" />
              Encrypt & Share
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function MetadataSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <h3 className="text-xs font-semibold text-zinc-300 mb-2 uppercase tracking-wider">
        {title}
      </h3>
      <div className="space-y-1.5">{children}</div>
    </div>
  );
}

function MetadataRow({ label, value }: { label: string; value: string }) {
  if (!value) return null;

  return (
    <div>
      <span className="text-xs text-zinc-500">{label}</span>
      <p className="text-sm text-zinc-200 break-words">{value}</p>
    </div>
  );
}
