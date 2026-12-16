import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import RoomPage from '../pages/RoomPage';
import * as api from '../api/hotel';

describe('RoomPage', () => {
  it('books a room and shows success message', async () => {
    vi.spyOn(api, 'fetchRoom').mockResolvedValue({
      id: 1,
      name: 'Стандарт',
      type: 'Одноместный',
      price: 3500,
      capacity: 1,
      description: 'Описание',
      imageUrl: 'data:image/svg+xml;utf8,<svg/>',
    });
    const createBookingMock = vi.spyOn(api, 'createBooking').mockResolvedValue();

    render(
      <MemoryRouter initialEntries={['/rooms/1']}>
        <Routes>
          <Route path="/rooms/:id" element={<RoomPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Стандарт')).toBeInTheDocument();
    });

    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Заезд'), '2026-12-20');
    await user.type(screen.getByLabelText('Выезд'), '2026-12-25');
    await user.type(screen.getByLabelText('Имя гостя'), 'Иван');
    await user.click(screen.getByRole('button', { name: 'Забронировать' }));

    await waitFor(() => {
      expect(createBookingMock).toHaveBeenCalledWith({
        roomId: 1,
        checkIn: '2026-12-20',
        checkOut: '2026-12-25',
        guestName: 'Иван',
      });
    });
    expect(screen.getByText('Бронирование успешно создано!')).toBeInTheDocument();
  });
});