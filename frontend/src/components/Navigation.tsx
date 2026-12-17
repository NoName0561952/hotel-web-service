import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Account } from '../api/hotel';

export default function Navigation({ account, onLogout }: { account?: Account; onLogout: () => void }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);
  const location = useLocation();

  useEffect(() => {
    if (menu.current) menu.current.open = false;
  }, [location]);

  useEffect(() => {
    function closeOutside(event: PointerEvent) {
      if (menu.current && !menu.current.contains(event.target as Node)) menu.current.open = false;
    }
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, []);

  return (
    <header className="site-header">
      <nav className="app-nav" aria-label="Основная навигация">
        <Link className="brand" to="/"><span className="brand-mark" aria-hidden="true">H</span> Hotel Service</Link>
        <details ref={menu} className="site-menu" onKeyDown={(event) => {
          if (event.key === 'Escape' && menu.current?.open) {
            menu.current.open = false;
            trigger.current?.focus();
          }
        }}>
          <summary ref={trigger}><span className="menu-icon" aria-hidden="true" /> Меню</summary>
          <div className="menu-panel">
            <Link to="/">Каталог номеров</Link>
            {account ? <>
              <Link to="/profile">Профиль</Link>
              {account.role === 'STAFF' ? <Link to="/staff">Раздел сотрудника</Link>
                : <Link to="/bookings">Мои бронирования</Link>}
              <button type="button" onClick={onLogout}>Выйти</button>
            </> : <Link to="/login">Войти</Link>}
          </div>
        </details>
      </nav>
    </header>
  );
}
