import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type FeedbackDocument = Feedback & Document;

@Schema({ _id: false })
export class CriterionScore {
  @Prop({ required: true })
  key: string; // matches EvaluationCriterion.key

  @Prop({ required: true })
  label: string;

  @Prop({ required: true, min: 0, max: 100 })
  score: number;

  @Prop()
  comment: string; // specific comment for this criterion
}

@Schema({ timestamps: true })
export class Feedback {
  @Prop({ type: Types.ObjectId, ref: 'Session', required: true, unique: true })
  sessionId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  agentId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Scenario', required: true })
  scenarioId: Types.ObjectId;

  // Overall score 0-100
  @Prop({ required: true, min: 0, max: 100 })
  overallScore: number;

  // Per-criterion breakdown
  @Prop({ type: [CriterionScore], default: [] })
  criteriaScores: CriterionScore[];

  // What the agent did well
  @Prop({ type: [String], default: [] })
  strengths: string[];

  // What needs improvement
  @Prop({ type: [String], default: [] })
  improvements: string[];

  // Overall written summary
  @Prop({ required: true })
  summary: string;

  // Whether agent passed this scenario (score >= 70)
  @Prop({ default: false })
  passed: boolean;

  // Which areas were weakest (for adaptive scenario generation)
  @Prop({ type: [String], default: [] })
  weakAreas: string[];

  // AI model used to generate feedback
  @Prop({ default: 'gpt-4o' })
  modelUsed: string;
}

export const FeedbackSchema = SchemaFactory.createForClass(Feedback);
