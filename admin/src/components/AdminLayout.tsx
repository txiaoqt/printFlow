import React from 'react';
import { LogOut, Shield } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandMark } from '@shared/components/BrandMark';
import { APP_NAME } from '@shared/constants';
import { useApp } from '../store';

export const AdminLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, signOut } = useApp();
  const navigate = useNavigate();
  const [isSigningOut, setIsSigningOut] = React.useState(false);

  const handleLogout = async () => {
    setIsSigningOut(true);

    try {
      await signOut();
      navigate('/login');
    } finally {
      setIsSigningOut(false);
    }
  };

  const homePath = user ? '/' : '/login';

  return (
    <div className="admin-portal flex min-h-screen flex-col bg-transparent font-sans text-slate-900">
      <header className="sticky top-0 z-50 border-b border-[var(--site-border)] bg-white/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1680px] items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link to={homePath} className="flex items-center gap-3">
            <BrandMark className="h-10 w-10 rounded-2xl" iconClassName="h-5 w-5" />
            <div>
              <p className="ui-accent-copy text-base text-slate-900">{APP_NAME} Admin</p>
              <p className="ui-caption-copy text-slate-500">Separate operations portal</p>
            </div>
          </Link>

          {user ? (
            <div className="flex items-center gap-3">
              <div className="hidden text-right sm:block">
                <p className="ui-accent-copy text-sm text-slate-900">{user.name}</p>
                <p className="ui-caption-copy text-slate-500">
                  {user.username ? `@${user.username}` : 'Administrator'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleLogout()}
                disabled={isSigningOut}
                className="ui-accent-copy inline-flex items-center gap-2 rounded-2xl border border-[var(--site-border)] bg-white px-4 py-2.5 text-sm text-slate-700 transition-colors hover:bg-[var(--site-primary-soft)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <LogOut className="h-4 w-4" />
                {isSigningOut ? 'Logging out...' : 'Logout'}
              </button>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 rounded-full bg-[var(--site-primary-soft)] px-3 py-1.5 text-xs font-bold uppercase tracking-[0.22em] text-[var(--site-primary)]">
              <Shield className="h-4 w-4" />
              Admin Portal
            </div>
          )}
        </div>
      </header>

      <main className="flex-1">
        <div className="mx-auto max-w-[1680px] px-4 py-4 sm:px-6 sm:py-6 lg:px-8">{children}</div>
      </main>
    </div>
  );
};
