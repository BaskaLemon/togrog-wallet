import { logout, logoutEverywhere } from '@/app/actions/auth';
import { getCurrentUser } from '@/lib/dal';
import { AppNav } from './app-nav';

/** Reads the session, so it renders behind the layout's Suspense boundary. */
export async function SessionNav() {
  const user = await getCurrentUser();
  return (
    <div className="flex flex-1 flex-wrap items-center justify-between gap-3">
      <AppNav showAdmin={user.role === 'ADMIN'} />
      <div className="flex items-center gap-3 text-sm">
        <span className="hidden text-stone-600 sm:inline">{user.fullName}</span>
        <form action={logout}>
          <button type="submit" className="rounded-lg px-3 py-2 font-medium text-stone-600 hover:bg-stone-100">
            Sign out
          </button>
        </form>
        <form action={logoutEverywhere}>
          <button
            type="submit"
            title="Signs out this browser, other browsers and the phone app"
            className="rounded-lg px-3 py-2 font-medium text-stone-600 hover:bg-stone-100"
          >
            Sign out everywhere
          </button>
        </form>
      </div>
    </div>
  );
}
