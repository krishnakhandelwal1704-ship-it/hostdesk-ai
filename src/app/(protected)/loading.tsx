export default function ProtectedLoading() {
  return (
    <div className="space-y-4 p-6">
      <div className="h-7 w-56 rounded-md bg-slate-200 animate-pulse" />
      <div className="h-4 w-80 rounded-md bg-slate-100 animate-pulse" />
      <div className="space-y-3 pt-2">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-20 rounded-lg border border-slate-200 bg-white animate-pulse"
          />
        ))}
      </div>
    </div>
  );
}
