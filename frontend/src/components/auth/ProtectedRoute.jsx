import { Navigate } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';

const ProtectedRoute = ({ children, allowedRoles = ['admin'] }) => {
  const token = localStorage.getItem('authToken');
  if (!token) {
    return <Navigate to="/login" replace />;
  }

  try {
    const decoded = jwtDecode(token);
    if (!decoded || (decoded.exp && decoded.exp * 1000 <= Date.now())) {
      localStorage.removeItem('authToken');
      localStorage.removeItem('decodedToken');
      return <Navigate to="/login" replace />;
    }

    if (!allowedRoles.includes(decoded.role)) {
      const fallbackPath = decoded.role === 'admin' ? '/admin-dashboard' : '/';
      return <Navigate to={fallbackPath} replace />;
    }

    return children;
  } catch (err) {
    localStorage.removeItem('authToken');
    localStorage.removeItem('decodedToken');
    return <Navigate to="/login" replace />;
  }
};

export default ProtectedRoute;
