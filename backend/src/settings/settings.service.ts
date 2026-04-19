import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Settings, SettingsDocument } from './schemas/settings.schema';

@Injectable()
export class SettingsService {
  constructor(
    @InjectModel(Settings.name)
    private settingsModel: Model<SettingsDocument>,
  ) {}

  // Returns the singleton settings document, creating defaults if not exists
  async get(): Promise<SettingsDocument> {
    const existing = await this.settingsModel.findOne({ key: 'global' }).exec();
    if (existing) return existing;
    return this.settingsModel.create({ key: 'global' });
  }

  async update(updates: Partial<Settings>): Promise<SettingsDocument> {
    const doc = await this.settingsModel.findOneAndUpdate(
      { key: 'global' },
      { $set: updates },
      { new: true, upsert: true },
    );
    return doc;
  }
}
