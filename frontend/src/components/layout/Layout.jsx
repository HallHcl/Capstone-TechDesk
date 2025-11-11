import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Link, useNavigate } from 'react-router-dom';
import { fetchPublicEbooks } from '../../services/ebookApi';
import { API_BASE, DEFAULT_SITE_CONTENT, fetchSiteContent } from '../../services/api';

const LayoutComponent = ({ children }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [tickerPaused, setTickerPaused] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [username, setUsername] = useState('Guest');
  const [userRole, setUserRole] = useState(null);
  const [navEbooks, setNavEbooks] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [defaultTickerItems, setDefaultTickerItems] = useState(DEFAULT_SITE_CONTENT.tickerItems);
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
    } catch (error) {
      console.error('Error decoding JWT token:', error);
      return null;
    }
  };

  useEffect(() => {
    const token = localStorage.getItem('authToken');
    if (!token) {
      return;
    }

    const decodedToken = decodeJWT(token);
    if (!decodedToken || (decodedToken.exp && decodedToken.exp * 1000 <= Date.now())) {
      localStorage.removeItem('authToken');
      localStorage.removeItem('decodedToken');
      return;
    }

    setIsLoggedIn(true);
    setUserRole(decodedToken.role || null);
    localStorage.setItem('decodedToken', JSON.stringify(decodedToken));
    setUsername(
      decodedToken.username ||
        decodedToken.name ||
        decodedToken.email ||
        decodedToken.sub ||
        'User'
    );
  }, []);

  useEffect(() => {
    let active = true;
    fetchPublicEbooks()
      .then((books) => {
        if (active) {
          setNavEbooks(books);
        }
      })
      .catch(() => {});

    axios
      .get(`${API_BASE}/api/announcements`)
      .then((res) => {
        if (active && Array.isArray(res.data)) {
          setAnnouncements(res.data);
        }
      })
      .catch(() => {});

    fetchSiteContent().then((content) => {
      if (active && Array.isArray(content?.tickerItems) && content.tickerItems.length > 0) {
        setDefaultTickerItems(content.tickerItems);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  const announcementTickerItems = announcements.map((a) => ({
    label: a.level === 'urgent' ? `[Urgent] ${a.message}` : a.message,
    to: a.link || '/',
    external: /^https?:\/\//i.test(a.link || ''),
  }));

  const baseTickerItems =
    navEbooks.length > 0
      ? [
          ...navEbooks.slice(0, 4).map((book) => ({
            label: book.title,
            to: `/ebooks/${book._id}`,
          })),
          ...defaultTickerItems,
        ]
      : defaultTickerItems;

  const tickerItems = [...announcementTickerItems, ...baseTickerItems];

  const handleLogout = () => {
    localStorage.removeItem('authToken');
    localStorage.removeItem('decodedToken');
    setIsLoggedIn(false);
    setUserRole(null);
    setUsername('Guest');
    setMobileMenuOpen(false);
    navigate('/login');
  };

  const navItemClass =
    'group relative flex h-[60px] items-center gap-1 whitespace-nowrap px-3 text-[15.5px] font-semibold tracking-[0.005em] text-white transition-colors md:h-[66px]';

  const underlineBar = (isOpen = false) => (
    <span
      className={`absolute inset-x-3 bottom-0 h-[2.5px] rounded-[9999px] bg-white transition-transform duration-300 ${
        isOpen ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
      }`}
    />
  );

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      {/* Top White Utility Bar (Turbo style) */}
      <div className="hidden border-b border-[#fee5ee] bg-white lg:block">
        <div className="mx-auto flex h-[38px] max-w-[1240px] items-center justify-end gap-6 px-4 text-[13.5px] font-medium text-[#fa4786] md:px-8 xl:px-10">
          <Link
            to={isLoggedIn ? (userRole === 'admin' ? '/admin-dashboard' : '/user-dashboard') : '/login'}
            className="mr-auto inline-flex items-center gap-1.5 font-semibold text-[#fa4786] transition-opacity hover:opacity-80"
          >
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-[9999px] bg-[#fa4786]" />
            Report IT Issue
          </Link>
          <span className="inline-flex items-center gap-1.5 text-[#4d6d98]">
            <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 text-[#fa4786]" fill="none" aria-hidden="true">
              <circle cx="10" cy="10" r="7.5" stroke="currentColor" strokeWidth="1.6" />
              <path d="M10 6v4l2.8 1.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Mon–Fri 08:30–17:30
          </span>
          <a
            href="mailto:it-support@techdesk.co.th"
            className="inline-flex items-center gap-1.5 text-[#4d6d98] transition-colors hover:text-[#fa4786]"
          >
            <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 text-[#fa4786]" fill="none" aria-hidden="true">
              <rect x="2.5" y="4.5" width="15" height="11" rx="2" stroke="currentColor" strokeWidth="1.6" />
              <path d="m3.5 6 6.5 4.5L16.5 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            it-support@techdesk.co.th
          </a>
          <a
            href="tel:028578888"
            className="inline-flex items-center gap-1.5 font-semibold text-[#fa4786] transition-opacity hover:opacity-80"
          >
            <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
              <path
                d="M6.3 3.6 8 7.1 6.4 8.7a10 10 0 0 0 4.9 4.9l1.6-1.6 3.5 1.7v3a1.3 1.3 0 0 1-1.4 1.3A13.6 13.6 0 0 1 2.6 4.9 1.3 1.3 0 0 1 3.9 3.5h2.4Z"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
            </svg>
            02-857-8888
          </a>
        </div>
      </div>

      {/* Main Pink Fascia Header (Turbo style) */}
      <header className="sticky top-0 z-50 w-full bg-[#fa4786] shadow-[0_1px_0_rgba(13,57,115,0.10),0_8px_28px_-20px_rgba(13,57,115,0.28)]">
        {/* Flush-left Angled White + Navy Stripe Logo Wedge */}
        <Link
          to="/"
          aria-label="TechDesk"
          className="absolute inset-y-0 left-0 z-10 flex items-center no-underline"
        >
          <span
            className="relative flex h-full items-center bg-[#002f6c] pl-4 pr-8 md:pl-8 md:pr-11"
            style={{ clipPath: 'polygon(0 0, 100% 0, calc(100% - 22px) 100%, 0 100%)' }}
          >
            <span
              className="absolute inset-y-0 left-0 right-[6px] bg-white"
              style={{ clipPath: 'polygon(0 0, 100% 0, calc(100% - 22px) 100%, 0 100%)' }}
            />
            <span className="relative z-10 flex flex-col leading-none">
              <span className="text-[11px] font-extrabold tracking-wide text-[#002f6c] uppercase">
                IT Support
              </span>
              <span className="text-[19px] font-extrabold tracking-[-0.02em] md:text-[21px]">
                <span className="text-[#002f6c]">Tech</span>
                <span className="text-[#fa4786]">Desk</span>
              </span>
            </span>
          </span>
        </Link>

        <div className="mx-auto flex h-[60px] max-w-[1240px] items-center gap-3 pl-[156px] pr-4 md:h-[66px] md:pl-[196px] md:pr-8 xl:pl-[210px] xl:pr-10">
          {/* Desktop Navigation */}
          <nav className="ml-2 hidden items-center md:flex" aria-label="Main navigation">
            <ul className="flex items-center gap-1">
              <li>
                <Link to="/" className={navItemClass}>
                  <span>Home</span>
                  {underlineBar(false)}
                </Link>
              </li>

              <li>
                <Link to="/news" className={navItemClass}>
                  <span>IT News</span>
                  {underlineBar(false)}
                </Link>
              </li>

              {isLoggedIn && userRole === 'user' && (
                <li>
                  <Link to="/user-dashboard" className={navItemClass}>
                    <span>Tickets</span>
                    {underlineBar(false)}
                  </Link>
                </li>
              )}

              {isLoggedIn && userRole === 'admin' && (
                <>
                  <li>
                    <Link to="/admin-dashboard" className={navItemClass}>
                      <span>Admin Dashboard</span>
                      {underlineBar(false)}
                    </Link>
                  </li>
                  <li>
                    <Link to="/admin/ebooks" className={navItemClass}>
                      <span>Manage E-books</span>
                      {underlineBar(false)}
                    </Link>
                  </li>
                </>
              )}

              <li>
                <Link to="/ebooks" className={navItemClass}>
                  <span>E-book</span>
                  {underlineBar(false)}
                </Link>
              </li>

              {isLoggedIn && (
                <li>
                  <Link to="/staff" className={navItemClass}>
                    <span>IT Staff</span>
                    {underlineBar(false)}
                  </Link>
                </li>
              )}
            </ul>
          </nav>

          {/* Right CTA Pills */}
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden h-10 items-center rounded-[18px] bg-white/15 px-3.5 text-[13.5px] font-medium text-white sm:inline-flex">
              Hi, {username}
            </span>

            {!isLoggedIn ? (
              <Link
                to="/login"
                className="inline-flex h-10 shrink-0 items-center whitespace-nowrap rounded-[18px] bg-white px-4 text-[14px] font-semibold text-[#fa4786] shadow-[0_1px_2px_rgba(125,25,60,0.05),0_10px_26px_-12px_rgba(250,71,134,0.22)] transition-colors hover:bg-[#fff4f8] md:h-11 md:px-5 md:text-[15px]"
              >
                Login
              </Link>
            ) : (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex h-10 shrink-0 cursor-pointer items-center whitespace-nowrap rounded-[18px] bg-white px-4 text-[14px] font-semibold text-[#fa4786] shadow-[0_1px_2px_rgba(125,25,60,0.05),0_10px_26px_-12px_rgba(250,71,134,0.22)] transition-colors hover:bg-[#fff4f8] md:h-11 md:px-5 md:text-[15px]"
              >
                Logout
              </button>
            )}

            {/* Mobile Menu Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-[14px] text-white transition-colors hover:bg-white/15 md:hidden"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
                {mobileMenuOpen ? (
                  <path
                    d="M6 6l12 12M18 6L6 18"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                ) : (
                  <path
                    d="M4 7h16M4 12h16M4 17h16"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                )}
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile Drawer (Turbo white sheet style) */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="border-b border-[#fee5ee] bg-white px-4 py-4 shadow-[0_22px_48px_-16px_rgba(250,71,134,0.25)] md:hidden"
          >
            <div className="mb-3 flex items-center justify-between border-b border-[#fee5ee] pb-3 text-xs font-medium text-[#4d6d98]">
              <span>Current User</span>
              <span className="font-semibold text-[#0d3973]">Hi, {username}</span>
            </div>

            <ul className="divide-y divide-[#fee5ee]">
              <li>
                <Link
                  to="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block py-3 text-[15.5px] font-semibold text-[#fa4786]"
                >
                  Home
                </Link>
              </li>

              <li>
                <Link
                  to="/news"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block py-3 text-[15.5px] font-semibold text-[#fa4786]"
                >
                  IT News
                </Link>
              </li>

              {isLoggedIn && userRole === 'user' && (
                <li>
                  <Link
                    to="/user-dashboard"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block py-3 text-[15.5px] font-semibold text-[#fa4786]"
                  >
                    Tickets
                  </Link>
                </li>
              )}

              {isLoggedIn && (
                <li>
                  <Link
                    to="/staff"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block py-3 text-[15.5px] font-semibold text-[#fa4786]"
                  >
                    IT Staff
                  </Link>
                </li>
              )}

              {isLoggedIn && userRole === 'admin' && (
                <>
                  <li>
                    <Link
                      to="/admin-dashboard"
                      onClick={() => setMobileMenuOpen(false)}
                      className="block py-3 text-[15.5px] font-semibold text-[#fa4786]"
                    >
                      Admin Dashboard
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/admin/ebooks"
                      onClick={() => setMobileMenuOpen(false)}
                      className="block py-3 text-[15.5px] font-semibold text-[#fa4786]"
                    >
                      Manage E-books
                    </Link>
                  </li>
                </>
              )}

              <li>
                <Link
                  to="/ebooks"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block py-3 text-[15.5px] font-semibold text-[#fa4786]"
                >
                  E-book
                </Link>
              </li>
            </ul>
          </nav>
        )}
      </header>

      {/* Bottom Scrolling Ticker Bar (Turbo marquee style) */}
      <div className="relative overflow-hidden border-b border-[#fee5ee] bg-white">
        <div
          className="flex w-max animate-turbo-marquee hover:[animation-play-state:paused]"
          style={{ animationPlayState: tickerPaused ? 'paused' : 'running' }}
        >
          {[0, 1].map((dup) => (
            <ul key={dup} className="flex shrink-0 items-center" aria-hidden={dup === 1}>
              {tickerItems.map((item, idx) => (
                <li key={`${dup}-${idx}`} className="flex shrink-0 items-center">
                  {item.external ? (
                    <a
                      href={item.to}
                      target="_blank"
                      rel="noopener noreferrer"
                      tabIndex={dup === 1 ? -1 : undefined}
                      className="flex shrink-0 items-center gap-2 px-4 py-2 text-[13px] font-semibold leading-5 text-[#fa4786] underline-offset-4 hover:underline sm:px-6 sm:text-[14px]"
                    >
                      <svg
                        viewBox="0 0 20 20"
                        className="h-3.5 w-3.5 shrink-0 text-[#fa4786]"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="m4.6 10.4 3.4 3.4 7.4-7.6"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                      <span className="whitespace-nowrap leading-5">{item.label}</span>
                    </a>
                  ) : (
                    <Link
                      to={item.to}
                      tabIndex={dup === 1 ? -1 : undefined}
                      className="flex shrink-0 items-center gap-2 px-4 py-2 text-[13px] font-semibold leading-5 text-[#fa4786] underline-offset-4 hover:underline sm:px-6 sm:text-[14px]"
                    >
                      <svg
                        viewBox="0 0 20 20"
                        className="h-3.5 w-3.5 shrink-0 text-[#fa4786]"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="m4.6 10.4 3.4 3.4 7.4-7.6"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                      <span className="whitespace-nowrap leading-5">{item.label}</span>
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setTickerPaused((prev) => !prev)}
          aria-label={tickerPaused ? 'Play ticker' : 'Pause ticker'}
          className="absolute inset-y-0 right-0 z-10 flex cursor-pointer items-center bg-[linear-gradient(to_right,rgba(255,255,255,0),#ffffff_35%)] pl-6 pr-3 text-[#fa4786] transition-opacity hover:opacity-75"
        >
          {tickerPaused ? (
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true">
              <path d="M4 2.5v11l9-5.5-9-5.5Z" />
            </svg>
          ) : (
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true">
              <rect x="3.5" y="2.5" width="3" height="11" rx="1" />
              <rect x="9.5" y="2.5" width="3" height="11" rx="1" />
            </svg>
          )}
        </button>
      </div>

      <div className="flex-1">{children}</div>
    </div>
  );
};

export default LayoutComponent;
