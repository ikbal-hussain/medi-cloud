import { Activity } from 'lucide-react';

interface BrandMarkProps {
  /** `light` for dark backgrounds (the footer). */
  tone?: 'dark' | 'light';
}

/** The Medi Cloud logo and name, used wherever the brand appears so it looks the same everywhere. */
export default function BrandMark({ tone = 'dark' }: BrandMarkProps) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-600 text-white shadow-sm">
        <Activity className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className={`text-lg font-bold tracking-tight ${tone === 'light' ? 'text-white' : 'text-slate-900'}`}>
        Medi Cloud
      </span>
    </span>
  );
}
