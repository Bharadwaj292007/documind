import { NavLink, Outlet } from 'react-router-dom';
import { LibraryBig, Gauge, LogOut, BookMarked } from 'lucide-react';
import { useAuthStore } from '../store/authStore';

export default function AppShell() {
  const { user, logout } = useAuthStore();

  const navItemClass = ({ isActive }) =>
    `flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
      isActive ? 'bg-moss-600 text-white' : 'text-ink-600 hover:bg-ink-50'
    }`;

  return (
    <div className="flex h-screen bg-paper">
      <aside className="flex w-60 shrink-0 flex-col border-r border-ink-100 bg-surface p-4">
        <div className="mb-8 flex items-center gap-2 px-1">
          <BookMarked className="h-5 w-5 text-moss-600" strokeWidth={2.2} />
          <span className="font-display text-lg font-semibold text-ink-900">DocuMind</span>
        </div>

        <nav className="flex flex-1 flex-col gap-1">
          <NavLink to="/workspaces" className={navItemClass}>
            <LibraryBig className="h-4 w-4" />
            Workspaces
          </NavLink>
          <NavLink to="/usage" className={navItemClass}>
            <Gauge className="h-4 w-4" />
            Usage
          </NavLink>
        </nav>

        <div className="mt-auto border-t border-ink-100 pt-3">
          <div className="mb-2 px-1">
            <p className="truncate text-sm font-medium text-ink-800">{user?.name}</p>
            <p className="truncate text-xs text-ink-400">{user?.email}</p>
          </div>
          <button
            onClick={logout}
            className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-ink-600 transition-colors hover:bg-ink-50"
          >
            <LogOut className="h-4 w-4" />
            Log out
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 overflow-hidden">
        <Outlet />
      </main>
    </div>
  );
}
