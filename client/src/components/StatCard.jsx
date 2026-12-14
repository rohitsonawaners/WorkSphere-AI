export default function StatCard({ label, title, value, secondaryText, subtitle }) {
  const displayLabel = label || title;
  const displaySecondary = secondaryText || subtitle;

  return (
    <div className="rounded-md border border-slate-200 bg-white px-4 py-3.5 shadow-sm">
      <p className="text-xs font-medium text-slate-500">{displayLabel}</p>
      <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">{value ?? 0}</p>
      {displaySecondary && (
        <p className="mt-1 text-xs text-slate-500">{displaySecondary}</p>
      )}
    </div>
  );
}
