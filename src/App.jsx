import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Navbar from './common/Navbar/Navbar';
import LoginPage from './auth/LoginPage/LoginPage';
import AdvertiserPage from './advertiser/AdvertiserPage/AdvertiserPage';
import AdTheatresPage from './advertiser/AdTheatresPage/AdTheatresPage';
import DistributorPage from './distributor/DistributorPage/DistributorPage';
import TheatreAdminPage from './theatre-admin/TheatreAdminPage/TheatreAdminPage';
import SuperadminPage from './superadmin/SuperadminPage/SuperadminPage';
import AboutPage from './common/AboutPage/AboutPage';
import ProtectedRoute from './common/ProtectedRoute/ProtectedRoute';

function AppLayout() {
  const { pathname } = useLocation();
  const isFullScreenRoute =
    pathname === '/' ||
    pathname === '/login' ||
    pathname.startsWith('/advertiser') ||
    pathname.startsWith('/theatre-admin') ||
    pathname.startsWith('/theatreadmin') ||
    pathname === '/superadmin';

  if (isFullScreenRoute) {
    return (
      <Routes>
        <Route path="/" element={<LoginPage />} />
        <Route path="/login" element={<Navigate to="/" replace />} />
        <Route
          path="/advertiser/:userId"
          element={
            <ProtectedRoute allowedRoles={['advertiser', 'superadmin']}>
              <AdvertiserPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/advertiser"
          element={
            <ProtectedRoute allowedRoles={['advertiser', 'superadmin']} requireUserParam>
              <AdvertiserPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/advertiser/:userId/ads/:adId/theatres"
          element={
            <ProtectedRoute allowedRoles={['advertiser', 'superadmin']}>
              <AdTheatresPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/advertiser/ads/:adId/theatres"
          element={
            <ProtectedRoute allowedRoles={['advertiser', 'superadmin']} requireUserParam>
              <AdTheatresPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/theatre-admin/:userId"
          element={
            <ProtectedRoute allowedRoles={['theatre_admin', 'superadmin']}>
              <TheatreAdminPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/theatre-admin"
          element={
            <ProtectedRoute allowedRoles={['theatre_admin', 'superadmin']} requireUserParam>
              <TheatreAdminPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/theatreadmin"
          element={
            <ProtectedRoute allowedRoles={['theatre_admin', 'superadmin']} requireUserParam>
              <TheatreAdminPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/superadmin"
          element={
            <ProtectedRoute allowedRoles={['superadmin']}>
              <SuperadminPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-zead-bg text-zead-text">
      <Navbar />
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-8">
        <Routes>
          <Route
            path="/distributor"
            element={
              <ProtectedRoute allowedRoles={['distributor', 'superadmin']}>
                <DistributorPage />
              </ProtectedRoute>
            }
          />
          <Route path="/about" element={<AboutPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <footer className="border-t border-zead-ring/80 py-4 text-center text-xs text-zead-muted">
        ZEAD • Vite + React + Tailwind CSS
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppLayout />
    </BrowserRouter>
  );
}
