import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import LoginPage from '../pages/auth/LoginPage';

const mockNavigate = jest.fn();

jest.mock('axios', () => ({
  post: jest.fn(),
}));

jest.mock(
  'react-router-dom',
  () => ({
    useNavigate: () => mockNavigate,
    Link: ({ to, className, children }) => (
      <a href={to} className={className}>
        {children}
      </a>
    ),
  }),
  { virtual: true }
);

function setInputValue(input, value) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
  setter.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('LoginPage (Tailwind pilot)', () => {
  let container;
  let root;

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    localStorage.clear();
    mockNavigate.mockReset();
    axios.post.mockReset();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  test('renders Tailwind utilities without inline <style> or .login-btn collision', () => {
    act(() => {
      root.render(<LoginPage />);
    });

    expect(container.querySelector('style')).toBeNull();
    const submitBtn = container.querySelector('button[type="submit"]');
    expect(submitBtn).not.toBeNull();
    expect(submitBtn.classList.contains('login-btn')).toBe(false);
    expect(submitBtn.className).toContain('bg-[linear-gradient(to_right,#667eea,#764ba2)]');
  });

  test('shows error message when login fails', async () => {
    axios.post.mockRejectedValueOnce(new Error('Unauthorized'));

    act(() => {
      root.render(<LoginPage />);
    });

    act(() => {
      setInputValue(container.querySelector('#username'), 'demo_user');
      setInputValue(container.querySelector('#password'), 'bad_pass');
    });

    await act(async () => {
      container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    const alertEl = container.querySelector('[role="alert"]');
    expect(alertEl).not.toBeNull();
    expect(alertEl.textContent).toBe('Invalid credentials, please try again.');
  });

  test('redirects user to /user-dashboard and admin to /admin-dashboard on login success', async () => {
    axios.post.mockResolvedValueOnce({
      data: { token: 'fake-jwt-user', user: { userId: 100001, username: 'demo_user', role: 'user' } },
    });

    act(() => {
      root.render(<LoginPage />);
    });

    act(() => {
      setInputValue(container.querySelector('#username'), 'demo_user');
      setInputValue(container.querySelector('#password'), 'pass');
    });

    await act(async () => {
      container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(mockNavigate).toHaveBeenCalledWith('/user-dashboard');

    axios.post.mockResolvedValueOnce({
      data: { token: 'fake-jwt-admin', user: { userId: 100002, username: 'demo_admin', role: 'admin' } },
    });

    await act(async () => {
      container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(mockNavigate).toHaveBeenCalledWith('/admin-dashboard');
  });
});
