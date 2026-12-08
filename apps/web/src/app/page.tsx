import Link from 'next/link';
import { Logo } from '@/components/logo';

const features = [
  ['Send by phone or email', 'Pay anyone with a Tögrög wallet. You see their name before you confirm.'],
  ['Never charged twice', 'Every payment carries an idempotency key, so a retry on a bad connection is safe.'],
  ['Books that balance', 'A double-entry ledger records both sides of every payment, and the database refuses a negative balance.'],
];

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-5">
        <Logo />
        <nav className="flex gap-2 text-sm">
          <Link href="/login" className="rounded-xl px-4 py-2 font-semibold text-stone-700 hover:bg-stone-100">
            Sign in
          </Link>
          <Link href="/register" className="rounded-xl bg-brand-700 px-4 py-2 font-semibold text-white hover:bg-brand-600">
            Open a wallet
          </Link>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-6 pb-20 pt-12">
        <h1 className="max-w-2xl text-4xl font-bold tracking-tight sm:text-5xl">
          Move tögrög between friends in seconds.
        </h1>
        <p className="mt-5 max-w-xl text-lg text-stone-600">
          A portfolio fintech app: a NestJS and Postgres API with an audited ledger, this Next.js web app, and a React
          Native mobile app on the same API.
        </p>
        <div className="mt-8 flex gap-3">
          <Link href="/register" className="rounded-xl bg-brand-700 px-5 py-3 font-semibold text-white hover:bg-brand-600">
            Create a free wallet
          </Link>
          <Link href="/login" className="rounded-xl border border-stone-300 bg-white px-5 py-3 font-semibold hover:bg-stone-100">
            I already have one
          </Link>
        </div>

        <ul className="mt-16 grid gap-4 sm:grid-cols-3">
          {features.map(([title, body]) => (
            <li key={title} className="rounded-2xl border border-stone-200 bg-white p-5">
              <h2 className="font-semibold">{title}</h2>
              <p className="mt-2 text-sm text-stone-600">{body}</p>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
