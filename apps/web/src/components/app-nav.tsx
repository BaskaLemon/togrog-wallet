'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cx } from './ui';

const LINKS = [
  { href: '/dashboard', label: 'Home' },
  { href: '/send', label: 'Send' },
  { href: '/top-up', label: 'Top up' },
  { href: '/history', label: 'History' },
] as const;

export function AppNav({ showAdmin = false }: { showAdmin?: boolean }) {
  const pathname = usePathname();
  const links = showAdmin ? [...LINKS, { href: '/admin', label: 'Admin' } as const] : LINKS;
  return (
    <nav aria-label="Main" className="flex gap-1 overflow-x-auto text-sm">
      {links.map(({ href, label }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cx(
              'whitespace-nowrap rounded-lg px-3 py-2 font-medium',
              active ? 'bg-brand-50 text-brand-700' : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900',
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
