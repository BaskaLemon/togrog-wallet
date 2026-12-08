import type { ComponentProps, ReactNode } from 'react';

const cx = (...classes: (string | false | null | undefined)[]) => classes.filter(Boolean).join(' ');

export function Card({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cx('rounded-3xl border border-stone-200 bg-white p-6', className)} {...props} />;
}

export function Button({
  variant = 'primary',
  className,
  ...props
}: ComponentProps<'button'> & { variant?: 'primary' | 'accent' | 'secondary' | 'danger' | 'ghost' }) {
  return (
    <button
      className={cx(
        'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
        variant === 'primary' && 'bg-ink text-paper hover:bg-ink-soft focus-visible:outline-ink',
        variant === 'accent' && 'bg-saffron font-bold text-ink hover:bg-[#f5c56a] focus-visible:outline-ink',
        variant === 'secondary' && 'border border-stone-300 bg-white text-stone-800 hover:bg-stone-100',
        variant === 'danger' && 'bg-red-600 text-white hover:bg-red-500 focus-visible:outline-red-600',
        variant === 'ghost' && 'text-stone-600 hover:bg-stone-100 hover:text-stone-900',
        className,
      )}
      {...props}
    />
  );
}

export function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-stone-700">{label}</span>
      {children}
      {error ? (
        <span role="alert" className="block text-sm text-red-600">
          {error}
        </span>
      ) : hint ? (
        <span className="block text-sm text-stone-500">{hint}</span>
      ) : null}
    </label>
  );
}

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      className={cx(
        'block min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-stone-900 placeholder:text-stone-400 focus:border-ink focus:outline-none focus:ring-2 focus:ring-saffron/50 aria-invalid:border-red-600',
        className,
      )}
      {...props}
    />
  );
}

export function Alert({ tone, children }: { tone: 'error' | 'success'; children: ReactNode }) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cx(
        'rounded-xl px-4 py-3 text-sm',
        tone === 'error' ? 'bg-red-50 text-red-800' : 'bg-sky-50 text-[#1a47a6]',
      )}
    >
      {children}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cx('animate-pulse rounded-lg bg-stone-200', className)} />;
}

export function Badge({ tone, children }: { tone: 'green' | 'red' | 'stone'; children: ReactNode }) {
  return (
    <span
      className={cx(
        'inline-flex rounded-full px-2 py-0.5 text-xs font-semibold',
        tone === 'green' && 'bg-sky-50 text-[#1a47a6]',
        tone === 'red' && 'bg-red-50 text-red-700',
        tone === 'stone' && 'bg-stone-100 text-stone-600',
      )}
    >
      {children}
    </span>
  );
}

export { cx };
