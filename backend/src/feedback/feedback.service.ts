import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ConfigService } from '@nestjs/config';
import { Model, Types } from 'mongoose';
import OpenAI from 'openai';
import { Feedback, FeedbackDocument } from './schemas/feedback.schema';
import { SettingsService } from '../settings/settings.service';

interface GenerateFeedbackInput {
  sessionId: string;
  agentId: string;
  scenarioId: string;
  scenarioName: string;
  evaluationCriteria: Array<{ key: string; label: string; weight: number }>;
  transcript: Array<{ role: string; text: string; emotions?: Record<string, number> }>;
}

// ─── Default feedback prompt (used when settings.feedbackPromptTemplate is empty) ─
const DEFAULT_FEEDBACK_PROMPT = `אתה מנתח ביצועים של נציג שירות לקוחות בסימולציה.
תסריט: "{scenarioName}"

קריטריוני הערכה (השתמש במפתחות המדויקים בשדה key):
{criteriaList}

תמליל השיחה:
{transcript}

הנחיות:
• אל תנפח ציונים - נציג שהצליח חלקית מקבל ציון חלקי
• ציטוט ספציפי ממה שנאמר > הערה כללית
• weakAreas = מפתחות הקריטריונים החלשים ביותר (מהרשימה למעלה)`;

// ─── JSON Schema for Structured Output ────────────────────────────────────────
// OpenAI is forced to return exactly this structure - no parsing surprises.
const FEEDBACK_SCHEMA = {
  type: 'object',
  properties: {
    overallScore: {
      type: 'integer',
      description: 'ציון כולל 0-100. לא לנפח - נציג שהצליח חלקית מקבל ציון חלקי.',
      minimum: 0,
      maximum: 100,
    },
    criteriaScores: {
      type: 'array',
      description: 'ציון לכל קריטריון הערכה',
      items: {
        type: 'object',
        properties: {
          key: { type: 'string', description: 'מפתח הקריטריון כפי שנשלח' },
          label: { type: 'string', description: 'שם הקריטריון בעברית' },
          score: { type: 'integer', minimum: 0, maximum: 100 },
          comment: {
            type: 'string',
            description: 'הערה קצרה עם ציטוט ספציפי ממה שהנציג אמר',
          },
        },
        required: ['key', 'label', 'score', 'comment'],
        additionalProperties: false,
      },
    },
    strengths: {
      type: 'array',
      description: 'רשימת דברים שהנציג עשה טוב - ספציפיים עם ציטוטים',
      items: { type: 'string' },
      minItems: 1,
      maxItems: 4,
    },
    improvements: {
      type: 'array',
      description: 'רשימת דברים לשיפור - ספציפיים וברי-פעולה',
      items: { type: 'string' },
      minItems: 1,
      maxItems: 4,
    },
    summary: {
      type: 'string',
      description: 'פסקה אחת 2-3 משפטים - סיכום כולל כנה ומקצועי',
    },
    weakAreas: {
      type: 'array',
      description: 'מפתחות הקריטריונים שדורשים תרגול נוסף (מתוך evaluationCriteria)',
      items: { type: 'string' },
    },
  },
  required: ['overallScore', 'criteriaScores', 'strengths', 'improvements', 'summary', 'weakAreas'],
  additionalProperties: false,
} as const;

type FeedbackJson = {
  overallScore: number;
  criteriaScores: Array<{ key: string; label: string; score: number; comment: string }>;
  strengths: string[];
  improvements: string[];
  summary: string;
  weakAreas: string[];
};

@Injectable()
export class FeedbackService {
  private openai: OpenAI;

  constructor(
    @InjectModel(Feedback.name)
    private feedbackModel: Model<FeedbackDocument>,
    private config: ConfigService,
    private settings: SettingsService,
  ) {
    this.openai = new OpenAI({ apiKey: this.config.get('OPENAI_API_KEY') });
  }

  async generate(input: GenerateFeedbackInput): Promise<FeedbackDocument> {
    const [feedbackJson, s] = await Promise.all([
      this.callOpenAIForFeedback(input),
      this.settings.get(),
    ]);
    const passed = feedbackJson.overallScore >= s.passingScore;

    // upsert - אם כבר יש משוב לסשן הזה, נעדכן אותו
    const feedback = await this.feedbackModel.findOneAndUpdate(
      { sessionId: new Types.ObjectId(input.sessionId) },
      {
        $set: {
          agentId: new Types.ObjectId(input.agentId),
          scenarioId: new Types.ObjectId(input.scenarioId),
          overallScore: feedbackJson.overallScore,
          criteriaScores: feedbackJson.criteriaScores,
          strengths: feedbackJson.strengths,
          improvements: feedbackJson.improvements,
          summary: feedbackJson.summary,
          weakAreas: feedbackJson.weakAreas,
          passed,
          modelUsed: s.feedbackModel,
        },
      },
      { new: true, upsert: true },
    );

    return feedback;
  }

  async findBySession(sessionId: string): Promise<FeedbackDocument> {
    const feedback = await this.feedbackModel
      .findOne({ sessionId: new Types.ObjectId(sessionId) })
      .exec();
    if (!feedback) throw new NotFoundException(`Feedback for session ${sessionId} not found`);
    return feedback;
  }

  async findByAgent(agentId: string): Promise<FeedbackDocument[]> {
    return this.feedbackModel
      .find({ agentId: new Types.ObjectId(agentId) })
      .sort({ createdAt: -1 })
      .exec();
  }

  private buildFeedbackPrompt(input: GenerateFeedbackInput, template: string): string {
    const criteriaList = input.evaluationCriteria
      .map((c) => {
        const desc = (c as any).description ? ` — ${(c as any).description}` : '';
        return `- ${c.label}${desc} (מפתח: "${c.key}", משקל: ${c.weight})`;
      })
      .join('\n');

    const transcriptText = input.transcript
      .map((t) => {
        const emotionStr =
          t.emotions && Object.keys(t.emotions).length > 0
            ? ` [רגשות: ${Object.entries(t.emotions)
                .map(([k, v]) => `${k}=${(v * 100).toFixed(0)}%`)
                .join(', ')}]`
            : '';
        return `${t.role === 'agent' ? 'נציג' : 'לקוח'}: ${t.text}${emotionStr}`;
      })
      .join('\n');

    return template
      .replace('{scenarioName}', input.scenarioName)
      .replace('{criteriaList}', criteriaList)
      .replace('{transcript}', transcriptText);
  }

  private async callOpenAIForFeedback(input: GenerateFeedbackInput): Promise<FeedbackJson> {
    const s = await this.settings.get();
    const response = await this.openai.chat.completions.create({
      model: s.feedbackModel,
      messages: [{ role: 'user', content: this.buildFeedbackPrompt(input, s.feedbackPromptTemplate || DEFAULT_FEEDBACK_PROMPT) }],
      temperature: 0,
      response_format: {
        type: 'json_schema',
        json_schema: {
          name: 'agent_feedback',
          strict: true,
          schema: FEEDBACK_SCHEMA,
        },
      },
    });

    return JSON.parse(response.choices[0].message.content ?? '{}') as FeedbackJson;
  }
}
