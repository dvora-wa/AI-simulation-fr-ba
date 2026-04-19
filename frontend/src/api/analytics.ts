import api from './axios';

export const getOverview = async () => {
  const res = await api.get('/analytics/overview');
  return res.data;
};

export const getAgentStats = async (agentId: string) => {
  const res = await api.get(`/analytics/agent/${agentId}`);
  return res.data;
};

export const getClassStats = async (classId: string) => {
  const res = await api.get(`/analytics/class/${classId}`);
  return res.data;
};
