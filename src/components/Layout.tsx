import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  FileText,
  HelpCircle,
  History,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Printer,
  Settings,
  X,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { BrandMark } from './BrandMark';
import { APP_NAME } from '../constants';
import { useApp } from '../store';
import { cn } from '../utils';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, signOut, isAdmin } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);
  const [isLogoutPromptOpen, setIsLogoutPromptOpen] = React.useState(false);
  const [isSigningOut, setIsSigningOut] = React.useState(false);
  const isAdminPage = location.pathname.startsWith('/admin');

  React.useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location.pathname]);

  React.useEffect(() => {
    if (!isMobileMenuOpen && !isLogoutPromptOpen) {
      return;
    }

    const { body } = document;
    const previousOverflow = body.style.overflow;
    body.style.overflow = 'hidden';

    return () => {
      body.style.overflow = previousOverflow;
    };
  }, [isLogoutPromptOpen, isMobileMenuOpen]);

  const handleRequestLogout = () => {
    setIsMobileMenuOpen(false);
    setIsLogoutPromptOpen(true);
  };

  const handleLogout = async () => {
    setIsSigningOut(true);

    try {
      await signOut();
      setIsLogoutPromptOpen(false);
      navigate('/');
    } finally {
      setIsSigningOut(false);
    }
  };

  const brandPath = isAdmin ? '/admin' : '/';
  const navItems = isAdmin
    ? [{ icon: Settings, name: 'Admin', path: '/admin', show: true }]
    : [
        { icon: Printer, name: 'Home', path: '/', show: true },
        { icon: FileText, name: 'About', path: '/about', show: true },
        { icon: HelpCircle, name: 'FAQs', path: '/faq', show: true },
        { icon: LayoutDashboard, name: 'Dashboard', path: '/dashboard', show: !!user },
        { icon: History, name: 'Track Order', path: '/track', show: true },
      ];

  const footerLinks = isAdmin
    ? []
    : [
        { href: '/', label: 'Home' },
        { href: '/about', label: 'About' },
        { href: '/faq', label: 'FAQs' },
        { href: '/track', label: 'Track Order' },
        ...(!user ? [{ href: '/guest', label: 'Guest Order' }] : []),
      ];

  return (
    <div className="flex min-h-screen flex-col bg-transparent font-sans text-slate-900">
      <header className="sticky top-0 z-50 border-b border-[var(--site-border)] bg-white/92 backdrop-blur-md">
        <div className={cn('mx-auto px-4 sm:px-6 lg:px-8', isAdminPage ? 'max-w-[1680px]' : 'max-w-7xl')}>
          <div className="flex h-14 items-center justify-between sm:h-16">
            <Link to={brandPath} className="flex items-center gap-2 group">
              <BrandMark
                className="h-8 w-8 transition-transform group-hover:scale-105 sm:h-10 sm:w-10"
                iconClassName="h-4 w-4 sm:h-6 sm:w-6"
              />
              <span className="ui-accent-copy text-[1.125rem] text-slate-900 sm:text-[1.25rem]">
                {APP_NAME}
              </span>
            </Link>

            <nav className="hidden md:flex items-center gap-1">
              {navItems
                .filter((item) => item.show)
                .map((item) => (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={cn(
                      'px-4 py-2 rounded-lg text-base font-medium transition-colors flex items-center gap-2',
                      location.pathname.startsWith(item.path) && item.path !== '/'
                        ? 'bg-[var(--site-primary-soft)] text-[var(--site-primary)]'
                      : location.pathname === item.path
                          ? 'bg-[var(--site-primary-soft)] text-[var(--site-primary)]'
                          : 'text-slate-600 hover:bg-[var(--site-primary-soft)] hover:text-slate-900',
                    )}
                  >
                    <item.icon className="w-4 h-4" />
                    {item.name}
                  </Link>
                ))}

              <div className="h-6 w-px bg-slate-200 mx-2" />

              {user ? (
                <div className="flex items-center gap-4">
                  <div className="flex flex-col items-end">
                    <span className="ui-label-copy font-semibold text-slate-900">{user.name}</span>
                    <span className="ui-caption-copy text-slate-500 capitalize">
                      {isAdmin ? user.username || user.role : user.role}
                    </span>
                  </div>
                  <button
                    onClick={handleRequestLogout}
                    className="p-2 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors"
                    title="Logout"
                  >
                    <LogOut className="w-5 h-5" />
                  </button>
                </div>
              ) : (
                <Link
                  to="/login"
                  className="ui-accent-copy flex items-center gap-2 rounded-xl bg-[var(--site-primary)] px-5 py-2 text-base text-white shadow-md shadow-blue-100 transition-colors hover:bg-[var(--site-primary-strong)]"
                >
                  <LogIn className="w-4 h-4" />
                  Login
                </Link>
              )}
            </nav>

            <button
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
              onClick={() => setIsMobileMenuOpen((open) => !open)}
            >
              {isMobileMenuOpen ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            <motion.button
              type="button"
              aria-label="Close mobile menu"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMobileMenuOpen(false)}
              className="fixed inset-x-0 bottom-0 top-14 z-40 bg-slate-950/18 backdrop-blur-[2px] md:hidden sm:top-16"
            />
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="fixed inset-x-0 top-14 z-50 md:hidden sm:top-16"
            >
              <div className="mx-3 mt-3 overflow-hidden rounded-[1.75rem] border border-[var(--site-border)] bg-white/96 shadow-2xl shadow-slate-900/10 backdrop-blur">
                <div className="max-h-[calc(100dvh-5.5rem)] overflow-y-auto px-4 pb-5 pt-3 sm:max-h-[calc(100dvh-6.5rem)]">
                  <div className="space-y-1.5">
                    {navItems
                      .filter((item) => item.show)
                      .map((item) => (
                        <Link
                          key={item.path}
                          to={item.path}
                          onClick={() => setIsMobileMenuOpen(false)}
                          className={cn(
                            'flex items-center gap-3 rounded-2xl px-4 py-3 text-base font-medium transition-colors',
                            location.pathname.startsWith(item.path) && item.path !== '/'
                              ? 'bg-[var(--site-primary-soft)] text-[var(--site-primary)]'
                            : location.pathname === item.path
                                ? 'bg-[var(--site-primary-soft)] text-[var(--site-primary)]'
                                : 'text-slate-600 hover:bg-[var(--site-primary-soft)]',
                          )}
                        >
                          <item.icon className="h-5 w-5" />
                          {item.name}
                        </Link>
                      ))}
                    {!user && (
                      <Link
                        to="/login"
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="flex items-center gap-3 rounded-2xl bg-[var(--site-primary-soft)] px-4 py-3 text-base font-medium text-[var(--site-primary)]"
                      >
                        <LogIn className="h-5 w-5" />
                        Login
                      </Link>
                    )}
                    {user && (
                      <button
                        onClick={handleRequestLogout}
                        className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left text-base font-medium text-red-600 transition-colors hover:bg-red-50"
                      >
                        <LogOut className="h-5 w-5" />
                        Logout
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isLogoutPromptOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/35 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 8 }}
              className="w-full max-w-sm rounded-[1.75rem] border border-white/70 bg-white p-5 shadow-2xl shadow-slate-900/15 sm:p-6"
            >
              <p className="ui-accent-kicker text-xs uppercase text-[var(--site-primary)]">
                Confirm Logout
              </p>
              <h3 className="ui-display ui-card-title mt-2 text-slate-900">
                Are you sure you want to log out?
              </h3>
              <p className="ui-secondary-copy mt-2 text-slate-500">
                You&apos;ll need to sign in again to access your account dashboard.
              </p>

              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setIsLogoutPromptOpen(false)}
                  disabled={isSigningOut}
                  className="ui-accent-copy w-full rounded-2xl border border-slate-200 px-5 py-3 text-base text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  disabled={isSigningOut}
                  className="ui-accent-copy w-full rounded-2xl bg-red-500 px-5 py-3 text-base text-white shadow-lg shadow-red-100 transition-colors hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                >
                  {isSigningOut ? 'Logging out...' : 'Log out'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="flex-grow">
        <div
          className={cn(
            'mx-auto px-4 py-4 sm:px-6 sm:py-8 lg:px-8',
            isAdminPage ? 'max-w-[1680px]' : 'max-w-7xl',
          )}
        >
          {children}
        </div>
      </main>

      {!isAdminPage && (
        <footer className="border-t border-[var(--site-border)] bg-white/88 py-8 backdrop-blur-sm sm:py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-4 md:gap-8">
            <div className="col-span-1 md:col-span-2">
              <div className="mb-3 flex items-center gap-2 sm:mb-4">
                <BrandMark className="h-8 w-8 rounded-lg" iconClassName="h-5 w-5" />
                <span className="ui-accent-copy text-[1.125rem] text-slate-900">{APP_NAME}</span>
              </div>
              <p className="ui-body-copy max-w-sm text-slate-500">
                Cloud-based print-to-pickup for online and walk-in customers.
              </p>
            </div>

            {!isAdmin && (
              <div>
                <h4 className="ui-card-title mb-3 text-slate-900 sm:mb-4">Quick Links</h4>
                <ul className="ui-secondary-copy space-y-2 text-slate-500">
                  {footerLinks.map((item) => (
                    <li key={item.href}>
                      <Link to={item.href} className="hover:text-[var(--site-primary)]">
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <h4 className="ui-card-title mb-3 text-slate-900 sm:mb-4">Support</h4>
              <ul className="ui-secondary-copy space-y-2 text-slate-500">
                <li>
                  <a href="mailto:support@swiftpress.local" className="hover:text-[var(--site-primary)]">
                    Email Support
                  </a>
                </li>
                <li>
                  <a href="tel:+639123456789" className="hover:text-[var(--site-primary)]">
                    Call Shop
                  </a>
                </li>
                <li>
                  <a href="mailto:hello@swiftpress.local" className="hover:text-[var(--site-primary)]">
                    Contact Us
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="ui-caption-copy mt-8 border-t border-slate-100 pt-5 text-center text-slate-400 sm:mt-10 sm:pt-6">
            (c) 2026 {APP_NAME} Management System. All rights reserved.
          </div>
        </div>
        </footer>
      )}
    </div>
  );
};
