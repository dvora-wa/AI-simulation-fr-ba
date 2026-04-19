import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { SettingsService } from '../settings/settings.service';
import { ScenariosService } from '../scenarios/scenarios.service';

export interface OpenRouterModel {
  id: string;
  name: string;
  context_length: number;
  pricing: { prompt: string; completion: string };
}

@Injectable()
export class AiService {
  private openai: OpenAI;
  private openrouterKey: string;

  constructor(
    private config: ConfigService,
    private settings: SettingsService,
    private scenarios: ScenariosService,
  ) {
    this.openai = new OpenAI({ apiKey: this.config.get('OPENAI_API_KEY') });
    this.openrouterKey = this.config.get<string>('OPENROUTER_API_KEY') ?? '';
  }

  // ─── OpenRouter: list available models with pricing ────────────────────────
  async getModels(): Promise<OpenRouterModel[]> {
    try {
      const res = await fetch('https://openrouter.ai/api/v1/models', {
        headers: { Authorization: `Bearer ${this.openrouterKey}` },
      });
      if (!res.ok) throw new Error(`OpenRouter responded ${res.status}`);
      const data = (await res.json()) as { data: OpenRouterModel[] };
      return data.data ?? [];
    } catch (err) {
      throw new HttpException(
        `Failed to fetch models: ${(err as Error).message}`,
        HttpStatus.BAD_GATEWAY,
      );
    }
  }

  // ─── Get ephemeral token for OpenAI Realtime API (WebRTC) ─────────────────
  // Frontend calls this to get a short-lived key so the OPENAI_API_KEY
  // never leaves the backend.
  async getRealtimeEphemeralKey(voice: string, instructions: string) {
    const s = await this.settings.get();
    try {
      const response = await fetch(
        'https://api.openai.com/v1/realtime/sessions',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.config.get('OPENAI_API_KEY')}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: s.realtimeModel,
            voice,
            instructions,
            input_audio_transcription: { model: 'whisper-1', language: 'he' },
            turn_detection: {
              type: 'server_vad',
              threshold: s.vadThreshold,
              prefix_padding_ms: 300,
              silence_duration_ms: s.silenceDurationMs,
            },
          }),
        },
      );

      if (!response.ok) {
        const err = await response.text();
        throw new HttpException(
          `OpenAI Realtime session error: ${err}`,
          HttpStatus.BAD_GATEWAY,
        );
      }

      return response.json(); // contains { client_secret: { value, expires_at } }
    } catch (err) {
      if (err instanceof HttpException) throw err;
      throw new HttpException(
        `Failed to create realtime session: ${(err as Error).message}`,
        HttpStatus.BAD_GATEWAY,
      );
    }
  }

  // ─── Generate adaptive scenario (bonus feature) ───────────────────────────
  // When agent fails a scenario, generate a new one targeting their weak areas.
  async generateAdaptiveScenario(input: {
    originalScenarioName: string;
    weakAreas: string[];
    agentName: string;
  }): Promise<{ scenarioContext: string; behaviorRules: string[]; difficulty: string }> {
    const prompt = this.scenarios.buildAdaptivePrompt(input);

    const s = await this.settings.get();
    const response = await this.openai.chat.completions.create({
      model: s.adaptiveScenarioModel,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.7,
      response_format: {
        type: 'json_schema',
        json_schema: {
          name: 'adaptive_scenario',
          strict: true,
          schema: {
            type: 'object',
            properties: {
              scenarioContext: {
                type: 'string',
                description: 'תיאור מפורט של הסיטואציה - מי הלקוח, מה הבעיה, מה הרגש (2-4 משפטים)',
              },
              behaviorRules: {
                type: 'array',
                description: 'כללי התנהגות if-then שמאתגרים ספציפית את האזורים החלשים',
                items: { type: 'string' },
                minItems: 3,
                maxItems: 5,
              },
              difficulty: {
                type: 'string',
                enum: ['easy', 'medium', 'hard'],
                description: 'רמת קושי מותאמת לאזורים החלשים',
              },
            },
            required: ['scenarioContext', 'behaviorRules', 'difficulty'],
            additionalProperties: false,
          },
        },
      },
    });

    return JSON.parse(response.choices[0].message.content ?? '{}') as {
      scenarioContext: string;
      behaviorRules: string[];
      difficulty: string;
    };
  }
}
