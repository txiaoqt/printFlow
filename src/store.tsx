import React, { createContext, useContext, useState, useEffect } from 'react';
import { Order, User, OrderStatus, PaymentStatus, UserType, SubmissionType, PaperSize, ColorMode, PrintSide, Orientation, FinishingOption } from './types';
import { generateRef } from './utils';

interface AppContextType {
  user: User | null;
  setUser: (user: User | null) => void;
  orders: Order[];
  addOrder: (order: Omit<Order, 'id' | 'referenceNumber' | 'queueNumber' | 'submittedAt'>) => Order;
  updateOrder: (id: string, updates: Partial<Order>) => void;
  deleteOrder: (id: string) => void;
  isAdmin: boolean;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const MOCK_USER: User = {
  id: 'u1',
  name: 'John Doe',
  email: 'john@example.com',
  contact: '09123456789',
  role: 'customer',
};

const MOCK_ADMIN: User = {
  id: 'a1',
  name: 'Admin Staff',
  email: 'admin@printflow.com',
  contact: '09998887776',
  role: 'admin',
};

const INITIAL_ORDERS: Order[] = [
  {
    id: 'o1',
    referenceNumber: 'PF-ABC1234',
    queueNumber: 1,
    customerName: 'John Doe',
    customerEmail: 'john@example.com',
    customerContact: '09123456789',
    userType: UserType.REGISTERED,
    submissionType: SubmissionType.FILE,
    fileName: 'thesis_final_v2.pdf',
    pageCount: 45,
    settings: {
      paperSize: PaperSize.A4,
      colorMode: ColorMode.BW,
      printSide: PrintSide.DOUBLE,
      copies: 1,
      pageRange: 'All',
      orientation: Orientation.PORTRAIT,
      pagesPerSheet: 1,
      finishing: FinishingOption.BIND,
      notes: 'Please bind with clear plastic cover.',
    },
    estimatedTotal: 125.00,
    paymentMethod: 'GCash',
    paymentStatus: PaymentStatus.PAID,
    orderStatus: OrderStatus.PRINTING,
    submittedAt: new Date(Date.now() - 3600000).toISOString(),
  },
  {
    id: 'o2',
    referenceNumber: 'PF-XYZ5678',
    queueNumber: 2,
    customerName: 'Guest User',
    customerContact: '09876543210',
    userType: UserType.GUEST,
    submissionType: SubmissionType.IMAGE,
    fileName: 'id_photo.jpg',
    pageCount: 1,
    settings: {
      paperSize: PaperSize.LETTER,
      colorMode: ColorMode.COLORED,
      printSide: PrintSide.SINGLE,
      copies: 4,
      pageRange: 'All',
      orientation: Orientation.PORTRAIT,
      pagesPerSheet: 1,
      finishing: FinishingOption.NONE,
      notes: '',
    },
    estimatedTotal: 40.00,
    paymentMethod: 'Cash',
    paymentStatus: PaymentStatus.UNPAID,
    orderStatus: OrderStatus.SUBMITTED,
    submittedAt: new Date(Date.now() - 1800000).toISOString(),
  }
];

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [orders, setOrders] = useState<Order[]>(INITIAL_ORDERS);

  const addOrder = (orderData: Omit<Order, 'id' | 'referenceNumber' | 'queueNumber' | 'submittedAt'>) => {
    const newOrder: Order = {
      ...orderData,
      id: Math.random().toString(36).substring(2, 9),
      referenceNumber: generateRef(),
      queueNumber: orders.length + 1,
      submittedAt: new Date().toISOString(),
    };
    setOrders(prev => [newOrder, ...prev]);
    return newOrder;
  };

  const updateOrder = (id: string, updates: Partial<Order>) => {
    setOrders(prev => prev.map(o => o.id === id ? { ...o, ...updates } : o));
  };

  const deleteOrder = (id: string) => {
    setOrders(prev => prev.filter(o => o.id !== id));
  };

  const isAdmin = user?.role === 'admin';

  return (
    <AppContext.Provider value={{ user, setUser, orders, addOrder, updateOrder, deleteOrder, isAdmin }}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within AppProvider');
  return context;
};
