import api from './axios';
import type { User } from '../types';

// ─── שליפת רשימת נציגים מהשרת ────────────────────────────────────────────────
// מחזיר את כל המשתמשים עם role=agent
export const getAgents = async (): Promise<User[]> => {
  const res = await api.get('/users', { params: { role: 'agent' } });
  return res.data;
};
