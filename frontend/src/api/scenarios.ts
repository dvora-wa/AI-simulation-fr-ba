import api from './axios';
import type { Scenario } from '../types';

export const createScenario = async (data: Partial<Scenario>): Promise<Scenario> => {
  const res = await api.post('/scenarios', data);
  return res.data;
};

export const updateScenario = async (id: string, data: Partial<Scenario>): Promise<Scenario> => {
  const res = await api.put(`/scenarios/${id}`, data);
  return res.data;
};

export const deleteScenario = async (id: string): Promise<void> => {
  await api.delete(`/scenarios/${id}`);
};

// ─── קריאות לBackend בנושא תסריטים ──────────────────────────────────────────

// קבל את כל התסריטים הפעילים
export const getScenarios = async (): Promise<Scenario[]> => {
  const res = await api.get('/scenarios', { params: { isActive: true } });
  return res.data;
};

// קבל תסריט אחד לפי ID
export const getScenario = async (id: string): Promise<Scenario> => {
  const res = await api.get(`/scenarios/${id}`);
  return res.data;
};

// קבל את הפרומפט המלא של תסריט — מוכן לשליחה ל-OpenAI
// זה מה שנשלח לBackend כדי לפתוח שיחה
export const getScenarioPrompt = async (id: string): Promise<{ prompt: string }> => {
  const res = await api.get(`/scenarios/${id}/prompt`);
  return res.data;
};
