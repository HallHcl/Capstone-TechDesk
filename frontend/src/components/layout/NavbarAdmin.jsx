import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';

const NAV_GROUPS = [
  {
    groupLabel: 'IT Services',
    items: [
      {
        to: '/admin-dashboard',
        label: 'Dashboard',
        matchPrefix: ['/admin-dashboard', '/admin/tickets'],
        icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 0 0 1 1h3m10-11l2 2m-2-2v10a1 1 0 0 1-1 1h-3m-6 0a1 1 0 0 0 1-1v-4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v4a1 1 0 0 0 1 1m-6 0h6',
      },
      {
        to: '/admin/reports',
        label: 'Reports',
        matchPrefix: ['/admin/reports'],
        icon: 'M9 19v-6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2Zm0 0V9a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v10m-6 0a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2m0 0V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2Z',
      },
    ],
  },
  {
    groupLabel: 'System Management',
    items: [
      {
        to: '/admin/ebooks',
        label: 'Manage E-books',
        matchPrefix: ['/admin/ebooks'],
        icon: 'M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253',
      },
      {
        to: '/admin/staff',
        label: 'Manage Staff',
        matchPrefix: ['/admin/staff'],
        icon: 'M17 20h5v-2a3 3 0 0 0-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 0 1 5.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 0 1 9.288 0M15 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
      },
      {
        to: '/admin/users',
        label: 'Manage Users',
        matchPrefix: ['/admin/users'],
        icon: 'M12 4.354a4 4 0 1 1 0 5.292M15 21H3v-1a6 6 0 0 1 12 0v1Zm0 0h6v-1a6 6 0 0 0-9-5.197',
      },
      {
        to: '/admin/announcements',
        label: 'Announcements',
        matchPrefix: ['/admin/announcements'],
        icon: 'M11 5.882V19.24a1.76 1.76 0 0 1-3.417.592l-2.147-6.15M18 13a3 3 0 1 0 0-6M5.436 13.683A4.001 4.001 0 0 1 7 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 0 1-1.564-.317Z',
      },
    ],
  },
];

const NavbarAdmin = ({ children }) => {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [username, setUsername] = useState('Guest');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  const decodeJWT = (token) => {
    try {
      const base64Url = token.split('.')[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split('')
          .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      );
      return JSON.parse(jsonPayload);
    } catch {
      return null;
    }
  };

  useEffect(() => {
    const token = localStorage.getItem('authToken');
    if (token) {
      setIsLoggedIn(true);
      const decodedToken = decodeJWT(token);
      if (decodedToken) {
        localStorage.setItem('decodedToken', JSON.stringify(decodedToken));
        setUsername(
          decodedToken.username ||
            decodedToken.name ||
            decodedToken.email ||
            decodedToken.sub ||
            'User'
        );
      } else {
        const storedDecodedToken = localStorage.getItem('decodedToken');
        if (storedDecodedToken) {
          try {
            const parsedUserData = JSON.parse(storedDecodedToken);
            setUsername(
              parsedUserData.username || parsedUserData.name || parsedUserData.email || 'User'
            );
          } catch {
            setUsername('User');
          }
        }
      }
    }
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('authToken');
    localStorage.removeItem('decodedToken');
    setIsLoggedIn(false);
    setUsername('Guest');
    setMobileMenuOpen(false);
    navigate('/login');
  };

  const isItemActive = (item) =>
    item.matchPrefix.some((prefix) => window.location.pathname.startsWith(prefix));

  const renderSidebarContent = (onNavigate) => (
    <div className="flex h-full flex-col justify-between bg-[#211c52] text-white">
      <div>
        {/* Brand */}
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
          <Link
            to="/admin-dashboard"
            onClick={onNavigate}
            className="flex items-center gap-2.5 no-underline"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#fa4786] text-xs font-extrabold text-white">
              TD
            </span>
            <span className="flex flex-col leading-none">
              <span className="text-[17px] font-extrabold tracking-tight text-white">
                Tech<span className="text-[#ff85b3]">Desk</span>
              </span>
              <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-white/60">
                Admin Console
              </span>
            </span>
          </Link>
        </div>

        {/* Navigation Groups */}
        <nav aria-label="Admin navigation" className="space-y-6 px-3 py-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.groupLabel}>
              <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-white/50">
                {group.groupLabel}
              </p>
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const active = isItemActive(item);
                  return (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        onClick={onNavigate}
                        className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors ${
                          active
                            ? 'bg-[#d8006c] text-white shadow-sm'
                            : 'text-white/80 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <svg
                          viewBox="0 0 24 24"
                          className="h-4 w-4 shrink-0"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.9"
                          aria-hidden="true"
                        >
                          <path d={item.icon} strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        <span>{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}

          <div className="border-t border-white/10 pt-4">
            <Link
              to="/"
              onClick={onNavigate}
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-white/75 transition-colors hover:bg-white/10 hover:text-white"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4 shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                aria-hidden="true"
              >
                <path
                  d="M10 19l-7-7m0 0l7-7m-7 7h18"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>Back to Main Site</span>
            </Link>
          </div>
        </nav>
      </div>

      {/* User & Logout Footer */}
      <div className="border-t border-white/10 p-4">
        <div className="mb-3 flex items-center gap-2.5 rounded-lg bg-white/5 px-3 py-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9999px] bg-[#fa4786]/25 text-xs font-bold text-[#ff85b3]">
            {username.slice(0, 2).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-white">{username}</p>
            <p className="text-[11px] text-white/60">Administrator</p>
          </div>
        </div>

        {!isLoggedIn ? (
          <Link
            to="/login"
            onClick={onNavigate}
            className="flex w-full items-center justify-center rounded-lg bg-white px-3 py-2 text-xs font-bold text-[#211c52] transition-colors hover:bg-white/90"
          >
            Login
          </Link>
        ) : (
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full cursor-pointer items-center justify-center rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#d8006c] hover:border-[#d8006c]"
          >
            Logout
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink lg:flex-row">
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:sticky lg:top-0 lg:block lg:h-screen lg:w-64 lg:shrink-0">
        {renderSidebarContent(() => {})}
      </aside>

      {/* Mobile Top Header */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between bg-[#211c52] px-4 text-white shadow-sm lg:hidden">
        <Link to="/admin-dashboard" className="flex items-center gap-2 no-underline">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#fa4786] text-[11px] font-extrabold text-white">
            TD
          </span>
          <span className="text-base font-extrabold tracking-tight text-white">
            Tech<span className="text-[#ff85b3]">Desk</span>{' '}
            <span className="text-xs font-semibold text-white/70">Admin</span>
          </span>
        </Link>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-label="Toggle admin menu"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white"
        >
          {mobileMenuOpen ? (
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M6 18L18 6M6 6l12 12" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M4 6h16M4 12h16M4 18h16" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </button>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-ink/50 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-64 max-w-[80vw] shadow-xl">
            {renderSidebarContent(() => setMobileMenuOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
};

export default NavbarAdmin;
