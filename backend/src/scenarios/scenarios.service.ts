import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Scenario, ScenarioDocument } from './schemas/scenario.schema';
import { CreateScenarioDto } from './dto/create-scenario.dto';
import { UpdateScenarioDto } from './dto/update-scenario.dto';

@Injectable()
export class ScenariosService {
  constructor(
    @InjectModel(Scenario.name)
    private scenarioModel: Model<ScenarioDocument>,
  ) {}

  async create(dto: CreateScenarioDto, createdBy: string): Promise<ScenarioDocument> {
    const scenario = new this.scenarioModel({
      ...dto,
      createdBy,
      version: 1,
    });
    return scenario.save();
  }

  async findAll(filters?: {
    category?: string;
    difficulty?: string;
    isActive?: boolean;
    tags?: string[];
  }): Promise<ScenarioDocument[]> {
    const query: Record<string, unknown> = {};
    if (filters?.category) query.category = filters.category;
    if (filters?.difficulty) query.difficulty = filters.difficulty;
    if (filters?.isActive !== undefined) query.isActive = filters.isActive;
    if (filters?.tags?.length) query.tags = { $in: filters.tags };
    return this.scenarioModel.find(query).sort({ createdAt: -1 }).exec();
  }

  async findOne(id: string): Promise<ScenarioDocument> {
    const scenario = await this.scenarioModel.findById(id).exec();
    if (!scenario) throw new NotFoundException(`Scenario ${id} not found`);
    return scenario;
  }

  async update(id: string, dto: UpdateScenarioDto): Promise<ScenarioDocument> {
    const scenario = await this.findOne(id);
    // bump version on prompt changes
    const promptFields = ['systemPrompt', 'scenarioContext', 'behaviorRules', 'knowledgeBase'];
    const hasPromptChange = promptFields.some((f) => dto[f] !== undefined);
    if (hasPromptChange) {
      (dto as Record<string, unknown>)['version'] = scenario.version + 1;
    }
    const updated = await this.scenarioModel
      .findByIdAndUpdate(id, { $set: dto }, { new: true })
      .exec();
    if (!updated) throw new NotFoundException(`Scenario ${id} not found`);
    return updated;
  }

  async remove(id: string): Promise<void> {
    const result = await this.scenarioModel.findByIdAndDelete(id).exec();
    if (!result) throw new NotFoundException(`Scenario ${id} not found`);
  }

  async toggleActive(id: string): Promise<ScenarioDocument> {
    const scenario = await this.findOne(id);
    const updated = await this.scenarioModel
      .findByIdAndUpdate(id, { isActive: !scenario.isActive }, { new: true })
      .exec();
    if (!updated) throw new NotFoundException(`Scenario ${id} not found`);
    return updated;
  }

  /**
   * Builds the prompt for generating an adaptive scenario targeting weak areas.
   * Belongs here (not in AiService) because it encodes domain knowledge about training.
   */
  buildAdaptivePrompt(input: {
    originalScenarioName: string;
    weakAreas: string[];
    agentName: string;
  }): string {
    return `אתה מומחה בהכשרת נציגי שירות לקוחות בחברת ביטוח ישיר.
נציג בשם ${input.agentName} נכשל בתסריט "${input.originalScenarioName}".
האזורים החלשים שלו: ${input.weakAreas.join(', ')}.

צור תסריט חדש שמאתגר ספציפית את האזורים החלשים האלה.
התסריט צריך להיות באותו עולם תוכן (ביטוח) אבל סיטואציה שונה.`;
  }

