import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { fetchAuthenticatedUser, readStoredUser } from '../../api/zeadApi';

export default function ProtectedRoute({ allowedRoles = [], children }) {
  const [user, setUser] = useState(() => readStoredUser());

  useEffect(() => {
    let active = true;
    const stored = readStoredUser();
    if (!stored?.token) {
      setUser(null);
      return;
    }

    fetchAuthenticatedUser()
      .then((result) => {
        if (!active) return;
        if (result.user) {
          setUser({ ...result.user, token: stored.token });
        } else {
          setUser(null);
        }
      })
      .catch(() => {
        // Keep current client session if backend is temporarily unreachable
      });

    return () => {
      active = false;
    };
  }, []);

  if (!user || !user.token) {
    return <Navigate to="/" replace />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return <Navigate to={user.route || '/'} replace />;
  }

  return children;
}
