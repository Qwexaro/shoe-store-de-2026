import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios, { AxiosError } from 'axios';
import Header from '../components/Header';
import MessageModal, { ModalType } from '../components/MessageModal';
import { Order } from '../interfaces/Order';
import './Orders.css';

export default function Orders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [orderToDelete, setOrderToDelete] = useState<Order | null>(null);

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

  const navigate = useNavigate();

  const rawRole = localStorage.getItem('role');
  const role = rawRole ? rawRole.trim() : '';
  const token = localStorage.getItem('token');
  const isAdmin = role === '1';
  const hasAccess = role === '1' || role === '2';

  const fetchOrders = () => {
    setLoading(true);
    axios
      .get<Order[]>('/api/orders/', {
        headers: token ? { token } : {},
      })
      .then((res) => setOrders(res.data))
      .catch((err) => {
        console.error('Ошибка загрузки заказов:', err);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (!hasAccess) {
      navigate('/products');
      return;
    }
    document.title = 'Список заказов - Магазин обуви';
    fetchOrders();
  }, [hasAccess, navigate]);

  const handleConfirmDelete = async () => {
    if (!orderToDelete) return;
    const target = orderToDelete;
    setOrderToDelete(null);

    try {
      await axios.delete(`/api/orders/${target.order_number}`, {
        headers: token ? { token } : {},
      });
      fetchOrders();
      setModal({
        isOpen: true,
        type: 'info',
        title: 'Заказ удален',
        message: `Заказ №${target.order_number} успешно удален из базы данных.`,
      });
    } catch (err) {
      const axiosErr = err as AxiosError<{ detail?: string }>;
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Ошибка удаления заказа',
        message:
          axiosErr.response?.data?.detail ||
          'Не удалось удалить заказ. Повторите попытку позже.',
      });
    }
  };

  return (
    <div>
      <Header title="Список заказов" />

      <div className="orders-container">
        {isAdmin && (
          <div className="orders-toolbar">
            <button
              type="button"
              className="orders-add-btn"
              onClick={() => navigate('/orders/new')}
            >
              Добавить заказ
            </button>
          </div>
        )}

        {loading ? (
          <p className="orders-status-msg">Загрузка заказов...</p>
        ) : orders.length === 0 ? (
          <p className="orders-status-msg">Заказы не найдены.</p>
        ) : (
          orders.map((order) => (
            <div
              key={order.order_number}
              className={`order-card ${isAdmin ? 'clickable' : ''}`}
              onClick={() => {
                if (isAdmin) {
                  navigate(`/orders/${order.order_number}/edit`);
                }
              }}
            >
              <div className="order-info">
                <p className="order-title">
                  <strong>
                    Артикул заказа: {order.order_number}
                    {order.items_articles ? ` (товары: ${order.items_articles})` : ''}
                  </strong>
                </p>
                <p>Статус заказа: {order.status_name}</p>
                <p>Адрес пункта выдачи: {order.delivery_address}</p>
                <p>Дата заказа: {order.order_date}</p>
              </div>

              <div className="order-delivery">
                <p>Дата доставки</p>
                <p className="order-delivery-date">{order.delivery_date}</p>
                {isAdmin && (
                  <button
                    type="button"
                    className="order-delete-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      setOrderToDelete(order);
                    }}
                  >
                    Удалить
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      <MessageModal
        isOpen={Boolean(orderToDelete)}
        type="warning"
        title="Подтверждение удаления"
        message={`Вы действительно хотите удалить заказ №${orderToDelete?.order_number}? Данная операция необратима.`}
        confirmText="Удалить"
        cancelText="Отмена"
        onConfirm={handleConfirmDelete}
        onClose={() => setOrderToDelete(null)}
      />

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
