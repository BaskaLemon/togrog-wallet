import { Suspense } from 'react';
import { Logo } from '@/components/logo';
import { AppNav } from '@/components/app-nav';
import { SessionNav } from '@/components/user-menu';

export default function AppLayout({ children }: LayoutProps<'/'>) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-stone-200 bg-paper">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-2 px-6 py-3.5">
          <Logo href="/dashboard" />
          {/* The static nav shows instantly; the session-aware one streams in over it. */}
          <Suspense fallback={<AppNav />}>
            <SessionNav />
          </Suspense>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">{children}</main>
    </div>
  );
}
