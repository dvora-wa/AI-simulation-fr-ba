// ─── Types מבוססים על ה-schemas של הBackend ───────────────────────────────

// משתמש — נציג או מנהל
export interface User {
  _id: string;
  name: string;
  email: string;
  role: 'agent' | 'manager';
  classId?: string;
}

// הגדרת קול ל-OpenAI Realtime
export interface VoiceConfig {
  voice: 'alloy' | 'echo' | 'shimmer' | 'ash' | 'coral' | 'sage' | 'verse' | 'ballad';
  toneInstructions: string;
  temperature: number;
}

// קריטריון הערכה — לדוגמה "אמפתיה" עם משקל 2
export interface EvaluationCriterion {
  key: string;   // "empathy"
  label: string; // "אמפתיה"
  weight: number;
}

// נתוני לקוח שמוזרקים לפרומפט
export interface CustomerData {
  customerName: string;
  idNumber: string;
  policyNumber: string;
  address?: string;
  phone?: string;
  extraFields?: Record<string, string>;
}

// תסריט — הדבר שמנהל יוצר, נציג מתאמן עליו
export interface Scenario {
  _id: string;
  name: string;
  description: string;
  category: string;
  difficulty: 'easy' | 'medium' | 'hard';
  systemPrompt: string;
  scenarioContext: string;
  behaviorRules: string[];
  knowledgeBase?: string;
  customerData: CustomerData;
  evaluationCriteria: EvaluationCriterion[];
  voiceConfig: VoiceConfig;
  isActive: boolean;
  version: number;
  tags: string[];
  createdAt: string;
}

// שורה בתמלול — מה נאמר ומי אמר
export interface TranscriptEntry {
  role: 'agent' | 'customer';
  text: string;
  emotions?: Record<string, number>;
}

// סשן — שיחת אימון אחת
export interface Session {
  _id: string;
  agentId: string;
  scenarioId: string;
  status: 'active' | 'completed' | 'abandoned';
  transcript: TranscriptEntry[];
  recordingUrl?: string;
  startedAt: string;
  completedAt?: string;
}

// פידבק — הניתוח שמגיע אחרי השיחה
export interface FeedbackScore {
  key: string;
  label: string;
  score: number;
  comment: string;
}

export interface Feedback {
  _id: string;
  sessionId: string;
  agentId: string;
  scenarioId: string;
  scenarioName: string;
  overallScore: number;
  criteriaScores: FeedbackScore[];
  strengths: string[];
  improvements: string[];
  summary: string;
  weakAreas: string[];
  passed: boolean;
  createdAt: string;
}
