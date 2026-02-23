import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';

export interface Client {
  id: string;
  name: string;
  email: string;
  phone: string;
  company: string;
  notes: string;
  createdAt: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  description: string;
  price: number;
  quantity: number;
  category: string;
  sku: string;
  createdAt: string;
}

export interface PurchaseLineItem {
  itemId: string;
  name: string;
  quantity: number;
  price: number;
}

export interface Purchase {
  id: string;
  clientId: string;
  clientName: string;
  items: PurchaseLineItem[];
  total: number;
  date: string;
  status: 'completed' | 'pending' | 'refunded';
  createdAt: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  clientId: string;
  clientName: string;
  items: PurchaseLineItem[];
  subtotal: number;
  tax: number;
  total: number;
  status: 'paid' | 'pending' | 'overdue';
  dueDate: string;
  createdAt: string;
}

const KEYS = {
  clients: 'biz_clients',
  inventory: 'biz_inventory',
  purchases: 'biz_purchases',
  invoices: 'biz_invoices',
};

async function getAll<T>(key: string): Promise<T[]> {
  const raw = await AsyncStorage.getItem(key);
  return raw ? JSON.parse(raw) : [];
}

async function saveAll<T>(key: string, data: T[]): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(data));
}

export const DataStore = {
  getClients: () => getAll<Client>(KEYS.clients),
  getClient: async (id: string) => {
    const all = await getAll<Client>(KEYS.clients);
    return all.find(c => c.id === id);
  },
  saveClient: async (client: Omit<Client, 'id' | 'createdAt'>) => {
    const all = await getAll<Client>(KEYS.clients);
    const newClient: Client = {
      ...client,
      id: Crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    };
    all.unshift(newClient);
    await saveAll(KEYS.clients, all);
    return newClient;
  },
  updateClient: async (id: string, updates: Partial<Client>) => {
    const all = await getAll<Client>(KEYS.clients);
    const idx = all.findIndex(c => c.id === id);
    if (idx !== -1) {
      all[idx] = { ...all[idx], ...updates };
      await saveAll(KEYS.clients, all);
      return all[idx];
    }
    return null;
  },
  deleteClient: async (id: string) => {
    const all = await getAll<Client>(KEYS.clients);
    await saveAll(KEYS.clients, all.filter(c => c.id !== id));
  },

  getInventory: () => getAll<InventoryItem>(KEYS.inventory),
  getInventoryItem: async (id: string) => {
    const all = await getAll<InventoryItem>(KEYS.inventory);
    return all.find(i => i.id === id);
  },
  saveInventoryItem: async (item: Omit<InventoryItem, 'id' | 'createdAt'>) => {
    const all = await getAll<InventoryItem>(KEYS.inventory);
    const newItem: InventoryItem = {
      ...item,
      id: Crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    };
    all.unshift(newItem);
    await saveAll(KEYS.inventory, all);
    return newItem;
  },
  updateInventoryItem: async (id: string, updates: Partial<InventoryItem>) => {
    const all = await getAll<InventoryItem>(KEYS.inventory);
    const idx = all.findIndex(i => i.id === id);
    if (idx !== -1) {
      all[idx] = { ...all[idx], ...updates };
      await saveAll(KEYS.inventory, all);
      return all[idx];
    }
    return null;
  },
  deleteInventoryItem: async (id: string) => {
    const all = await getAll<InventoryItem>(KEYS.inventory);
    await saveAll(KEYS.inventory, all.filter(i => i.id !== id));
  },

  getPurchases: () => getAll<Purchase>(KEYS.purchases),
  getPurchasesByClient: async (clientId: string) => {
    const all = await getAll<Purchase>(KEYS.purchases);
    return all.filter(p => p.clientId === clientId);
  },
  savePurchase: async (purchase: Omit<Purchase, 'id' | 'createdAt'>) => {
    const all = await getAll<Purchase>(KEYS.purchases);
    const newPurchase: Purchase = {
      ...purchase,
      id: Crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    };
    all.unshift(newPurchase);
    await saveAll(KEYS.purchases, all);
    return newPurchase;
  },
  deletePurchase: async (id: string) => {
    const all = await getAll<Purchase>(KEYS.purchases);
    await saveAll(KEYS.purchases, all.filter(p => p.id !== id));
  },

  getInvoices: () => getAll<Invoice>(KEYS.invoices),
  getInvoicesByClient: async (clientId: string) => {
    const all = await getAll<Invoice>(KEYS.invoices);
    return all.filter(i => i.clientId === clientId);
  },
  saveInvoice: async (invoice: Omit<Invoice, 'id' | 'createdAt' | 'invoiceNumber'>) => {
    const all = await getAll<Invoice>(KEYS.invoices);
    const num = (all.length + 1).toString().padStart(4, '0');
    const newInvoice: Invoice = {
      ...invoice,
      id: Crypto.randomUUID(),
      invoiceNumber: `INV-${num}`,
      createdAt: new Date().toISOString(),
    };
    all.unshift(newInvoice);
    await saveAll(KEYS.invoices, all);
    return newInvoice;
  },
  updateInvoice: async (id: string, updates: Partial<Invoice>) => {
    const all = await getAll<Invoice>(KEYS.invoices);
    const idx = all.findIndex(i => i.id === id);
    if (idx !== -1) {
      all[idx] = { ...all[idx], ...updates };
      await saveAll(KEYS.invoices, all);
      return all[idx];
    }
    return null;
  },
  deleteInvoice: async (id: string) => {
    const all = await getAll<Invoice>(KEYS.invoices);
    await saveAll(KEYS.invoices, all.filter(i => i.id !== id));
  },
};
