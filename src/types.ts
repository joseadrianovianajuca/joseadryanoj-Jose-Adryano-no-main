export interface Product {
  id: string;
  name: string;
  price: number;
  cost: number;
  category: string;
  stock: number;
  barcode: string;
  imageUrl?: string;
  supplier?: string;
  internalCode?: string;
  ncm?: string;
  unit?: string;
  minStock?: number;
  location?: string;
  isPerishable?: boolean;
  expiryDate?: string;
  createdAt?: string;
}

export interface CartItem extends Product {
  quantity: number;
}

export interface Sale {
  id: string;
  date: string;
  items: CartItem[];
  total: number;
  paymentMethod: string;
}

export type UserRole = 'gerente' | 'vendedor';

export interface User {
  id: string;
  name: string;
  email: string;
  password?: string;
  role: UserRole;
  permissions?: string[];
}

export const MOCK_USERS: User[] = [
  { id: '1', name: 'Juca (Gerente)', email: 'gerente@ferragista.com', role: 'gerente', password: '123' },
  { id: '2', name: 'Marcos (Vendedor)', email: 'marcos@ferragista.com', role: 'vendedor', password: '123' },
];

export const MOCK_PRODUCTS: Product[] = [
  { id: 'img-1', name: 'MECANISMO COMPLETO UNIVERSAL ASTRA P/CXA ACOPL.ACION.DUPLO MBU2BR', price: 172.69, cost: 101.58, category: 'HIDRAULICA', stock: 3, barcode: '7891222386895', imageUrl: 'https://picsum.photos/seed/mecanismo/400/300', createdAt: '2026-03-01' },
  { id: 'img-2', name: 'RESISTENCIA CHUVEIRO GORDUCHA 3 TEMPERATURAS 5400W 220V PRATIMIX', price: 21.60, cost: 12.00, category: 'HIDRAULICA', stock: 2, barcode: '7898945481746', imageUrl: 'https://picsum.photos/seed/resistencia1/400/300', createdAt: '2026-03-05' },
  { id: 'img-3', name: 'RESISTENCIA CHUVEIRO LORENZETTI ADVANCED 4T 7500W 220V', price: 63.43, cost: 37.31, category: 'RESISTENCIA', stock: 1, barcode: '7896451837332', imageUrl: 'https://picsum.photos/seed/resistencia2/400/300', createdAt: '2026-03-10' },
  { id: 'img-4', name: 'RESISTENCIA CHUVEIRO PRATIK DUCHA 3 TEMPERATURAS 5400W 220V', price: 30.33, cost: 17.84, category: 'RESISTENCIA', stock: 3, barcode: '7896488663612', imageUrl: 'https://picsum.photos/seed/resistencia3/400/300', createdAt: '2026-03-12' },
  { id: '1', name: 'Furadeira de Impacto 500W', price: 159.90, cost: 95.00, category: 'FERRAMENTAS', stock: 15, barcode: '7890000000001', imageUrl: 'https://picsum.photos/seed/furadeira/400/300', createdAt: '2026-03-15' },
  { id: '2', name: 'Kit de Brocas Aço Rápido 10 Peças', price: 45.50, cost: 25.00, category: 'ACESSORIOS', stock: 30, barcode: '7890000000002', imageUrl: 'https://picsum.photos/seed/broca/400/300', createdAt: '2026-03-20' },
  { id: '3', name: 'Martelo Unha 25mm', price: 28.90, cost: 15.00, category: 'FERRAMENTAS', stock: 50, barcode: '7890000000003', imageUrl: 'https://picsum.photos/seed/martelo/400/300', createdAt: '2026-04-01' },
  { id: '4', name: 'Prego com Cabeça 18x27 (1kg)', price: 18.50, cost: 10.00, category: 'FERRAGENS', stock: 100, barcode: '7890000000004', imageUrl: 'https://picsum.photos/seed/prego/400/300', createdAt: '2026-04-05' },
  { id: '5', name: 'Tinta Acrílica Branca 18L', price: 289.90, cost: 180.00, category: 'PINTURA', stock: 20, barcode: '7890000000005', imageUrl: 'https://picsum.photos/seed/tinta/400/300', createdAt: '2026-04-10' },
  { id: '6', name: 'Pincel Trincha 2 polegadas', price: 8.50, cost: 4.50, category: 'PINTURA', stock: 80, barcode: '7890000000006', imageUrl: 'https://picsum.photos/seed/pincel/400/300', createdAt: '2026-04-15' },
];
