import { BrowserRouter, Routes, Route } from 'react-router-dom';
import RoomsPage from './pages/RoomsPage';
import RoomPage from './pages/RoomPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<RoomsPage />} />
        <Route path="/rooms/:id" element={<RoomPage />} />
      </Routes>
    </BrowserRouter>
  );
}