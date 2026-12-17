import { useEffect, useState } from 'react';
import { api, Booking, statusLabels } from '../api/hotel';
import BookingPayment from '../components/BookingPayment';
import { useSession } from '../sessionContext';



export default function BookingsPage() {
  const token = useSession().session?.token;
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<Booking[]>('/bookings', 'GET', undefined, token)
      .then(setBookings).catch((err) => setError(err.message)).finally(() => setLoading(false));
  }, [token]);

  async function updateBooking(id: number, action: 'status' | 'payment') {
    setError('');
    try {
      const updated = await api<Booking>('/bookings/' + id + '/' + action, 'PUT', action === 'status' ? { status: 'CANCELLED' } : undefined, token);
      setBookings((previous) => previous.map((entry) => entry.id === id ? updated : entry));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <main className="page">
      <h1>Мои бронирования</h1>
      {error && <p role="alert" className="error">{error}</p>}
      {loading && <p>Загрузка…</p>}
      {!loading && !error && !bookings.length && <p>У вас пока нет бронирований.</p>}
      {bookings.map((item) => (
        <article className="form-card record" key={item.id}>
          <h2>{item.roomName}</h2>
          <p>{item.checkIn} — {item.checkOut}</p>
          <p>{statusLabels[item.status]}</p>
          <BookingPayment booking={item} />
          <div className="actions">
            {item.status !== 'CANCELLED' && item.paymentMethod === 'DEMO_PREPAY' && !item.paidAt && item.totalPrice != null &&
              <button type="button" onClick={() => void updateBooking(item.id, 'payment')}>Подтвердить учебную оплату</button>}
            {item.status === 'CONFIRMED' && <button type="button" className="secondary"
              onClick={() => void updateBooking(item.id, 'status')}>Отменить бронь</button>}
          </div>
        </article>
      ))}
    </main>
  );
}
