import { getInitials } from '../utils/formatters';

const SIZES = {
  sm: 'h-7 w-7 text-[11px]',
  md: 'h-8 w-8 text-xs',
  lg: 'h-10 w-10 text-sm',
};

export default function Avatar({ name = '', size = 'md', className = '' }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-100 font-semibold text-slate-700 ${SIZES[size] || SIZES.md} ${className}`}
    >
      {getInitials(name)}
    </span>
  );
}
