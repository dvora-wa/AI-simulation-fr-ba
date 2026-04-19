import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type ScenarioDocument = Scenario & Document;

// Customer data injected dynamically into the prompt
@Schema({ _id: false })
export class CustomerData {
  @Prop({ required: true })
  customerName: string;

  @Prop({ required: true })
  idNumber: string;

  @Prop({ required: true })
  policyNumber: string;

  @Prop()
  address?: string;

  @Prop()
  phone?: string;

  @Prop({ type: Object })
  extraFields?: Record<string, string>; // additional scenario-specific fields
}

// Voice configuration for OpenAI Realtime API
@Schema({ _id: false })
export class VoiceConfig {
  @Prop({
    default: 'alloy',
    enum: ['alloy', 'echo', 'shimmer', 'ash', 'coral', 'sage', 'verse', 'ballad'],
  })
  voice: string;

  @Prop({ default: 'תדבר בעברית בצורה טבעית ואנושית.' })
  toneInstructions: string; // injected into prompt to shape AI tone

  @Prop({ default: 0.8 })
  temperature: number;
}

// Evaluation criteria for feedback scoring
@Schema({ _id: false })
export class EvaluationCriterion {
  @Prop({ required: true })
  key: string;

  @Prop({ required: true })
  label: string;

  @Prop()
  description?: string; // detailed rubric: what to check and how to deduct points

  @Prop({ default: 1 })
  weight: number;
}

@Schema({ timestamps: true })
export class Scenario {
  // Basic info
  @Prop({ required: true })
  name: string;

  @Prop()
  description: string;

  @Prop({ default: 'general' })
  category: string;

  @Prop({ enum: ['easy', 'medium', 'hard'], default: 'medium' })
  difficulty: string;

  // ─── PROMPT STRUCTURE (fixed + dynamic) ───────────────────────────────────
  // Fixed part: general behavior rules (doesn't change between scenarios)
  @Prop()
  systemPrompt?: string;

  // Dynamic part: scenario-specific context (injected per scenario)
  @Prop({ required: true })
  scenarioContext: string; // describes WHO the customer is and WHAT the issue is

  // Behavior rules: if-then instructions ("if agent apologizes → respond warmly")
  @Prop({ type: [String], default: [] })
  behaviorRules: string[];

  // Knowledge base: product/policy data the AI should "know" as the customer
  @Prop()
  knowledgeBase?: string;
  // ─────────────────────────────────────────────────────────────────────────

  // Dynamic customer data (injected into prompt at runtime)
  @Prop({ type: CustomerData })
  customerData: CustomerData;

  // Evaluation criteria for automatic feedback
  @Prop({ type: [EvaluationCriterion], default: [] })
  evaluationCriteria: EvaluationCriterion[];

  // Voice config for OpenAI Realtime
  @Prop({ type: VoiceConfig, default: () => ({}) })
  voiceConfig: VoiceConfig;

  // Status & versioning
  @Prop({ default: true })
  isActive: boolean;

  @Prop({ default: 1 })
  version: number;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  createdBy: Types.ObjectId;

  // Tags for filtering
  @Prop({ type: [String], default: [] })
  tags: string[];
}

export const ScenarioSchema = SchemaFactory.createForClass(Scenario);
