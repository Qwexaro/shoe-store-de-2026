import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { LoginResponse } from '../interfaces/LoginResponse';


export default function Login() {
  const [login, setLogin] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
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
    } catch (err) {
      alert('Неверный логин или пароль');
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <h2>Авторизация</h2>
      <input
        placeholder="Логин"
        required
        value={login}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setLogin(e.target.value)}
      />
      <input
        type="password"
        placeholder="Пароль"
        required
        value={password}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPassword(e.target.value)}
      />
      <button type="submit">Войти</button>
    </form>
  );
}
