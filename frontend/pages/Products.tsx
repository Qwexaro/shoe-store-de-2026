import { useEffect, useState, ChangeEvent } from 'react';
import axios from 'axios';
import ProductCard from '../components/ProductCard';
import { Product } from '../interfaces/Product';

type SortOption = 'name_asc' | 'name_desc' | 'price_asc' | 'price_desc';

export default function Products() {
  const [products, setProducts] = useState<Product[]>([]);
  const [sort, setSort] = useState<SortOption>('name_asc');

  const rawRole = localStorage.getItem('role');
  const role = rawRole ? rawRole.trim() : '';
  const hasAccess = role === '1' || role === '2';

  useEffect(() => {
    const [column, order] = sort.split('_');
    const token = localStorage.getItem('token');

    axios
      .get<Product[]>('/api/products/', {
        params: {
          column,
          order,
        },
        headers: token ? { token } : {},
      })
      .then((res) => setProducts(res.data))
      .catch((err) => console.error('Ошибка загрузки товаров:', err));
  }, [sort]);

  const handleSortChange = (e: ChangeEvent<HTMLSelectElement>) => {
    setSort(e.target.value as SortOption);
  };

  return (
    <div>
      <h1>Products</h1>

      {hasAccess && (
        <div style={{ marginBottom: '16px' }}>
          <label htmlFor="sort">Сортировка: </label>
          <select id="sort" value={sort} onChange={handleSortChange}>
            <option value="name_asc">От А до Я</option>
            <option value="name_desc">От Я до А</option>
            <option value="price_asc">От меньшей цены</option>
            <option value="price_desc">От большей цены</option>
          </select>
        </div>
      )}

      {products.map((p, index) => (
        <ProductCard key={`${p.name}-${index}`} product={p} />
      ))}
    </div>
  );
}
