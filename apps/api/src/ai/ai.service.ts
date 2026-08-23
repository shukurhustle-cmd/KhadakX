import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class AIService {
  private readonly logger = new Logger(AIService.name);

  get configured(): boolean {
    return Boolean(process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY);
  }

  private resolveProvider(): { apiKey: string; baseUrl: string; model: string; label: 'openai' | 'gemini' } | null {
    const geminiKey = process.env.GEMINI_API_KEY;
    if (geminiKey) {
      return {
        apiKey: geminiKey,
        baseUrl: process.env.OPENAI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta/openai',
        model: process.env.OPENAI_MODEL || 'gemini-2.0-flash',
        label: 'gemini',
      };
    }
    const openAiKey = process.env.OPENAI_API_KEY;
    if (openAiKey) {
      return {
        apiKey: openAiKey,
        baseUrl: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        label: 'openai',
      };
    }
    return null;
  }

  async suggestDish(prompt: string): Promise<{ suggestion: string; source: 'openai' | 'fallback' }> {
    const provider = this.resolveProvider();
    if (!provider) {
      return { suggestion: this.fallback(prompt), source: 'fallback' };
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      try {
        const response = await fetch(`${provider.baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${provider.apiKey}`,
          },
          body: JSON.stringify({
            model: provider.model,
            max_tokens: 150,
            messages: [
              {
                role: 'system',
                content:
                  'You are KhadakX, an assistant for restaurants and local businesses. Suggest dishes or products from the business context. Keep answers under 3 sentences.',
              },
              { role: 'user', content: prompt },
            ],
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`${provider.label} returned HTTP ${response.status}`);
        }
        const data = (await response.json()) as { choices?: { message?: { content?: string } }[] };
        const content = data.choices?.[0]?.message?.content?.trim();
        if (!content) {
          throw new Error(`Empty ${provider.label} response`);
        }
        return { suggestion: content, source: 'openai' };
      } finally {
        clearTimeout(timeout);
      }
    } catch (error) {
      this.logger.warn(`AI call failed: ${error instanceof Error ? error.message : 'unknown'}`);
      return { suggestion: this.fallback(prompt), source: 'fallback' };
    }
  }

  private fallback(_prompt: string): string {
    return 'I recommend trying our Butter Chicken!';
  }
}
