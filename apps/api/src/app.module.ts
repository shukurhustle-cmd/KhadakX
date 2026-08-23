import { Module } from '@nestjs/common';
import { AuthModule } from './modules/auth/auth.module';
import { AdforgeIntegrationModule } from './integrations/adforge/adforge.integration.module';
import { MyareaIntegrationModule } from './integrations/myarea/myarea.integration.module';
import { HealthModule } from './health/health.module';
import { OrdersModule } from './orders/orders.module';
import { MenuModule } from './menu/menu.module';
import { WhatsAppModule } from './whatsapp/whatsapp.module';
import { AIModule } from './ai/ai.module';

@Module({
  imports: [AuthModule, AdforgeIntegrationModule, MyareaIntegrationModule, HealthModule, OrdersModule, MenuModule, WhatsAppModule, AIModule],
})
export class AppModule {}
