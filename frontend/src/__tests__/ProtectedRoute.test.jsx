import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import ProtectedRoute from '../components/auth/ProtectedRoute';

let lastNavigateProps = null;
jest.mock(
  'react-router-dom',
  () => ({
    Navigate: (props) => {
      lastNavigateProps = props;
      return <div data-testid="navigate">{props.to}</div>;
    },
  }),
  { virtual: true }
);

function makeFakeJwt(payload) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${header}.${body}.sig`;
}

describe('ProtectedRoute', () => {
  let container;
  let root;

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    localStorage.clear();
    lastNavigateProps = null;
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

  test('redirects unauthenticated visitor to /login', () => {
    act(() => {
      root.render(
        <ProtectedRoute allowedRoles={['admin']}>
          <div>Admin View</div>
        </ProtectedRoute>
      );
    });
    expect(lastNavigateProps).toEqual({ to: '/login', replace: true });
  });

  test('redirects user role away from admin route to /', () => {
    localStorage.setItem(
      'authToken',
      makeFakeJwt({ userId: 100001, role: 'user', exp: Math.floor(Date.now() / 1000) + 3600 })
    );

    act(() => {
      root.render(
        <ProtectedRoute allowedRoles={['admin']}>
          <div>Admin View</div>
        </ProtectedRoute>
      );
    });
    expect(lastNavigateProps).toEqual({ to: '/', replace: true });
  });

  test('renders children when token role matches allowedRoles', () => {
    localStorage.setItem(
      'authToken',
      makeFakeJwt({ userId: 100002, role: 'admin', exp: Math.floor(Date.now() / 1000) + 3600 })
    );

    act(() => {
      root.render(
        <ProtectedRoute allowedRoles={['admin']}>
          <div>Admin View</div>
        </ProtectedRoute>
      );
    });
    expect(lastNavigateProps).toBeNull();
    expect(container.textContent).toBe('Admin View');
  });
});