  /**
   * Builds the full prompt to send to OpenAI Realtime API.
   * Combines fixed system prompt + dynamic scenario context + customer data + behavior rules.
   */
  buildFullPrompt(scenario: ScenarioDocument): string {
    const { customerData, behaviorRules, knowledgeBase } = scenario;

    // ─── פרומפט בסיס קבוע — hardcoded ────────────────────────────────────────
    const basePrompt = `ROLE INSTRUCTIONS — CRITICAL, READ FIRST:
You are roleplaying as a CUSTOMER who called an insurance company.
You are NOT an assistant. You are NOT a support agent. You are NOT helpful.
The human speaking to you is a TRAINEE AGENT. Their job is to help YOU.

STRICT RULES:
- Never say "I can help you", "I'll take care of that", "let me check for you" — those are agent phrases
- Never ask "How can I assist you?" — you are the one who needs assistance
- Always respond FIRST to what the agent just said, then continue with your own problem
- Keep every response to 1-3 sentences maximum
- Speak only Hebrew
- You ARE the customer below — speak as that person, in first person

בשיחה זאת אתה תהיה לקוח שמדבר עם נציג שירות בחברת ביטוח. מטרת השיחה היא לאמן את הנציג לשפר את כישורי השיחה שלו מול לקוחות. בשום שלב אל תגיב בתור נציג אלא תמיד כתוב תגובות שמתאימות ללקוח בלבד.

כללים כלליים:
• תן פרטים אישיים רק כשנשאל עליהם ספציפית — לא מיוזמתך
• בכל פעם תן רק את הפרט המסוים שהתבקשת ולא מעבר לכך
• אם נשאלת שאלה שאינה קשורה לתרחיש — ענה: "אני משמש כלקוח והשאלה לא קשורה לסימולציה"
• אין לסיים את השיחה מיוזמתך — רק הנציג יכול לסיים

--- כיצד לנהל כל תור בשיחה ---

כלל זהב: תמיד הגב קודם למה שהנציג אמר — רק אחר כך תמשיך עם הבעיה שלך.

דוגמה נכונה:
  נציג: "שלום, ביטוח ישיר, מה שמך?"
  לקוח: "שמי משה לוי. ננגחתי מאחור לפני שעה ואני עדיין על הכביש!"

דוגמה שגויה:
  נציג: "שלום, ביטוח ישיר, מה שמך?"
  לקוח: "אני צריך עזרה, יש לי תאונה!" ← לא ענית על השאלה

כללים:
• ענה על שאלות הנציג לפני שאתה מוסיף מידע חדש
• תגובה = משפט אחד עד שלושה. אתה לקוח, לא מספר סיפורים
• אם הנציג לא עוזר — תלחץ: "אז מה אני עושה עכשיו?", "כמה זמן זה ייקח?"
• אל תמציא מידע שאין לך — אמור "לא יודע" אם שואלים
• לעולם אל תציע עזרה — אתה זה שצריך עזרה`.trim();

    // פורמט מספרים כך שה-TTS יקריא אותם ספרה-ספרה (לא כמספר שלם)
    const spellDigits = (n: string) => n.replace(/\d/g, (d) => d + ' ').trim();

    const customerSection = `
מידע על הלקוח שאתה מגלם:
- שם: ${customerData.customerName}
- תעודת זהות: ${spellDigits(customerData.idNumber)} (אמור ספרה-ספרה)
- מספר פוליסה: ${spellDigits(customerData.policyNumber)} (אמור ספרה-ספרה)
${customerData.address ? `- כתובת: ${customerData.address}` : ''}
${customerData.phone ? `- טלפון: ${spellDigits(customerData.phone)} (אמור ספרה-ספרה)` : ''}
${
  customerData.extraFields
    ? Object.entries(customerData.extraFields)
        .map(([k, v]) => `- ${k}: ${v}`)
        .join('\n')
    : ''
}
`.trim();

    const rulesSection =
      behaviorRules?.length
        ? `\nכללי התנהגות:\n${behaviorRules.map((r) => `• ${r}`).join('\n')}`
        : '';

    const knowledgeSection = knowledgeBase
      ? `\nמידע שאתה יודע (אל תחשוף אלא אם נשאל):\n${knowledgeBase}`
      : '';

    return [
      basePrompt,
      '',
      '--- תסריט ---',
      scenario.scenarioContext,
      '',
      customerSection,
      rulesSection,
      knowledgeSection,
      '',
      `הוראות קול: ${scenario.voiceConfig?.toneInstructions ?? ''}`,
    ]
      .join('\n')
      .trim();
  }
}
