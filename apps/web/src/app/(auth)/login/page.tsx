import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { LoginForm } from './login-form';

export const metadata: Metadata = { title: 'Sign in' };

export default function LoginPage() {
  return (
    <>
      <h1 className="text-xl font-semibold">Sign in</h1>
      <p className="mb-6 mt-1 text-sm text-stone-600">Welcome back.</p>
      <Suspense>
        <LoginForm />
      </Suspense>
      <p className="mt-6 text-center text-sm text-stone-600">
        New here?{' '}
        <Link href="/register" className="font-semibold text-brand-700 hover:underline">
          Open a wallet
        </Link>
      </p>
    </>
  );
}
