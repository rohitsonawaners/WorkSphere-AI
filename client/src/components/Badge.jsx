const TONES = {
  success: {
    wrap: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dot: 'bg-emerald-600',
  },
  warning: {
    wrap: 'bg-amber-50 text-amber-800 border-amber-200',
    dot: 'bg-amber-500',
  },
  danger: {
    wrap: 'bg-red-50 text-red-700 border-red-200',
    dot: 'bg-red-600',
  },
  neutral: {
    wrap: 'bg-slate-100 text-slate-700 border-slate-200',
    dot: 'bg-slate-500',
  },
  info: {
    wrap: 'bg-blue-50 text-blue-700 border-blue-200',
    dot: 'bg-blue-600',
  },
};

export default function Badge({ children, tone = 'neutral', showDot = true, className = '' }) {
  const palette = TONES[tone] || TONES.neutral;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium ${palette.wrap} ${className}`}
    >
      {showDot && <span className={`h-1.5 w-1.5 rounded-full ${palette.dot}`} />}
      {children}
    </span>
  );
}
