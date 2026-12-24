import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axios, { AxiosError } from 'axios';
import Header from '../components/Header';
import MessageModal, { ModalType } from '../components/MessageModal';
import { Order, OrderDictionaries } from '../interfaces/Order';
import './ProductForm.css';

export default function OrderForm() {
  const { orderNumber } = useParams<{ orderNumber: string }>();
  const isEditMode = Boolean(orderNumber);
  const navigate = useNavigate();

  const role = localStorage.getItem('role');
  const token = localStorage.getItem('token');

  const [dictionaries, setDictionaries] = useState<OrderDictionaries>({
    statuses: [],
    delivery_points: [],
  });

  const [articleNumber, setArticleNumber] = useState<string>('');
  const [statusId, setStatusId] = useState<number>(0);
  const [dpId, setDpId] = useState<number>(0);
  const [orderDate, setOrderDate] = useState<string>('');
  const [deliveryDate, setDeliveryDate] = useState<string>('');

  const [modal, setModal] = useState<{
    isOpen: boolean;
    type: ModalType;
    title: string;
    message: string;
  }>({
    isOpen: false,
    type: 'info',
    title: '',
    message: '',
  });

  useEffect(() => {
    if (role !== '1') {
      navigate('/orders');
      return;
    }

    document.title = isEditMode
      ? 'Редактирование заказа - Магазин обуви'
      : 'Добавление заказа - Магазин обуви';

    const headers = token ? { token } : {};

    const loadData = async () => {
      try {
        const dictRes = await axios.get<OrderDictionaries>('/api/orders/dictionaries', {
          headers,
        });
        setDictionaries(dictRes.data);

        if (!isEditMode) {
          if (dictRes.data.statuses.length > 0) setStatusId(dictRes.data.statuses[0].id);
          if (dictRes.data.delivery_points.length > 0) setDpId(dictRes.data.delivery_points[0].id);
        } else if (orderNumber) {
          const orderRes = await axios.get<Order>(`/api/orders/${orderNumber}`, { headers });
          const ord = orderRes.data;
          setArticleNumber(String(ord.order_number));
          setStatusId(ord.status_id);
          setDpId(ord.dp_id);
          setOrderDate(ord.order_date);
          setDeliveryDate(ord.delivery_date);
        }
      } catch {
        setModal({
          isOpen: true,
          type: 'error',
          title: 'Ошибка загрузки данных',
          message: 'Не удалось загрузить данные заказа или справочники. Вернитесь к списку заказов.',
        });
      }
    };

    loadData();
  }, [isEditMode, navigate, orderNumber, role, token]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const parsedOrderNumber = Number(articleNumber);
    if (!Number.isInteger(parsedOrderNumber) || parsedOrderNumber <= 0) {
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Ошибка валидации',
        message: 'Поле «Артикул заказа» должно быть положительным целым числом.',
      });
      return;
    }

    if (!orderDate.trim() || !deliveryDate.trim()) {
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Ошибка валидации',
        message: 'Необходимо заполнить «Дата заказа» и «Дата выдачи».',
      });
      return;
    }

    const payload = {
      order_number: parsedOrderNumber,
      status_id: statusId,
      dp_id: dpId,
      order_date: orderDate.trim(),
      delivery_date: deliveryDate.trim(),
    };

    try {
      const headers = token ? { token } : {};
      if (isEditMode && orderNumber) {
        await axios.put(`/api/orders/${orderNumber}`, payload, { headers });
      } else {
        await axios.post('/api/orders/', payload, { headers });
      }
      navigate('/orders');
    } catch (err) {
      const axiosErr = err as AxiosError<{ detail?: string }>;
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Ошибка сохранения заказа',
        message:
          axiosErr.response?.data?.detail ||
          'Не удалось сохранить заказ. Проверьте корректность заполненных полей.',
      });
    }
  };

  return (
    <div>
      <Header title={isEditMode ? 'Редактирование заказа' : 'Добавление заказа'} />

      <div className="form-page-container">
        <div className="form-top-bar">
          <button
            type="button"
            className="form-btn secondary"
            onClick={() => navigate('/orders')}
          >
            Назад к списку заказов
          </button>
        </div>

        <form className="product-form-card form-grid" onSubmit={handleSubmit}>
          <div className="form-row">
            <label htmlFor="order-article">Артикул заказа *</label>
            <input
              id="order-article"
              type="number"
              min="1"
              required
              disabled={isEditMode}
              value={articleNumber}
              onChange={(e) => setArticleNumber(e.target.value)}
            />
          </div>

          <div className="form-row">
            <label htmlFor="order-status">Статус заказа *</label>
            <select
              id="order-status"
              value={statusId}
              onChange={(e) => setStatusId(Number(e.target.value))}
            >
              {dictionaries.statuses.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-row">
            <label htmlFor="order-dp">Адрес пункта выдачи *</label>
            <select
              id="order-dp"
              value={dpId}
              onChange={(e) => setDpId(Number(e.target.value))}
            >
              {dictionaries.delivery_points.map((dp) => (
                <option key={dp.id} value={dp.id}>
                  {dp.address}
                </option>
              ))}
            </select>
          </div>

          <div className="form-row">
            <label htmlFor="order-date">Дата заказа (например, 25.12.2026) *</label>
            <input
              id="order-date"
              type="text"
              required
              placeholder="ДД.ММ.ГГГГ"
              value={orderDate}
              onChange={(e) => setOrderDate(e.target.value)}
            />
          </div>

          <div className="form-row">
            <label htmlFor="delivery-date">Дата выдачи (например, 27.12.2026) *</label>
            <input
              id="delivery-date"
              type="text"
              required
              placeholder="ДД.ММ.ГГГГ"
              value={deliveryDate}
              onChange={(e) => setDeliveryDate(e.target.value)}
            />
          </div>

          <div className="form-actions">
            <button type="submit" className="form-btn">
              {isEditMode ? 'Сохранить изменения' : 'Добавить заказ'}
            </button>
            <button
              type="button"
              className="form-btn secondary"
              onClick={() => navigate('/orders')}
            >
              Отмена
            </button>
          </div>
        </form>
      </div>

      <MessageModal
        isOpen={modal.isOpen}
        type={modal.type}
        title={modal.title}
        message={modal.message}
        onClose={() => setModal((prev) => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
}
