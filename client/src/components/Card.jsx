export default function Card({ children, className = '', padding = 'p-5' }) {
  return (
    <div className={`rounded-md border border-slate-200 bg-white shadow-sm ${padding} ${className}`}>
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action, className = '' }) {
  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 ${className}`}>
      <div>
        <h2 className="text-base font-medium text-slate-900">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}
