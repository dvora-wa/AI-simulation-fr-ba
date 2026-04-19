import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ConfigService } from '@nestjs/config';
import { Model, Types } from 'mongoose';
import * as fs from 'fs';
import * as path from 'path';
import { Recording, RecordingDocument } from './schemas/recording.schema';

@Injectable()
export class RecordingsService {
  private storagePath: string;

  constructor(
    @InjectModel(Recording.name)
    private recordingModel: Model<RecordingDocument>,
    private config: ConfigService,
  ) {
    this.storagePath = this.config.get<string>('RECORDINGS_PATH') ?? './uploads/recordings';
    // ensure directory exists
    fs.mkdirSync(this.storagePath, { recursive: true });
  }

  async saveRecording(
    sessionId: string,
    agentId: string,
    audioBuffer: Buffer,
    mimeType = 'audio/wav',
  ): Promise<RecordingDocument> {
    const ext = mimeType.includes('webm') ? 'webm' : 'wav';
    const filename = `session-${sessionId}-${Date.now()}.${ext}`;
    const filePath = path.join(this.storagePath, filename);

    fs.writeFileSync(filePath, audioBuffer);

    const recording = new this.recordingModel({
      sessionId: new Types.ObjectId(sessionId),
      agentId: new Types.ObjectId(agentId),
      filename,
      filePath,
      mimeType,
      sizeBytes: audioBuffer.length,
    });

    return recording.save();
  }

  async findBySession(sessionId: string): Promise<RecordingDocument[]> {
    return this.recordingModel
      .find({ sessionId: new Types.ObjectId(sessionId) })
      .exec();
  }

  async findByAgent(agentId: string): Promise<RecordingDocument[]> {
    return this.recordingModel
      .find({ agentId: new Types.ObjectId(agentId) })
      .sort({ createdAt: -1 })
      .exec();
  }

  async getFilePath(id: string): Promise<string> {
    const rec = await this.recordingModel.findById(id).exec();
    if (!rec) throw new NotFoundException(`Recording ${id} not found`);
    return rec.filePath;
  }
}
