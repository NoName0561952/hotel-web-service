import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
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
        imageUrl: 'data:image/svg+xml;utf8,<svg/>',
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
    expect(screen.getByText(/3500/)).toBeInTheDocument();
  });
});