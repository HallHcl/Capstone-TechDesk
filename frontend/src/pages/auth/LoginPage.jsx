import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate, Link } from 'react-router-dom';
import { FaUser, FaLock, FaSignInAlt } from 'react-icons/fa';
import { API_BASE } from '../../services/api';

const LoginPage = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    try {
      const response = await axios.post(`${API_BASE}/api/auth/login`, { username, password });
      const { token, user } = response.data;

      localStorage.setItem('authToken', token);
      localStorage.setItem('decodedToken', JSON.stringify(user));

      if (user?.role === 'admin') {
        navigate('/admin-dashboard');
      } else {
        navigate('/user-dashboard');
      }
    } catch (error) {
      setErrorMessage('Invalid credentials, please try again.');
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[linear-gradient(135deg,#667eea_0%,#764ba2_100%)] px-4 py-10">
      <div className="w-full max-w-[420px] animate-login-fade-in overflow-hidden rounded-xl bg-white/95 shadow-[0_12px_32px_rgba(0,0,0,0.22)]">
        <div className="p-8">
          <div className="mb-7 text-center">
            <div className="mx-auto mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[linear-gradient(135deg,#667eea,#764ba2)] text-sm font-bold tracking-wider text-white">
              TD
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[#4a5568]">Welcome Back</h1>
            <p className="mt-1 text-sm text-[#718096]">Please enter your credentials to login</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="username" className="mb-1.5 block text-xs font-semibold text-ink">
                Username
              </label>
              <div className="relative flex items-center">
                <FaUser
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 text-sm text-ink-muted"
                />
                <input
                  type="text"
                  id="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  placeholder="Username"
                  className="w-full rounded-lg border border-line bg-surface py-2.5 pr-3.5 pl-10 text-sm text-ink outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/20"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-xs font-semibold text-ink">
                Password
              </label>
              <div className="relative flex items-center">
                <FaLock
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 text-sm text-ink-muted"
                />
                <input
                  type="password"
                  id="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="Password"
                  className="w-full rounded-lg border border-line bg-surface py-2.5 pr-3.5 pl-10 text-sm text-ink outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/20"
                />
              </div>
            </div>

            {errorMessage && (
              <p
                role="alert"
                className="rounded-lg border border-[#fecdd3] bg-[#fff1f2] px-3.5 py-2.5 text-center text-sm font-medium text-[#be123c]"
              >
                {errorMessage}
              </p>
            )}

            <button
              type="submit"
              className="mt-2 flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[linear-gradient(to_right,#667eea,#764ba2)] px-4 py-2.5 text-sm font-semibold text-white transition-all hover:-translate-y-0.5 hover:shadow-[0_5px_15px_rgba(0,0,0,0.2)]"
            >
              <FaSignInAlt aria-hidden="true" />
              <span>Login</span>
            </button>
          </form>

          <div className="mt-6 border-t border-line pt-5 text-center">
            <Link
              to="/"
              className="text-sm font-medium text-ink-muted transition-colors hover:text-brand"
            >
              ← กลับหน้าหลัก IT Support System
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
