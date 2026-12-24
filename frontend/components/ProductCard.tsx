import { useState } from 'react';
import './ProductCard.css';
import placeholder from '../src/assets/picture.png';
import { ProductCardProps } from '../interfaces/ProductCardProps';

export default function ProductCard({
  product,
  isAdmin,
  onEdit,
  onDelete,
}: ProductCardProps) {
  const {
    category,
    name,
    description,
    producer,
    supplier,
    price,
    unit,
    amount,
    discount,
    image,
  } = product;

  const [imgStage, setImgStage] = useState<'primary' | 'pngFallback' | 'placeholder'>('primary');

  let src = placeholder;
  if (image && imgStage === 'primary') {
    src = `/api/images/${image}`;
  } else if (image && imgStage === 'pngFallback') {
    const baseName = image.replace(/\.[^/.]+$/, '');
    src = `/api/images/${baseName}.png`;
  }

  const handleImageError = () => {
    if (imgStage === 'primary' && image && !image.toLowerCase().endsWith('.png')) {
      setImgStage('pngFallback');
    } else {
      setImgStage('placeholder');
    }
  };

  const isOutOfStock = amount === 0;
  const hasDiscount = discount > 0;
  const hasHighDiscount = discount > 15;
  const finalPrice = Number((price * (1 - discount / 100)).toFixed(2));

  let cardModifierClass = '';
  if (isOutOfStock) {
    cardModifierClass = 'out-of-stock';
  } else if (hasHighDiscount) {
    cardModifierClass = 'high-discount';
  }

  return (
    <div
      className={`product-card ${cardModifierClass} ${isAdmin ? 'clickable' : ''}`}
      onClick={() => {
        if (isAdmin && onEdit) {
          onEdit(product);
        }
      }}
    >
      <div className="product-photo">
        <img
          src={src}
          alt={name}
          onError={handleImageError}
        />
      </div>

      <div className="product-info">
        <p className="product-title">
          <strong>{category} | {name}</strong>
        </p>
        <p>Описание товара: {description || '—'}</p>
        <p>Производитель: {producer}</p>
        <p>Поставщик: {supplier}</p>
        <p>
          Цена:{' '}
          {hasDiscount ? (
            <>
              <span className="old-price">{price}</span>{' '}
              <span className="final-price">{finalPrice}</span>
            </>
          ) : (
            <span>{price}</span>
          )}
        </p>
        <p>Единица измерения: {unit}</p>
        <p>Количество на складе: {amount}</p>
      </div>

      <div className="product-discount">
        <p>Действующая</p>
        <p>скидка</p>
        <p className="discount-value">{discount}%</p>
        {isAdmin && onDelete && (
          <button
            type="button"
            className="delete-btn"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(product);
            }}
          >
            Удалить
          </button>
        )}
      </div>
    </div>
  );
}
