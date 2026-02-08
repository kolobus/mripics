import { useState } from 'react';
import { useParams } from 'react-router-dom';

const SHARE_API = import.meta.env.VITE_SHARE_API || '';

type Stage = 'confirm' | 'deleting' | 'done' | 'error';

export function DeleteStudy() {
  const { studyId } = useParams<{ studyId: string }>();
  const [stage, setStage] = useState<Stage>('confirm');
  const [error, setError] = useState('');

  const handleDelete = async () => {
    try {
      setStage('deleting');

      const deleteSecret = window.location.hash.slice(1);
      if (!deleteSecret) throw new Error('Missing delete secret in URL');

      const res = await fetch(`${SHARE_API}/api/share/${studyId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deleteSecret }),
      });

      if (res.status === 404) throw new Error('Study not found or already deleted');
      if (res.status === 403) throw new Error('Invalid delete link');
      if (!res.ok) throw new Error('Failed to delete');

      setStage('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
      setStage('error');
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center p-4">
      <div className="max-w-sm w-full text-center">
        {stage === 'confirm' && (
          <>
            <div className="text-4xl mb-4">🗑️</div>
            <h2 className="text-lg font-semibold mb-2">Delete shared study?</h2>
            <p className="text-sm text-zinc-400 mb-6">
              This will permanently remove the encrypted study from our servers.
              Anyone with the view link will no longer be able to access it.
            </p>
            <button
              onClick={handleDelete}
              className="w-full py-2.5 bg-red-600 hover:bg-red-700 rounded-md text-sm font-medium transition-colors"
            >
              Yes, delete it
            </button>
            <a
              href="/"
              className="block mt-3 text-sm text-zinc-400 hover:text-white transition-colors"
            >
              Cancel
            </a>
          </>
        )}

        {stage === 'deleting' && (
          <>
            <div className="text-4xl mb-4">⏳</div>
            <p className="text-sm text-zinc-400">Deleting...</p>
          </>
        )}

        {stage === 'done' && (
          <>
            <div className="text-4xl mb-4">✓</div>
            <h2 className="text-lg font-semibold mb-2">Study deleted</h2>
            <p className="text-sm text-zinc-400 mb-6">
              The encrypted data has been permanently removed.
            </p>
            <a
              href="/"
              className="text-sm text-blue-400 hover:text-blue-300"
            >
              ← Go to MRI.pics
            </a>
          </>
        )}

        {stage === 'error' && (
          <>
            <div className="text-4xl mb-4">⚠️</div>
            <h2 className="text-lg font-semibold mb-2">Error</h2>
            <p className="text-sm text-red-400 mb-6">{error}</p>
            <button
              onClick={() => { setStage('confirm'); setError(''); }}
              className="text-sm text-blue-400 hover:text-blue-300"
            >
              Try again
            </button>
          </>
        )}
      </div>
    </div>
  );
}
