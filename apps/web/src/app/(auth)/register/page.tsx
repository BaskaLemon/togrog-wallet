import type { Metadata } from 'next';
import Link from 'next/link';
import { RegisterForm } from './register-form';

export const metadata: Metadata = { title: 'Open a wallet' };

export default function RegisterPage() {
  return (
    <>
      <h1 className="text-xl font-semibold">Open a wallet</h1>
      <p className="mb-6 mt-1 text-sm text-stone-600">It takes a minute. No card needed.</p>
      <RegisterForm />
      <p className="mt-6 text-center text-sm text-stone-600">
        Already have one?{' '}
        <Link href="/login" className="font-semibold text-brand-700 hover:underline">
          Sign in
        </Link>
      </p>
    </>
  );
}
