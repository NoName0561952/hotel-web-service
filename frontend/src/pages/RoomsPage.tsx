import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchRooms, Room } from '../api/hotel';
import RoomGallery from '../components/RoomGallery';

export default function RoomsPage() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [dates, setDates] = useState({ checkIn: '', checkOut: '' });
  const [query, setQuery] = useState({ checkIn: '', checkOut: '' });

  useEffect(() => {
    let active = true;
    setError(null);
    setLoading(true);
    fetchRooms(query.checkIn, query.checkOut).then((result) => {
      if (active) setRooms(result);
    }).catch((err) => {
      if (active) setError(err.message);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [query]);

  function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setQuery({ ...dates });
  }

  return (
    <main className="page catalog">
      <section className="hero">
        <div className="hero-copy">
          <h1>Номера <em>для отдыха</em></h1>
          <p>Выберите номер и проверьте, свободен ли он на ваши даты.</p>
        </div>
        <img src="/demo/suite-1.jpg" alt="Номер с мягким светом и креслами у окна" />
      </section>

      <form className="date-filter" onSubmit={filter}>
        <label>Заезд<input name="checkIn" type="date" value={dates.checkIn}
          onChange={(event) => setDates({ ...dates, checkIn: event.target.value })} /></label>
        <label>Выезд<input name="checkOut" type="date" value={dates.checkOut} min={dates.checkIn || undefined}
          onChange={(event) => setDates({ ...dates, checkOut: event.target.value })} /></label>
        <button>Проверить даты</button>
        {(query.checkIn || query.checkOut) && <button type="button" className="secondary" onClick={() => {
          const empty = { checkIn: '', checkOut: '' };
          setDates(empty);
          setQuery(empty);
        }}>Сбросить</button>}
      </form>

      <div className="section-heading">
        <h2>{query.checkIn && query.checkOut ? 'Свободные номера' : 'Каталог номеров'}</h2>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {loading && <p role="status">Загрузка…</p>}
      {!loading && !error && !rooms.length && <p>На выбранные даты нет свободных номеров.</p>}
      {!loading && !error && <div className="cards">
        {rooms.map((room) => (
          <article key={room.id} className="card">
            <RoomGallery room={room} />
            <div className="card-body">
              <p className="room-type">{room.type} · до {room.capacity} чел.</p>
              <h3>{room.name}</h3>
              <div className="card-footer">
                <p className="room-price">{room.price.toLocaleString('ru-RU')} ₽ <span>/ ночь</span></p>
                <Link className="link-btn" to={'/rooms/' + room.id + (query.checkIn && query.checkOut
                  ? '?' + new URLSearchParams(query) : '')} aria-label={'Подробнее о номере «' + room.name + '»'}>Подробнее <span aria-hidden="true">↗</span></Link>
              </div>
            </div>
          </article>
        ))}
      </div>}
    </main>
  );
}
