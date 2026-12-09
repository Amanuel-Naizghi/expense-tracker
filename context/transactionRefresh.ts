import { createContext, useContext } from 'react';

type TransactionRefresh = { revision: number; notifyChange: () => void };

// This is a change signal, not a second copy of the transaction data.
export const TransactionRefreshContext = createContext<TransactionRefresh | null>(null);

export function useTransactionRefresh() {
  const context = useContext(TransactionRefreshContext);
  if (!context) throw new Error('useTransactionRefresh must be used within TransactionRefreshContext.Provider');
  return context;
}
