import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchRooms, Room } from '../api/hotel';

export default function RoomsPage() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchRooms().then(setRooms).catch((e) => setError(e.message));
  }, []);

  return (
    <div className="page">
      <header className="topbar">
        <div className="brand">
          <span className="brand-badge">H</span>
          Hotel Service
        </div>
        <div className="topbar-note">Бронирование номеров</div>
      </header>

      <section className="hero">
        <h1>Выберите номер</h1>
        <p>Уютные номера на любой вкус. Бронирование занимает меньше минуты.</p>
      </section>

      {error && <p className="error">Ошибка: {error}</p>}

      <div className="cards">
        {rooms.map((room) => (
          <div key={room.id} className="card">
            <div className="card-media">
              <img src={room.imageUrl} alt={room.name} />
              <span className="card-price-tag">{room.price} ₽ / ночь</span>
            </div>
            <div className="card-body">
              <div className="card-title">{room.name}</div>
              <div className="card-meta">{room.type} · до {room.capacity} чел.</div>
              <Link className="link-btn" to={`/rooms/${room.id}`}>Подробнее</Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}