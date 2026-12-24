import { useNavigate, useLocation } from 'react-router-dom';
import './Header.css';
import { HeaderProps } from '../interfaces/HeaderProps';

export default function Header({ title }: HeaderProps) {
  const navigate = useNavigate();
  const location = useLocation();

  const role = localStorage.getItem('role') || '';
  const userName = localStorage.getItem('userName') || 'Гость';
  const isManagerOrAdmin = role === '1' || role === '2';

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    localStorage.removeItem('userName');
    navigate('/');
  };

  return (
    <header className="app-header">
      <div className="header-left">
        <h2 className="header-title">{title}</h2>
        {isManagerOrAdmin && (
          <nav className="header-nav">
            <button
              type="button"
              className="header-btn"
              onClick={() => navigate('/products')}
              disabled={location.pathname === '/products'}
            >
              Товары
            </button>
            <button
              type="button"
              className="header-btn"
              onClick={() => navigate('/orders')}
              disabled={location.pathname === '/orders'}
            >
              Заказы
            </button>
          </nav>
        )}
      </div>

      <div className="header-right">
        <span className="header-username">{userName}</span>
        <button type="button" className="header-btn" onClick={handleLogout}>
          Выйти
        </button>
      </div>
    </header>
  );
}
