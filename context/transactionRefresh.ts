import { createContext, useContext } from 'react';

// Screens refresh their data after a transaction is created from any tab.
export const TransactionRefreshContext = createContext(0);
export const useTransactionRefresh = () => useContext(TransactionRefreshContext);
