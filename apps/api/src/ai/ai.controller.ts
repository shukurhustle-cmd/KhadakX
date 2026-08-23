import { Body, Controller, Get, Post, BadRequestException } from '@nestjs/common';
import { AIService } from './ai.service';

@Controller('ai')
export class AIController {
  constructor(private readonly aiService: AIService) {}

  @Get('health')
  health() {
    return { status: 'ok', configured: this.aiService.configured };
  }

  @Post('suggest')
  async suggest(@Body() body: { prompt: string }) {
    if (!body.prompt || typeof body.prompt !== 'string') {
      throw new BadRequestException('prompt is required');
    }
    return this.aiService.suggestDish(body.prompt);
  }
}
