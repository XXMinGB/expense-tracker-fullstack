import axios from 'axios';
import { useAuthStore } from '../stores/auth';

const api = axios.create({
  baseURL: '/api',
});

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      useAuthStore.getState().logout();
    }
    return Promise.reject(error);
  }
);

export default api;

// Auth API
export const authApi = {
  register: (data: { email: string; password: string; name?: string }) =>
    api.post('/auth/register', data),
  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data),
  me: () => api.get('/auth/me'),
};

// Transactions API
export const transactionsApi = {
  list: (params?: { category?: string; page?: number; month?: string }) =>
    api.get('/transactions', { params }),
  create: (data: {
    type: 'INCOME' | 'EXPENSE';
    amount: number;
    categoryId: string;
    date: string;
    note?: string;
  }) => api.post('/transactions', data),
  update: (id: string, data: {
    type: 'INCOME' | 'EXPENSE';
    amount: number;
    categoryId: string;
    date: string;
    note?: string;
  }) => api.put(`/transactions/${id}`, data),
  delete: (id: string) => api.delete(`/transactions/${id}`),
  export: (params?: { month?: string; year?: number }) =>
    api.get('/transactions/export', { params, responseType: 'blob' }),
};

// Categories API
export const categoriesApi = {
  list: () => api.get('/categories'),
};

// Statistics API
export const statisticsApi = {
  summary: (params?: { month?: string; year?: number }) =>
    api.get('/statistics/summary', { params }),
  monthly: (year?: number) =>
    api.get('/statistics/monthly', { params: { year } }),
  category: (params?: { type?: string; month?: string }) =>
    api.get('/statistics/category', { params }),
};
