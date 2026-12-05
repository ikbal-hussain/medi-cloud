import { Activity } from 'lucide-react';

interface BrandMarkProps {
  /** `light` for dark backgrounds (the footer); `adaptive` follows dark mode (the signed-in app). */
  tone?: 'dark' | 'light' | 'adaptive';
  /** Show only the logo on the narrowest phones (under 360 px), where the name crowds the buttons beside it. */
  compact?: boolean;
}

/** The Medi Cloud logo and name, used wherever the brand appears so it looks the same everywhere. */
export default function BrandMark({ tone = 'dark', compact = false }: BrandMarkProps) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-600 text-white shadow-sm">
        <Activity className="h-5 w-5" aria-hidden="true" />
      </span>
      <span
        className={`whitespace-nowrap text-lg font-bold tracking-tight ${tone === 'light' ? 'text-white' : tone === 'adaptive' ? 'text-slate-900 dark:text-white' : 'text-slate-900'} ${compact ? 'max-[359px]:hidden' : ''}`}
      >
        Medi Cloud
      </span>
    </span>
  );
}
