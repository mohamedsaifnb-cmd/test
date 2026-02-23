import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, ReactNode } from 'react';
import { DataStore, Client, InventoryItem, Purchase, Invoice } from './storage';

interface DataContextValue {
  clients: Client[];
  inventory: InventoryItem[];
  purchases: Purchase[];
  invoices: Invoice[];
  isLoading: boolean;
  refreshAll: () => Promise<void>;
  refreshClients: () => Promise<void>;
  refreshInventory: () => Promise<void>;
  refreshPurchases: () => Promise<void>;
  refreshInvoices: () => Promise<void>;
}

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [clients, setClients] = useState<Client[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const refreshClients = useCallback(async () => {
    const data = await DataStore.getClients();
    setClients(data);
  }, []);

  const refreshInventory = useCallback(async () => {
    const data = await DataStore.getInventory();
    setInventory(data);
  }, []);

  const refreshPurchases = useCallback(async () => {
    const data = await DataStore.getPurchases();
    setPurchases(data);
  }, []);

  const refreshInvoices = useCallback(async () => {
    const data = await DataStore.getInvoices();
    setInvoices(data);
  }, []);

  const refreshAll = useCallback(async () => {
    setIsLoading(true);
    await Promise.all([refreshClients(), refreshInventory(), refreshPurchases(), refreshInvoices()]);
    setIsLoading(false);
  }, [refreshClients, refreshInventory, refreshPurchases, refreshInvoices]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const value = useMemo(() => ({
    clients,
    inventory,
    purchases,
    invoices,
    isLoading,
    refreshAll,
    refreshClients,
    refreshInventory,
    refreshPurchases,
    refreshInvoices,
  }), [clients, inventory, purchases, invoices, isLoading, refreshAll, refreshClients, refreshInventory, refreshPurchases, refreshInvoices]);

  return (
    <DataContext.Provider value={value}>
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error('useData must be used within DataProvider');
  }
  return context;
}
