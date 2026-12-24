import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Login from '../pages/Login';
import Products from '../pages/Products';
import ProductForm from '../pages/ProductForm';
import OrderForm from '../pages/OrderForm';
import Orders from '../pages/Orders';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/products" element={<Products />} />
        <Route path="/products/new" element={<ProductForm />} />
        <Route path="/products/:id/edit" element={<ProductForm />} />
        <Route path="/orders" element={<Orders />} />
        <Route path="/orders/new" element={<OrderForm />} />
        <Route path="/orders/:orderNumber/edit" element={<OrderForm />} />
      </Routes>
    </BrowserRouter>
  );
}
