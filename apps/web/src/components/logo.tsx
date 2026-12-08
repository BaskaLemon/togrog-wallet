import Link from 'next/link';

export function Logo({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-ink">
      <span aria-hidden className="grid size-9 place-items-center rounded-[10px] bg-ink font-sans text-lg text-saffron">
        ₮
      </span>
      Tögrög Wallet
    </Link>
  );
}
