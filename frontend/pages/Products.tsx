import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios, { AxiosError } from 'axios';
import Header from '../components/Header';
import ProductCard from '../components/ProductCard';
import MessageModal, { ModalType } from '../components/MessageModal';
import { Product } from '../interfaces/Product';
import './Products.css';

type AmountSort = 'default' | 'amount_asc' | 'amount_desc';

export default function Products() {
  const [products, setProducts] = useState<Product[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedSupplier, setSelectedSupplier] = useState<string>('ALL');
  const [sortOrder, setSortOrder] = useState<AmountSort>('default');
  const [loading, setLoading] = useState<boolean>(true);

  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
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
  const hasFilterAccess = role === '1' || role === '2';

  const fetchProducts = () => {
    setLoading(true);
    axios
      .get<Product[]>('/api/products/')
      .then((res) => setProducts(res.data))
      .catch((err) => console.error('Ошибка загрузки товаров:', err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    document.title = 'Список товаров - Магазин обуви';
    fetchProducts();
  }, []);

  const suppliers = useMemo(() => {
    const unique = Array.from(new Set(products.map((p) => p.supplier)));
    return unique.sort((a, b) => a.localeCompare(b));
  }, [products]);

  const displayedProducts = useMemo(() => {
    if (!hasFilterAccess) {
      return products;
    }

    const query = searchQuery.trim().toLowerCase();

    const filtered = products.filter((item) => {
      const matchesSupplier =
        selectedSupplier === 'ALL' || item.supplier === selectedSupplier;

      if (!matchesSupplier) return false;
      if (!query) return true;

      const searchableText = [
        item.name,
        item.category,
        item.description || '',
        item.producer,
        item.supplier,
        item.unit,
      ]
        .join(' ')
        .toLowerCase();

      return searchableText.includes(query);
    });

    if (sortOrder === 'amount_asc') {
      return [...filtered].sort((a, b) => a.amount - b.amount);
    }
    if (sortOrder === 'amount_desc') {
      return [...filtered].sort((a, b) => b.amount - a.amount);
    }

    return filtered;
  }, [products, hasFilterAccess, searchQuery, selectedSupplier, sortOrder]);

  const handleConfirmDelete = async () => {
    if (!productToDelete) return;
    const target = productToDelete;
    setProductToDelete(null);

    try {
      await axios.delete(`/api/products/${target.id}`, {
        headers: token ? { token } : {},
      });
      fetchProducts();
      setModal({
        isOpen: true,
        type: 'info',
        title: 'Удаление выполнено',
        message: `Товар «${target.name}» успешно удален из базы данных.`,
      });
    } catch (err) {
      const axiosErr = err as AxiosError<{ detail?: string }>;
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Ошибка удаления товара',
        message:
          axiosErr.response?.data?.detail ||
          'Не удалось удалить товар. Проверьте, не используется ли он в заказах.',
      });
    }
  };

  return (
    <div>
      <Header title="Список товаров" />

      <div className="products-container">
        {hasFilterAccess && (
          <div className="products-toolbar">
            <input
              type="text"
              className="products-search"
              placeholder="Поиск по названию, описанию, категории..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />

            <select
              className="products-select"
              value={selectedSupplier}
              onChange={(e) => setSelectedSupplier(e.target.value)}
            >
              <option value="ALL">Все поставщики</option>
              {suppliers.map((sup) => (
                <option key={sup} value={sup}>
                  {sup}
                </option>
              ))}
            </select>

            <select
              className="products-select"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as AmountSort)}
            >
              <option value="default">Сортировка по остатку: по умолчанию</option>
              <option value="amount_asc">Количество на складе: по возрастанию</option>
              <option value="amount_desc">Количество на складе: по убыванию</option>
            </select>

            {isAdmin && (
              <button
                type="button"
                className="products-add-btn"
                onClick={() => navigate('/products/new')}
              >
                Добавить товар
              </button>
            )}
          </div>
        )}

        {loading ? (
          <p className="products-status-msg">Загрузка товаров...</p>
        ) : displayedProducts.length === 0 ? (
          <p className="products-status-msg">Товары по заданным параметрам не найдены.</p>
        ) : (
          displayedProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              isAdmin={isAdmin}
              onEdit={(p) => navigate(`/products/${p.id}/edit`)}
              onDelete={(p) => setProductToDelete(p)}
            />
          ))
        )}
      </div>

      <MessageModal
        isOpen={Boolean(productToDelete)}
        type="warning"
        title="Подтверждение удаления"
        message={`Вы действительно хотите удалить товар «${productToDelete?.name}»? Данная операция необратима.`}
        confirmText="Удалить"
        cancelText="Отмена"
        onConfirm={handleConfirmDelete}
        onClose={() => setProductToDelete(null)}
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