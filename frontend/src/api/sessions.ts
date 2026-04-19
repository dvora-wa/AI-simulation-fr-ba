import api from './axios';
import type { Session, TranscriptEntry } from '../types';

// ─── קריאות לBackend בנושא סשנים ─────────────────────────────────────────────

// פתח סשן חדש בתחילת כל שיחה
export const createSession = async (agentId: string, scenarioId: string): Promise<Session> => {
  const res = await api.post('/sessions', { agentId, scenarioId });
  return res.data;
};

// קבל סשן לפי ID (כולל transcript מלא)
export const getSession = async (id: string): Promise<Session> => {
  const res = await api.get(`/sessions/${id}`);
  return res.data;
};

// קבל את כל הסשנים של נציג מסוים
export const getSessionsByAgent = async (agentId: string): Promise<Session[]> => {
  const res = await api.get(`/sessions/agent/${agentId}`);
  return res.data;
};

// הוסף שורה לתמלול — נציג אמר X, לקוח אמר Y
// נקרא בזמן אמת בזמן השיחה
export const addTranscriptEntry = async (
  sessionId: string,
  entry: TranscriptEntry,
): Promise<void> => {
  await api.patch(`/sessions/${sessionId}/transcript`, entry);
};

// סיים סשן — נקרא כשהנציג לוחץ "סיום שיחה"
export const completeSession = async (
  sessionId: string,
  recordingUrl?: string,
): Promise<Session> => {
  const res = await api.patch(`/sessions/${sessionId}/complete`, { recordingUrl });
  return res.data;
};

// נטוש סשן — נציג יצא באמצע
export const abandonSession = async (sessionId: string): Promise<void> => {
  await api.patch(`/sessions/${sessionId}/abandon`);
};
