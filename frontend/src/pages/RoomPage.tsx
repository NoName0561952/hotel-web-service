import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { fetchRoom, createBooking, Room } from '../api/hotel';

export default function RoomPage() {
  const { id } = useParams();
  const [room, setRoom] = useState<Room | null>(null);
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [guestName, setGuestName] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (id) fetchRoom(Number(id)).then(setRoom).catch((e) => setError(e.message));
  }, [id]);

  const onBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setError(null);
    try {
      await createBooking({ roomId: room!.id, checkIn, checkOut, guestName });
      setMessage('Бронирование успешно создано!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка бронирования');
    }
  };

  if (error && !room) return <div className="page center-note">Ошибка: {error}</div>;
  if (!room) return <div className="page center-note">Загрузка...</div>;

  return (
    <div className="page">
      <Link className="back-link" to="/">← Назад к каталогу</Link>
      <div className="booking-banner">Бронирование номера</div>

      <div className="room-detail">
        <img src={room.imageUrl} alt={room.name} />

        <div className="room-info">
          <h2>{room.name}</h2>
          <p className="room-type">{room.type} · до {room.capacity} чел.</p>
          <p className="room-desc">{room.description}</p>
          <div className="room-price">{room.price} ₽ <span>/ ночь</span></div>

          <div className="form-card">
            <h3>Забронировать</h3>
            <form className="form" onSubmit={onBook}>
              <label>
                Заезд
                <input type="date" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} required />
              </label>
              <label>
                Выезд
                <input type="date" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} required />
              </label>
              <label>
                Имя гостя
                <input type="text" value={guestName} onChange={(e) => setGuestName(e.target.value)} required />
              </label>
              <button type="submit">Забронировать</button>
            </form>

            {message && <p className="success">{message}</p>}
            {error && <p className="error">{error}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}