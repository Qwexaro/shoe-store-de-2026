export interface Product {
  id: number;
  article?: string;
  image: string | null;
  name: string;
  category_id: number;
  category: string;
  description: string | null;
  producer_id: number;
  producer: string;
  supplier_id: number;
  supplier: string;
  price: number;
  unit_id: number;
  unit: string;
  amount: number;
  discount: number;
}

export interface DictionaryItem {
  id: number;
  name: string;
}

export interface ProductDictionaries {
  categories: DictionaryItem[];
  producers: DictionaryItem[];
  suppliers: DictionaryItem[];
  units: DictionaryItem[];
}