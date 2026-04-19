import api from './axios';

// ─── קריאות לBackend בנושא AI ────────────────────────────────────────────────

export const getRealtimeToken = async (
  voice: string,
  instructions: string,
): Promise<{ client_secret: { value: string; expires_at: number } }> => {
  const res = await api.post('/ai/realtime/session', { voice, instructions });
  return res.data;
};

// שולח אזורים חלשים → GPT-4o מחזיר תסריט חדש שמכוון אליהם
export const generateAdaptiveScenario = async (params: {
  originalScenarioName: string;
  weakAreas: string[];
  agentName: string;
}): Promise<{ scenarioContext: string; behaviorRules: string[]; difficulty: string }> => {
  const res = await api.post('/ai/adaptive-scenario', params);
  return res.data;
};
