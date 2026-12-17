import { FormEvent, useEffect, useState } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { fetchRoom, createBooking, PaymentMethod, Room } from '../api/hotel';
import { useSession } from '../sessionContext';
import RoomGallery from '../components/RoomGallery';

export default function RoomPage() {
  const { id } = useParams();
  const [dates] = useSearchParams();
  const { session } = useSession();
  const [room, setRoom] = useState<Room | null>(null);
  const [checkIn, setCheckIn] = useState(dates.get('checkIn') ?? '');
  const [checkOut, setCheckOut] = useState(dates.get('checkOut') ?? '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('AT_CHECK_IN');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    setError('');
    setRoom(null);
    if (id) fetchRoom(Number(id))
      .then((value) => { if (active) setRoom(value); })
      .catch((err) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [id]);

  async function onBook(event: FormEvent) {
    event.preventDefault();
    if (!room || !session) return;
    setMessage('');
    setError('');
    setSubmitting(true);
    try {
      await createBooking({ roomId: room.id, checkIn, checkOut, paymentMethod }, session.token);
      setMessage('Бронирование успешно создано!');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  if (error && !room) return <div className="page center-note">Ошибка: {error}</div>;
  if (!room) return <div className="page center-note">Загрузка...</div>;

  const nights = Math.round((Date.parse(checkOut) - Date.parse(checkIn)) / 86_400_000);

  return (
    <main className="page room-page">
      <Link className="back-link" to="/">← Назад к каталогу</Link>
      <div className="room-detail">
        <RoomGallery key={room.id} room={room} detail />
        <div className="room-info">
          <h1>{room.name}</h1>
          <p className="room-type">{room.type} · до {room.capacity} чел.</p>
          <p className="room-desc">{room.description}</p>
          {room.amenities && <p><strong>Удобства</strong> · {room.amenities}</p>}
          {room.policies && <p><strong>Условия проживания</strong> · {room.policies}</p>}
          <div className="room-price">{room.price.toLocaleString('ru-RU')} ₽ <span>/ ночь</span></div>

          {session?.account.role === 'GUEST' && (
            <div className="form-card">
              <h2>Забронировать</h2>
              <form className="form" onSubmit={onBook}>
                <label>Заезд<input type="date" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} required /></label>
                <label>Выезд<input type="date" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} required /></label>
                <label>Способ оплаты<select value={paymentMethod}
                  onChange={(event) => setPaymentMethod(event.target.value as PaymentMethod)}>
                  <option value="AT_CHECK_IN">Оплата при заезде</option>
                  <option value="DEMO_PREPAY">Учебная предоплата</option>
                </select></label>
                {nights > 0 && <p className="payment-summary">
                  <strong>{(nights * room.price).toLocaleString('ru-RU')} ₽</strong>
                  <span>{nights} ноч. × {room.price.toLocaleString('ru-RU')} ₽</span>
                </p>}
                {paymentMethod === 'DEMO_PREPAY' && <p className="field-note">
                  Подтвердите тестовую оплату в разделе «Мои бронирования». Деньги не списываются.
                </p>}
                <button disabled={submitting}>Забронировать</button>
              </form>
              {message && <p role="status" className="success">{message} <Link to="/bookings">Мои бронирования</Link></p>}
              {error && <p role="alert" className="error">{error}</p>}
            </div>
          )}
          {!session && <p><Link to="/login">Войдите</Link>, чтобы забронировать номер.</p>}
        </div>
      </div>
    </main>
  );
}
