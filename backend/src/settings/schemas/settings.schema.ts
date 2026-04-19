import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type SettingsDocument = Settings & Document;

@Schema({ timestamps: true })
export class Settings {
  // There will always be exactly ONE settings document (singleton pattern)
  @Prop({ default: 'global' })
  key!: string;

  // ─── Models ───────────────────────────────────────────────────────────────
  @Prop({
    default: 'gpt-4o-realtime-preview',
    enum: ['gpt-4o-realtime-preview', 'gpt-4o-mini-realtime-preview'],
  })
  realtimeModel!: string;

  @Prop({
    default: 'gpt-4o',
    enum: ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo'],
  })
  feedbackModel!: string;

  @Prop({
    default: 'gpt-4o',
    enum: ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo'],
  })
  adaptiveScenarioModel!: string;

  // ─── Thresholds ───────────────────────────────────────────────────────────
  @Prop({ default: 70, min: 0, max: 100 })
  passingScore!: number;

  // ─── Turn detection (Realtime API) ────────────────────────────────────────
  @Prop({ default: 0.5, min: 0, max: 1 })
  vadThreshold!: number;

  @Prop({ default: 1200, min: 300, max: 5000 })
  silenceDurationMs!: number;

  // ─── Feedback prompt template ─────────────────────────────────────────────
  // Placeholders: {scenarioName}, {criteriaList}, {transcript}
  // If empty, feedback.service.ts falls back to DEFAULT_FEEDBACK_PROMPT
  @Prop({ default: '' })
  feedbackPromptTemplate!: string;
}

export const SettingsSchema = SchemaFactory.createForClass(Settings);

// Ensure only one document ever exists
SettingsSchema.index({ key: 1 }, { unique: true });
