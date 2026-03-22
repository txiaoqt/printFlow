import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { History, LayoutDashboard, LogIn, LogOut, Menu, Printer, Settings, X } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../store';
import { cn } from '../utils';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, signOut, isAdmin } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);
  const isAdminPage = location.pathname.startsWith('/admin');

  const handleLogout = async () => {
    await signOut();
    navigate('/');
  };

  const brandPath = isAdmin ? '/admin' : '/';
  const navItems = isAdmin
    ? [{ icon: Settings, name: 'Admin', path: '/admin', show: true }]
    : [
        { icon: Printer, name: 'Home', path: '/', show: true },
        { icon: LayoutDashboard, name: 'Dashboard', path: '/dashboard', show: !!user },
        { icon: History, name: 'Track Order', path: '/track', show: true },
      ];

  const footerLinks = isAdmin
    ? []
    : [
        { href: '/', label: 'Home' },
        { href: '/track', label: 'Track Order' },
        ...(!user ? [{ href: '/guest', label: 'Guest Order' }] : []),
      ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col font-sans text-slate-900">
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/85 backdrop-blur-md">
        <div className={cn('mx-auto px-4 sm:px-6 lg:px-8', isAdminPage ? 'max-w-[1680px]' : 'max-w-7xl')}>
          <div className="flex h-14 items-center justify-between sm:h-16">
            <Link to={brandPath} className="flex items-center gap-2 group">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-sky-600 shadow-lg shadow-indigo-200 transition-transform group-hover:scale-105 sm:h-10 sm:w-10">
                <Printer className="h-4 w-4 text-white sm:h-6 sm:w-6" />
              </div>
              <span className="bg-gradient-to-r from-indigo-600 to-sky-700 bg-clip-text text-base font-bold text-transparent sm:text-xl">
                PrintFlow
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
                      'px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2',
                      location.pathname.startsWith(item.path) && item.path !== '/'
                        ? 'bg-indigo-50 text-indigo-700'
                        : location.pathname === item.path
                          ? 'bg-indigo-50 text-indigo-700'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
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
                    <span className="text-sm font-semibold text-slate-900">{user.name}</span>
                    <span className="text-xs text-slate-500 capitalize">
                      {isAdmin ? user.username || user.role : user.role}
                    </span>
                  </div>
                  <button
                    onClick={handleLogout}
                    className="p-2 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors"
                    title="Logout"
                  >
                    <LogOut className="w-5 h-5" />
                  </button>
                </div>
              ) : (
                <Link
                  to="/login"
                  className="px-5 py-2 bg-indigo-600 text-white rounded-lg text-sm font-semibold hover:bg-indigo-700 transition-colors shadow-md shadow-indigo-100 flex items-center gap-2"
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
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="absolute left-0 right-0 top-14 z-40 border-b border-slate-200 bg-white shadow-xl md:hidden sm:top-16"
          >
            <div className="px-4 pt-2 pb-6 space-y-1">
              {navItems
                .filter((item) => item.show)
                .map((item) => (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={cn(
                      'block px-4 py-3 rounded-xl text-base font-medium flex items-center gap-3',
                      location.pathname.startsWith(item.path) && item.path !== '/'
                        ? 'bg-indigo-50 text-indigo-700'
                        : location.pathname === item.path
                          ? 'bg-indigo-50 text-indigo-700'
                          : 'text-slate-600 hover:bg-slate-50',
                    )}
                  >
                    <item.icon className="w-5 h-5" />
                    {item.name}
                  </Link>
                ))}
              {!user && (
                <Link
                  to="/login"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="block px-4 py-3 rounded-xl text-base font-medium text-indigo-600 bg-indigo-50 flex items-center gap-3"
                >
                  <LogIn className="w-5 h-5" />
                  Login
                </Link>
              )}
              {user && (
                <button
                  onClick={handleLogout}
                  className="w-full text-left px-4 py-3 rounded-xl text-base font-medium text-red-600 hover:bg-red-50 flex items-center gap-3"
                >
                  <LogOut className="w-5 h-5" />
                  Logout
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="flex-grow">
        <div
          className={cn(
            'mx-auto px-3 py-4 sm:px-6 sm:py-8 lg:px-8',
            isAdminPage ? 'max-w-[1680px]' : 'max-w-7xl',
          )}
        >
          {children}
        </div>
      </main>

      {!isAdminPage && (
        <footer className="border-t border-slate-200 bg-white py-8 sm:py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-4 md:gap-8">
            <div className="col-span-1 md:col-span-2">
              <div className="mb-3 flex items-center gap-2 sm:mb-4">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600">
                  <Printer className="text-white w-5 h-5" />
                </div>
                <span className="text-lg font-bold text-slate-900">PrintFlow</span>
              </div>
              <p className="max-w-sm text-sm text-slate-500 sm:text-base">
                Modernizing the print shop experience for both online and walk-in customers.
              </p>
            </div>

            {!isAdmin && (
              <div>
                <h4 className="mb-3 font-semibold text-slate-900 sm:mb-4">Quick Links</h4>
                <ul className="space-y-2 text-slate-500 text-sm">
                  {footerLinks.map((item) => (
                    <li key={item.href}>
                      <Link to={item.href} className="hover:text-indigo-600">
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <h4 className="mb-3 font-semibold text-slate-900 sm:mb-4">Support</h4>
              <ul className="space-y-2 text-slate-500 text-sm">
                <li>
                  <a href="mailto:support@printflow.local" className="hover:text-indigo-600">
                    Email Support
                  </a>
                </li>
                <li>
                  <a href="tel:+639123456789" className="hover:text-indigo-600">
                    Call Shop
                  </a>
                </li>
                <li>
                  <a href="mailto:hello@printflow.local" className="hover:text-indigo-600">
                    Contact Us
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-8 border-t border-slate-100 pt-5 text-center text-xs text-slate-400 sm:mt-10 sm:pt-6 sm:text-sm">
            (c) 2026 PrintFlow Management System. All rights reserved.
          </div>
        </div>
        </footer>
      )}
    </div>
  );
};
