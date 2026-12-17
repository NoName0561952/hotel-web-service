import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, it, expect } from 'vitest';
import * as hotel from '../api/hotel';
import StaffPage from '../pages/StaffPage';

it('combines booking filters and updates check-in without replacing the card', async () => {
  const room = { id: 1, name: 'Стандарт', type: 'Одноместный', price: 3500, capacity: 1,
    description: '', imageUrl: null };
  const booking: hotel.Booking = {
    id: 11, roomId: 1, roomName: 'Стандарт', accountId: 1, guestName: 'Анна Волкова',
    email: 'anna@example.test', checkIn: '2026-12-20', checkOut: '2026-12-24',
    status: 'CONFIRMED', arrivedAt: null, departedAt: null, paymentMethod: 'AT_CHECK_IN',
    paidAt: null, totalPrice: 14000,
  };
  vi.spyOn(hotel, 'api').mockImplementation(async (path) => {
    if (path === '/staff/rooms') return [room, { ...room, id: 2, name: 'Люкс' }] as never;
    if (path === '/bookings') return [booking, { ...booking, id: 12, roomId: 2, roomName: 'Люкс',
      guestName: 'Борис Орлов', email: 'boris@example.test' }] as never;
    if (path === '/bookings/11/status') return { ...booking, status: 'CHECKED_IN',
      arrivedAt: '2026-12-20T14:00:00Z' } as never;
    throw new Error('Unexpected request: ' + path);
  });
  const user = userEvent.setup();
  render(<StaffPage />);
  await user.type(await screen.findByRole('searchbox', { name: 'Поиск по названию' }), 'люкс');
  expect(screen.queryByText('Стандарт')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Редактировать' }));
  expect(screen.getByRole('combobox', { name: 'Категория' })).toHaveValue('Одноместный');

  await user.click(screen.getByRole('button', { name: 'Бронирования' }));
  await user.type(await screen.findByRole('searchbox', { name: 'Гость или email' }), 'Волкова');
  fireEvent.change(screen.getByLabelText('Дата проживания'), { target: { value: '2026-12-21' } });
  await user.selectOptions(screen.getByLabelText('Номер'), '1');
  expect(screen.queryByText(/Борис Орлов/)).not.toBeInTheDocument();
  const card = screen.getByRole('article');
  await user.click(within(card).getByRole('button', { name: 'Отметить заезд' }));
  expect(await within(card).findByRole('button', { name: 'Отметить выезд' })).toBeInTheDocument();
  expect(screen.getByRole('article')).toBe(card);
  expect(screen.getByLabelText('Номер')).toHaveValue('1');
});
