import Link from 'next/link';

export function Logo({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2 font-semibold tracking-tight text-stone-900">
      <span aria-hidden className="grid size-8 place-items-center rounded-lg bg-brand-700 text-lg text-white">
        ₮
      </span>
      Tögrög Wallet
    </Link>
  );
}
