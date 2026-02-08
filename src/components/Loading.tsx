export function Loading() {
  return (
    <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center">
      <div className="text-center">
        <div className="w-8 h-8 border-2 border-zinc-700 border-t-blue-500 rounded-full animate-spin mx-auto mb-3" />
        <p className="text-sm text-zinc-500">Loading...</p>
      </div>
    </div>
  );
}
