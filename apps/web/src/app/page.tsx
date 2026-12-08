import Link from 'next/link';
import type { ReactNode } from 'react';
import { Logo } from '@/components/logo';

const icon = (d: ReactNode) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {d}
  </svg>
);

const features = [
  {
    title: "See who you're paying",
    body: 'Enter a phone number or email and the name appears before you confirm. No sending to a typo.',
    chip: 'bg-sky-50 text-sky',
    icon: icon(
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
      </>,
    ),
  },
  {
    title: 'Never charged twice',
    body: 'Lost signal halfway? Tap again. Every payment has its own key, so a retry finishes the first one instead of starting a second.',
    chip: 'bg-saffron-50 text-saffron-900',
    icon: icon(
      <>
        <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
        <path d="M21 3v5h-5" />
      </>,
    ),
  },
  {
    title: 'Locked down by default',
    body: 'Large payments ask for your password again, wrong guesses lock the account, and you can sign out every device at once.',
    chip: 'bg-ink text-saffron',
    icon: icon(
      <>
        <rect x="4" y="11" width="16" height="10" rx="2" />
        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
      </>,
    ),
  },
];

const preview: [string, string, boolean][] = [
  ['To Saraa D.', '− 25,000 ₮', false],
  ['From Tuul G.', '+ 80,000 ₮', true],
  ['Top-up', '+ 500,000 ₮', true],
];

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-5">
        <Logo />
        <nav aria-label="Account" className="flex gap-2 text-sm">
          <Link href="/login" className="inline-flex min-h-11 items-center rounded-xl px-4 font-semibold text-ink hover:bg-stone-100">
            Sign in
          </Link>
          <Link href="/register" className="inline-flex min-h-11 items-center rounded-xl bg-ink px-5 font-semibold text-paper hover:bg-ink-soft">
            Open a wallet
          </Link>
        </nav>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-16 px-6 pb-20 pt-10">
        <section className="flex flex-wrap items-center gap-12">
          <div className="flex min-w-0 flex-[1_1_460px] flex-col gap-6">
            <span className="self-start rounded-full bg-saffron-50 px-3 py-1.5 text-[13px] font-semibold text-saffron-900">
              Made in Ulaanbaatar, for tögrög
            </span>
            <h1 className="text-5xl font-bold leading-[1.02] tracking-[-0.035em] sm:text-[64px]">
              Pay friends back before the bill hits the table.
            </h1>
            <p className="max-w-xl text-lg leading-relaxed text-stone-600">
              Send tögrög by phone number or email. You see who you&apos;re paying before you confirm, and a shaky
              connection never sends it twice.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/register" className="inline-flex min-h-12 items-center rounded-2xl bg-saffron px-6 font-bold text-ink hover:bg-[#f5c56a]">
                Create a free wallet
              </Link>
              <Link href="/login" className="inline-flex min-h-12 items-center rounded-2xl border-[1.5px] border-ink px-6 font-semibold hover:bg-stone-100">
                I already have one
              </Link>
            </div>
            <p className="text-[13px] text-stone-500">A portfolio project: top-ups are simulated and no real money moves.</p>
          </div>

          <div className="flex min-w-0 flex-[1_1_360px] justify-center" aria-hidden>
            <div className="flex w-[340px] max-w-full flex-col gap-4 rounded-[28px] bg-ink p-7 text-paper">
              <span className="text-[13px] text-ink-muted">Available balance</span>
              <p className="amount font-display text-[44px] font-bold leading-none tracking-tight">
                1,240,500 <span className="font-sans text-2xl text-saffron">₮</span>
              </p>
              <div className="space-y-2.5 border-t border-ink-soft pt-4 text-sm">
                {preview.map(([label, amount, incoming]) => (
                  <div key={label} className="flex justify-between gap-3">
                    <span>{label}</span>
                    <b className={incoming ? 'amount font-semibold text-sky-300' : 'amount font-semibold'}>{amount}</b>
                  </div>
                ))}
              </div>
              <span className="self-start rounded-xl bg-saffron px-4 py-2.5 text-sm font-bold text-ink">Send money</span>
            </div>
          </div>
        </section>

        <section aria-label="Why Tögrög" className="grid gap-5 sm:grid-cols-[repeat(auto-fit,minmax(260px,1fr))]">
          {features.map((f) => (
            <div key={f.title} className="flex flex-col gap-2.5 rounded-3xl border border-stone-200 bg-white p-7">
              <span className={`grid size-11 place-items-center rounded-[14px] ${f.chip}`}>{f.icon}</span>
              <h2 className="text-xl font-semibold">{f.title}</h2>
              <p className="leading-relaxed text-stone-600">{f.body}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
