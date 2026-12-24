export interface Order {
  order_number: number;
  order_date: string;
  delivery_date: string;
  dp_id: number;
  delivery_address: string;
  status_id: number;
  status_name: string;
  code?: number | null;
  items_articles?: string;
}

export interface OrderStatusItem {
  id: number;
  name: string;
}

export interface DeliveryPointItem {
  id: number;
  address: string;
}

export interface OrderDictionaries {
  statuses: OrderStatusItem[];
  delivery_points: DeliveryPointItem[];
}
