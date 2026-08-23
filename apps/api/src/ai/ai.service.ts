import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class AIService {
  private readonly logger = new Logger(AIService.name);

  get configured(): boolean {
    return Boolean(process.env.OPENAI_API_KEY);
  }

  async suggestDish(prompt: string): Promise<{ suggestion: string; source: 'openai' | 'fallback' }> {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return { suggestion: this.fallback(prompt), source: 'fallback' };
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      try {
        const response = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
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
          throw new Error(`OpenAI returned HTTP ${response.status}`);
        }
        const data = (await response.json()) as { choices?: { message?: { content?: string } }[] };
        const content = data.choices?.[0]?.message?.content?.trim();
        if (!content) {
          throw new Error('Empty OpenAI response');
        }
        return { suggestion: content, source: 'openai' };
      } finally {
        clearTimeout(timeout);
      }
    } catch (error) {
      this.logger.warn(`OpenAI call failed: ${error instanceof Error ? error.message : 'unknown'}`);
      return { suggestion: this.fallback(prompt), source: 'fallback' };
    }
  }

  private fallback(_prompt: string): string {
    return 'I recommend trying our Butter Chicken!';
  }
}
