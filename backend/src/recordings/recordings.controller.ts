import {
  Controller,
  Get,
  Post,
  Param,
  Res,
  UploadedFile,
  UseInterceptors,
  Body,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiConsumes } from '@nestjs/swagger';
import type { Response } from 'express';
import * as fs from 'fs';
import { RecordingsService } from './recordings.service';

const ALLOWED_AUDIO_MIMETYPES = ['audio/wav', 'audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/mp3'];
const MAX_AUDIO_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB

interface UploadedAudioFile {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
  size: number;
}

@ApiTags('recordings')
@Controller('recordings')
export class RecordingsController {
  constructor(private readonly recordingsService: RecordingsService) {}

  @Post('upload')
  @ApiOperation({ summary: 'העלה הקלטה של סשן (multipart/form-data)' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('audio'))
  async upload(
    @UploadedFile() file: UploadedAudioFile,
    @Body('sessionId') sessionId: string,
    @Body('agentId') agentId: string,
  ) {
    if (!file) throw new HttpException('No audio file provided', HttpStatus.BAD_REQUEST);
    if (!ALLOWED_AUDIO_MIMETYPES.includes(file.mimetype)) {
      throw new HttpException(
        `Invalid file type "${file.mimetype}". Allowed: ${ALLOWED_AUDIO_MIMETYPES.join(', ')}`,
        HttpStatus.BAD_REQUEST,
      );
    }
    if (file.size > MAX_AUDIO_SIZE_BYTES) {
      throw new HttpException('File too large. Maximum size is 50 MB', HttpStatus.PAYLOAD_TOO_LARGE);
    }
    return this.recordingsService.saveRecording(
      sessionId,
      agentId,
      file.buffer,
      file.mimetype,
    );
  }

  @Get('session/:sessionId')
  @ApiOperation({ summary: 'קבל הקלטות לפי session ID' })
  findBySession(@Param('sessionId') sessionId: string) {
    return this.recordingsService.findBySession(sessionId);
  }

  @Get('agent/:agentId')
  @ApiOperation({ summary: 'קבל הקלטות לפי נציג' })
  findByAgent(@Param('agentId') agentId: string) {
    return this.recordingsService.findByAgent(agentId);
  }

  @Get(':id/stream')
  @ApiOperation({ summary: 'הזרם הקלטה לפי ID' })
  async stream(@Param('id') id: string, @Res() res: Response) {
    const filePath = await this.recordingsService.getFilePath(id);
    if (!fs.existsSync(filePath)) {
      throw new HttpException('File not found on disk', HttpStatus.NOT_FOUND);
    }
    res.sendFile(filePath, { root: '.' });
  }
}
