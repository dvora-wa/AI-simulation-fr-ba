import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type SessionDocument = Session & Document;

export enum SessionStatus {
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  ABANDONED = 'abandoned',
}

@Schema({ _id: false })
export class TranscriptEntry {
  @Prop({ required: true, enum: ['agent', 'customer'] })
  role: 'agent' | 'customer';

  @Prop({ required: true })
  text: string;

  @Prop({ default: () => new Date() })
  timestamp: Date;

  // Emotion data from Hume AI or acoustic analysis (optional)
  @Prop({ type: Object })
  emotions?: Record<string, number>; // { anger: 0.2, frustration: 0.6, ... }
}

@Schema({ timestamps: true })
export class Session {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  agentId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Scenario', required: true })
  scenarioId: Types.ObjectId;

  @Prop({ default: () => new Date() })
  startTime: Date;

  @Prop()
  endTime?: Date;

  @Prop({ enum: SessionStatus, default: SessionStatus.IN_PROGRESS })
  status: SessionStatus;

  @Prop({ type: [TranscriptEntry], default: [] })
  transcript: TranscriptEntry[];

  @Prop()
  recordingUrl?: string;

  @Prop({ type: Types.ObjectId, ref: 'Feedback' })
  feedbackId?: Types.ObjectId;

  @Prop({ min: 0, max: 100 })
  score?: number;

  // Duration in seconds
  @Prop()
  durationSeconds?: number;

  // Scenario version used (for tracking which prompt version was active)
  @Prop()
  scenarioVersion?: number;
}

export const SessionSchema = SchemaFactory.createForClass(Session);
