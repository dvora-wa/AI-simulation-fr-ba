import api from './axios';

export interface AppSettings {
  realtimeModel: string;
  feedbackModel: string;
  adaptiveScenarioModel: string;
  passingScore: number;
  vadThreshold: number;
  silenceDurationMs: number;
  feedbackPromptTemplate: string;
}

export const getSettings = (): Promise<AppSettings> =>
  api.get('/settings').then(r => r.data);

export const updateSettings = (updates: Partial<AppSettings>): Promise<AppSettings> =>
  api.patch('/settings', updates).then(r => r.data);
