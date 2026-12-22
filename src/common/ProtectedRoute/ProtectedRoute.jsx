import { useEffect, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { fetchAuthenticatedUser, getUserPortalPath, readStoredUser } from '../../api/zeadApi';

export default function ProtectedRoute({
  allowedRoles = [],
  requireUserParam = false,
  children
}) {
  const { userId, adId } = useParams();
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
    return <Navigate to={getUserPortalPath(user)} replace />;
  }

  const userPortal = getUserPortalPath(user);

  // Redirect generic /advertiser or /theatre-admin URLs to the user's unique /:userId route
  if (requireUserParam && !userId && (user.role === 'advertiser' || user.role === 'theatre_admin')) {
    if (adId) {
      return <Navigate to={`${userPortal}/ads/${adId}/theatres`} replace />;
    }
    return <Navigate to={userPortal} replace />;
  }

  // Enforce unique user URL ownership (each user can only view their own :userId page)
  if (userId && user.role !== 'superadmin' && userId !== user.id) {
    if (adId && user.role === 'advertiser') {
      return <Navigate to={`${userPortal}/ads/${adId}/theatres`} replace />;
    }
    return <Navigate to={userPortal} replace />;
  }

  return children;
}
