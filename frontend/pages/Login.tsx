import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { LoginResponse } from '../interfaces/LoginResponse';
import './Login.css';

export default function Login() {
  const [login, setLogin] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [error, setError] = useState<string>('');
  const navigate = useNavigate();

  useEffect(() => {
    document.title = 'Авторизация - Магазин обуви';
  }, []);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    try {
      const res = await axios.post<LoginResponse>('/api/auth/', {
        login,
        password,
      });

      localStorage.setItem('token', res.data.token);
      localStorage.setItem('role', String(res.data.role));

      const fullName = [res.data.surname, res.data.name, res.data.patronymic]
        .filter(Boolean)
        .join(' ');
      localStorage.setItem('userName', fullName);

      navigate('/products');
    } catch {
      setError('Неверный логин или пароль. Проверьте введенные данные и повторите попытку.');
    }
  };

  const handleGuestLogin = () => {
    localStorage.removeItem('token');
    localStorage.setItem('role', 'guest');
    localStorage.setItem('userName', 'Гость');
    navigate('/products');
  };

  return (
    <div className="login-container">
      <form className="login-form" onSubmit={handleSubmit}>
        <h2 className="login-title">Вход в систему</h2>
        {error && <div className="login-error">{error}</div>}
        <input
          className="login-input"
          placeholder="Логин"
          required
          value={login}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setLogin(e.target.value)}
        />
        <input
          className="login-input"
          type="password"
          placeholder="Пароль"
          required
          value={password}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPassword(e.target.value)}
        />
        <button className="login-btn" type="submit">
          Войти
        </button>
        <button className="login-guest-btn" type="button" onClick={handleGuestLogin}>
          Войти как гость
        </button>
      </form>
    </div>
  );
}
