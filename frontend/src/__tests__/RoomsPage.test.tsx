import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import RoomsPage from '../pages/RoomsPage';
import * as api from '../api/hotel';

describe('RoomsPage', () => {
  it('renders rooms from API', async () => {
    vi.spyOn(api, 'fetchRooms').mockResolvedValue([
      {
        id: 1,
        name: 'Стандарт',
        type: 'Одноместный',
        price: 3500,
        capacity: 1,
        description: 'Описание',
        imageUrl: '',
        photos: [{ id: 1, demoPath: '/demo/classic-1.jpg' }, { id: 2, demoPath: '/demo/classic-2.jpg' }],
      },
    ]);

    render(
      <MemoryRouter>
        <RoomsPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Стандарт')).toBeInTheDocument();
    });
    expect(screen.getByText(/3\s?500/)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Стандарт — фото 1' })).toHaveAttribute('src', '/demo/classic-1.jpg');
    await userEvent.click(screen.getByRole('button', { name: 'Следующая фотография' }));
    expect(screen.getByRole('img', { name: 'Стандарт — фото 2' })).toHaveAttribute('src', '/demo/classic-2.jpg');
  });
});