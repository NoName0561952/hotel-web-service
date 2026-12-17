import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import * as hotel from './api/hotel';

describe('Navigation', () => {
  it('opens the menu and closes it after navigating', async () => {
    vi.spyOn(hotel, 'fetchRooms').mockResolvedValue([]);
    const user = userEvent.setup();
    render(<App />);

    const nav = screen.getByRole('navigation');
    const toggle = within(nav).getByText('Меню');
    expect(toggle.closest('details')).not.toHaveAttribute('open');
    await user.click(toggle);
    expect(toggle.closest('details')).toHaveAttribute('open');

    await user.click(within(nav).getByRole('link', { name: 'Войти' }));
    expect(await screen.findByRole('heading', { name: 'Вход' })).toBeInTheDocument();
    expect(toggle.closest('details')).not.toHaveAttribute('open');
  });
}
);
