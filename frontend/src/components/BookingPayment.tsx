import { Booking } from '../api/hotel';

export default function BookingPayment({ booking }: { booking: Booking }) {
  if (booking.totalPrice == null) return null;
  const demo = booking.paymentMethod === 'DEMO_PREPAY';
  return (
    <div className="payment-summary">
      <strong>{booking.totalPrice.toLocaleString('ru-RU')} ₽</strong>
      <span>{demo ? 'Учебная предоплата' : 'Оплата при заезде'}</span>
      <span className="payment-status">
        {booking.paidAt ? (demo ? 'Тестовая оплата подтверждена' : 'Оплата отмечена')
          : booking.status === 'CANCELLED' ? 'Бронь отменена' : 'Ожидает оплаты'}
      </span>
    </div>
  );
}
