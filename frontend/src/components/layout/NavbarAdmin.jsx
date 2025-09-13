import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';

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
    } catch (error) {
      console.error('Error decoding JWT token:', error);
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
          } catch (error) {
            console.error('Failed to parse stored user data', error);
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

  const navItemClass =
    'group relative flex h-[60px] items-center gap-1 whitespace-nowrap px-3 text-[15.5px] font-semibold tracking-[0.005em] text-white transition-colors md:h-[66px]';

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      {/* Top White Utility Bar */}
      <div className="hidden border-b border-[#fee5ee] bg-white lg:block">
        <div className="mx-auto flex h-[38px] max-w-[1240px] items-center justify-end gap-6 px-4 text-[13.5px] font-medium text-[#fa4786] md:px-8 xl:px-10">
          <span className="mr-auto inline-flex items-center gap-1.5 font-semibold text-[#fa4786]">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-[9999px] bg-[#fa4786]" />
            TechDesk Admin Console
          </span>
          <Link to="/" className="transition-opacity hover:opacity-80">
            กลับหน้าหลัก
          </Link>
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

      {/* Main Pink Fascia Header */}
      <header className="sticky top-0 z-50 w-full bg-[#fa4786] shadow-[0_1px_0_rgba(13,57,115,0.10),0_8px_28px_-20px_rgba(13,57,115,0.28)]">
        {/* Flush-left Angled White + Navy Stripe Logo Wedge */}
        <Link
          to="/admin-dashboard"
          aria-label="TechDesk Admin"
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
                Admin Panel
              </span>
              <span className="text-[19px] font-extrabold tracking-[-0.02em] md:text-[21px]">
                <span className="text-[#002f6c]">Tech</span>
                <span className="text-[#fa4786]">Desk</span>
              </span>
            </span>
          </span>
        </Link>

        <div className="mx-auto flex h-[60px] max-w-[1240px] items-center gap-3 pl-[156px] pr-4 md:h-[66px] md:pl-[196px] md:pr-8 xl:pl-[210px] xl:pr-10">
          <nav className="ml-2 hidden items-center md:flex" aria-label="Admin navigation">
            <ul className="flex items-center gap-1">
              <li>
                <Link to="/" className={navItemClass}>
                  <span>Home</span>
                  <span className="absolute inset-x-3 bottom-0 h-[2.5px] scale-x-0 rounded-[9999px] bg-white transition-transform duration-300 group-hover:scale-x-100" />
                </Link>
              </li>
              <li>
                <Link to="/admin-dashboard" className={navItemClass}>
                  <span>Dashboard</span>
                  <span className="absolute inset-x-3 bottom-0 h-[2.5px] scale-x-0 rounded-[9999px] bg-white transition-transform duration-300 group-hover:scale-x-100" />
                </Link>
              </li>
              <li>
                <Link to="/admin/reports" className={navItemClass}>
                  <span>รายงานสถิติ</span>
                  <span className="absolute inset-x-3 bottom-0 h-[2.5px] scale-x-0 rounded-[9999px] bg-white transition-transform duration-300 group-hover:scale-x-100" />
                </Link>
              </li>
              <li>
                <Link to="/admin/ebooks" className={navItemClass}>
                  <span>จัดการ E-book</span>
                  <span className="absolute inset-x-3 bottom-0 h-[2.5px] scale-x-0 rounded-[9999px] bg-white transition-transform duration-300 group-hover:scale-x-100" />
                </Link>
              </li>
              <li>
                <Link to="/admin/users" className={navItemClass}>
                  <span>จัดการผู้ใช้</span>
                  <span className="absolute inset-x-3 bottom-0 h-[2.5px] scale-x-0 rounded-[9999px] bg-white transition-transform duration-300 group-hover:scale-x-100" />
                </Link>
              </li>
              <li>
                <Link to="/admin/announcements" className={navItemClass}>
                  <span>ประกาศระบบ</span>
                  <span className="absolute inset-x-3 bottom-0 h-[2.5px] scale-x-0 rounded-[9999px] bg-white transition-transform duration-300 group-hover:scale-x-100" />
                </Link>
              </li>
            </ul>
          </nav>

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

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'ปิดเมนู' : 'เปิดเมนู'}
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

        {mobileMenuOpen && (
          <nav
            aria-label="เมนูผู้ดูแลมือถือ"
            className="border-b border-[#fee5ee] bg-white px-4 py-4 shadow-[0_22px_48px_-16px_rgba(250,71,134,0.25)] md:hidden"
          >
            <div className="mb-3 flex items-center justify-between border-b border-[#fee5ee] pb-3 text-xs font-medium text-[#4d6d98]">
              <span>ผู้ดูแลระบบ</span>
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
                  to="/admin-dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block py-3 text-[15.5px] font-semibold text-[#fa4786]"
                >
                  Dashboard
                </Link>
              </li>
              <li>
                <Link
                  to="/admin/reports"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block py-3 text-[15.5px] font-semibold text-[#fa4786]"
                >
                  รายงานสถิติ
                </Link>
              </li>
              <li>
                <Link
                  to="/admin/ebooks"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block py-3 text-[15.5px] font-semibold text-[#fa4786]"
                >
                  จัดการ E-book
                </Link>
              </li>
              <li>
                <Link
                  to="/admin/users"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block py-3 text-[15.5px] font-semibold text-[#fa4786]"
                >
                  จัดการผู้ใช้
                </Link>
              </li>
              <li>
                <Link
                  to="/admin/announcements"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block py-3 text-[15.5px] font-semibold text-[#fa4786]"
                >
                  ประกาศระบบ
                </Link>
              </li>
            </ul>
          </nav>
        )}
      </header>

      <div className="flex-1">{children}</div>
    </div>
  );
};

export default NavbarAdmin;
