import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';

export default function RequireAuth({ children }) {
  const { user, status } = useAuthStore();
  console.log("RequireAuth:", { user, status });

  if (status === 'idle' || status === 'loading') {
    return (
      <div className="flex h-screen items-center justify-center bg-paper">
        <div className="flex flex-col items-center gap-3 text-ink-400">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-moss-500 border-t-transparent" />
          <p className="font-mono text-xs uppercase tracking-wide">Loading DocuMind…</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}
