import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axios, { AxiosError } from 'axios';
import Header from '../components/Header';
import MessageModal, { ModalType } from '../components/MessageModal';
import placeholder from '../src/assets/picture.png';
import { Product, ProductDictionaries } from '../interfaces/Product';
import './ProductForm.css';

export default function ProductForm() {
  const { id } = useParams<{ id: string }>();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();

  const role = localStorage.getItem('role');
  const token = localStorage.getItem('token');

  const [dictionaries, setDictionaries] = useState<ProductDictionaries>({
    categories: [],
    producers: [],
    suppliers: [],
    units: [],
  });

  const [name, setName] = useState<string>('');
  const [categoryId, setCategoryId] = useState<number>(0);
  const [description, setDescription] = useState<string>('');
  const [producerId, setProducerId] = useState<number>(0);
  const [supplierId, setSupplierId] = useState<number>(0);
  const [price, setPrice] = useState<string>('0');
  const [unitId, setUnitId] = useState<number>(0);
  const [amount, setAmount] = useState<string>('0');
  const [discount, setDiscount] = useState<string>('0');
  const [currentImage, setCurrentImage] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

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
      navigate('/products');
      return;
    }

    document.title = isEditMode
      ? 'Редактирование товара - Магазин обуви'
      : 'Добавление товара - Магазин обуви';

    const loadData = async () => {
      try {
        const dictRes = await axios.get<ProductDictionaries>('/api/products/dictionaries');
        setDictionaries(dictRes.data);

        if (!isEditMode) {
          if (dictRes.data.categories.length > 0) setCategoryId(dictRes.data.categories[0].id);
          if (dictRes.data.producers.length > 0) setProducerId(dictRes.data.producers[0].id);
          if (dictRes.data.suppliers.length > 0) setSupplierId(dictRes.data.suppliers[0].id);
          if (dictRes.data.units.length > 0) setUnitId(dictRes.data.units[0].id);
        } else if (id) {
          const prodRes = await axios.get<Product>(`/api/products/${id}`);
          const p = prodRes.data;
          setName(p.name);
          setCategoryId(p.category_id);
          setDescription(p.description || '');
          setProducerId(p.producer_id);
          setSupplierId(p.supplier_id);
          setPrice(String(p.price));
          setUnitId(p.unit_id);
          setAmount(String(p.amount));
          setDiscount(String(p.discount));
          setCurrentImage(p.image);
        }
      } catch {
        setModal({
          isOpen: true,
          type: 'error',
          title: 'Ошибка загрузки данных',
          message:
            'Не удалось загрузить данные товара или справочники. Вернитесь к списку и повторите попытку.',
        });
      }
    };

    loadData();
  }, [id, isEditMode, navigate, role]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setSelectedFile(file);
    if (file) {
      setPreviewUrl(URL.createObjectURL(file));
    } else {
      setPreviewUrl(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const parsedPrice = Number(price);
    const parsedAmount = Number(amount);
    const parsedDiscount = Number(discount);

    if (!name.trim()) {
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Ошибка валидации',
        message: 'Поле «Наименование товара» обязательно для заполнения.',
      });
      return;
    }

    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Некорректная цена',
        message:
          'Цена товара не может быть отрицательной. Укажите число больше или равное 0 (допускаются сотые части).',
      });
      return;
    }

    if (!Number.isInteger(parsedAmount) || parsedAmount < 0) {
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Некорректное количество',
        message: 'Количество на складе должно быть целым неотрицательным числом (0 или больше).',
      });
      return;
    }

    if (!Number.isInteger(parsedDiscount) || parsedDiscount < 0 || parsedDiscount > 100) {
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Некорректная скидка',
        message: 'Действующая скидка должна быть целым числом от 0 до 100%.',
      });
      return;
    }

    const formData = new FormData();
    formData.append('name', name.trim());
    formData.append('category_id', String(categoryId));
    formData.append('description', description.trim());
    formData.append('producer_id', String(producerId));
    formData.append('supplier_id', String(supplierId));
    formData.append('price', String(parsedPrice));
    formData.append('unit_id', String(unitId));
    formData.append('amount', String(parsedAmount));
    formData.append('discount', String(parsedDiscount));

    if (selectedFile) {
      formData.append('image', selectedFile);
    }

    try {
      const headers = token ? { token } : {};
      if (isEditMode && id) {
        await axios.put(`/api/products/${id}`, formData, { headers });
      } else {
        await axios.post('/api/products/', formData, { headers });
      }
      navigate('/products');
    } catch (err) {
      const axiosErr = err as AxiosError<{ detail?: string }>;
      setModal({
        isOpen: true,
        type: 'error',
        title: 'Ошибка сохранения',
        message:
          axiosErr.response?.data?.detail ||
          'Не удалось сохранить товар. Проверьте корректность заполненных полей.',
      });
    }
  };

  const displayImage =
    previewUrl || (currentImage ? `/api/images/${currentImage}` : placeholder);
  return (
    <div>
      <Header title={isEditMode ? 'Редактирование товара' : 'Добавление товара'} />

      <div className="form-page-container">
        <div className="form-top-bar">
          <button
            type="button"
            className="form-btn secondary"
            onClick={() => navigate('/products')}
          >
            Назад к списку товаров
          </button>
        </div>

        <form className="product-form-card form-grid" onSubmit={handleSubmit}>
          {isEditMode && (
            <div className="form-row">
              <label>ID товара (только чтение)</label>
              <input type="text" value={id} disabled />
            </div>
          )}

          <div className="form-row">
            <label>Фото товара (макс. размер при сохранении 300x200 px)</label>
            <div className="form-photo-preview">
              <div className="form-photo-box">
                <img
                  src={displayImage}
                  alt="Предпросмотр"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = placeholder;
                  }}
                />
              </div>
              <input type="file" accept="image/png, image/jpeg" onChange={handleFileChange} />
            </div>
          </div>

          <div className="form-row">
            <label htmlFor="prod-name">Наименование товара *</label>
            <input
              id="prod-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="form-row">
            <label htmlFor="prod-cat">Категория товара *</label>
            <select
              id="prod-cat"
              value={categoryId}
              onChange={(e) => setCategoryId(Number(e.target.value))}
            >
              {dictionaries.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-row">
            <label htmlFor="prod-desc">Описание товара</label>
            <textarea
              id="prod-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="form-row">
            <label htmlFor="prod-prod">Производитель *</label>
            <select
              id="prod-prod"
              value={producerId}
              onChange={(e) => setProducerId(Number(e.target.value))}
            >
              {dictionaries.producers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-row">
            <label htmlFor="prod-sup">Поставщик *</label>
            <select
              id="prod-sup"
              value={supplierId}
              onChange={(e) => setSupplierId(Number(e.target.value))}
            >
              {dictionaries.suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-row">
            <label htmlFor="prod-price">Цена (руб.) *</label>
            <input
              id="prod-price"
              type="number"
              step="0.01"
              min="0"
              required
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </div>

          <div className="form-row">
            <label htmlFor="prod-unit">Единица измерения *</label>
            <select
              id="prod-unit"
              value={unitId}
              onChange={(e) => setUnitId(Number(e.target.value))}
            >
              {dictionaries.units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-row">
            <label htmlFor="prod-amount">Количество на складе *</label>
            <input
              id="prod-amount"
              type="number"
              step="1"
              min="0"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>

          <div className="form-row">
            <label htmlFor="prod-discount">Действующая скидка (%)</label>
            <input
              id="prod-discount"
              type="number"
              step="1"
              min="0"
              max="100"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
            />
          </div>

          <div className="form-actions">
            <button type="submit" className="form-btn primary">
              {isEditMode ? 'Сохранить изменения' : 'Добавить товар'}
            </button>
            <button
              type="button"
              className="form-btn secondary"
              onClick={() => navigate('/products')}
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
