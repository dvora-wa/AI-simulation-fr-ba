import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Session, SessionDocument, SessionStatus } from './schemas/session.schema';
import {
  CreateSessionDto,
  AddTranscriptEntryDto,
  CompleteSessionDto,
} from './dto/create-session.dto';

@Injectable()
export class SessionsService {
  constructor(
    @InjectModel(Session.name)
    private sessionModel: Model<SessionDocument>,
  ) {}

  async create(dto: CreateSessionDto): Promise<SessionDocument> {
    const session = new this.sessionModel({
      agentId: dto.agentId,
      scenarioId: dto.scenarioId,
      scenarioVersion: dto.scenarioVersion,
      status: SessionStatus.IN_PROGRESS,
    });
    return session.save();
  }

  async findAll(filters?: {
    agentId?: string;
    scenarioId?: string;
    status?: SessionStatus;
  }): Promise<SessionDocument[]> {
    const query: Record<string, unknown> = {};
    if (filters?.agentId) query.agentId = new Types.ObjectId(filters.agentId);
    if (filters?.scenarioId) query.scenarioId = new Types.ObjectId(filters.scenarioId);
    if (filters?.status) query.status = filters.status;
    return this.sessionModel
      .find(query)
      .populate('agentId', 'name email classId')
      .populate('scenarioId', 'name category difficulty')
      .sort({ createdAt: -1 })
      .exec();
  }

  async findOne(id: string): Promise<SessionDocument> {
    const session = await this.sessionModel
      .findById(id)
      .populate('agentId', 'name email classId')
      .populate('scenarioId', 'name category difficulty evaluationCriteria')
      .exec();
    if (!session) throw new NotFoundException(`Session ${id} not found`);
    return session;
  }

  async findByAgent(agentId: string): Promise<SessionDocument[]> {
    return this.findAll({ agentId });
  }

  async addTranscriptEntry(
    id: string,
    entry: AddTranscriptEntryDto,
  ): Promise<SessionDocument> {
    const session = await this.sessionModel
      .findByIdAndUpdate(
        id,
        { $push: { transcript: { ...entry, timestamp: new Date() } } },
        { new: true },
      )
      .exec();
    if (!session) throw new NotFoundException(`Session ${id} not found`);
    return session;
  }

  async complete(id: string, dto: CompleteSessionDto): Promise<SessionDocument> {
    const session = await this.findOne(id);
    const endTime = new Date();
    const durationSeconds = Math.floor(
      (endTime.getTime() - session.startTime.getTime()) / 1000,
    );
    const updated = await this.sessionModel
      .findByIdAndUpdate(
        id,
        {
          $set: {
            status: SessionStatus.COMPLETED,
            endTime,
            durationSeconds,
            ...(dto.recordingUrl && { recordingUrl: dto.recordingUrl }),
          },
        },
        { new: true },
      )
      .exec();
    if (!updated) throw new NotFoundException(`Session ${id} not found`);
    return updated;
  }

  async abandon(id: string): Promise<SessionDocument> {
    const updated = await this.sessionModel
      .findByIdAndUpdate(
        id,
        { $set: { status: SessionStatus.ABANDONED, endTime: new Date() } },
        { new: true },
      )
      .exec();
    if (!updated) throw new NotFoundException(`Session ${id} not found`);
    return updated;
  }

  async setFeedback(
    id: string,
    feedbackId: string,
    score: number,
  ): Promise<SessionDocument> {
    const updated = await this.sessionModel
      .findByIdAndUpdate(
        id,
        { $set: { feedbackId: new Types.ObjectId(feedbackId), score } },
        { new: true },
      )
      .exec();
    if (!updated) throw new NotFoundException(`Session ${id} not found`);
    return updated;
  }
}
