import api from './axios';
import type { Feedback, TranscriptEntry, EvaluationCriterion } from '../types';

// ─── קריאות לBackend בנושא פידבק ─────────────────────────────────────────────

// צור פידבק אחרי סיום שיחה
// שולחים: sessionId + transcript מלא + קריטריוני הערכה
// מקבלים: ציון + הערות + חוזקות + נקודות לשיפור
export const generateFeedback = async (params: {
  sessionId: string;
  agentId: string;
  scenarioId: string;
  scenarioName: string;
  evaluationCriteria: EvaluationCriterion[];
  transcript: TranscriptEntry[];
}): Promise<Feedback> => {
  const res = await api.post('/feedback/generate', {
    ...params,
    // strip _id that MongoDB adds to embedded objects — backend DTO doesn't allow extra fields
    evaluationCriteria: params.evaluationCriteria.map(({ key, label, weight }) => ({ key, label, weight })),
  });
  return res.data;
};

// קבל פידבק של שיחה ספציפית
export const getFeedbackBySession = async (sessionId: string): Promise<Feedback> => {
  const res = await api.get(`/feedback/session/${sessionId}`);
  return res.data;
};

// קבל את כל הפידבקים של נציג
export const getFeedbackByAgent = async (agentId: string): Promise<Feedback[]> => {
  const res = await api.get(`/feedback/agent/${agentId}`);
  return res.data;
};
