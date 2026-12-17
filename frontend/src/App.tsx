import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { api } from './api/hotel';
import { SessionProvider } from './session';
import { useSession } from './sessionContext';
import RoomsPage from './pages/RoomsPage';
import RoomPage from './pages/RoomPage';
import AccountPage from './pages/AccountPage';
import BookingsPage from './pages/BookingsPage';
import StaffPage from './pages/StaffPage';
import Navigation from './components/Navigation';

function HotelRoutes() {
  const { session, setSession } = useSession();
  const navigate = useNavigate();

  async function logout() {
    try {
      await api('/account/logout', 'POST', undefined, session?.token);
    } finally {
      setSession(null);
      navigate('/');
    }
  }

  return (
    <>
      <Navigation account={session?.account} onLogout={() => void logout().catch(console.error)} />
      <Routes>
        <Route path="/" element={<RoomsPage />} />
        <Route path="/rooms/:id" element={<RoomPage />} />
        <Route path="/login" element={session ? <Navigate to="/profile" replace /> : <AccountPage />} />
        <Route path="/profile" element={session ? <AccountPage /> : <Navigate to="/login" replace />} />
        <Route path="/bookings" element={session?.account.role === 'GUEST' ? <BookingsPage /> : <Navigate to="/" replace />} />
        <Route path="/staff" element={session?.account.role === 'STAFF' ? <StaffPage /> : <Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

export default function App() {
  return <BrowserRouter><SessionProvider><HotelRoutes /></SessionProvider></BrowserRouter>;
}
