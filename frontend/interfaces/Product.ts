export interface Product {
  category: string;
  name: string;
  description: string | null;
  producer: string;
  supplier: string;
  price: number;
  unit: string;
  amount: number;
  discount: number;
  image?: string | null;
}