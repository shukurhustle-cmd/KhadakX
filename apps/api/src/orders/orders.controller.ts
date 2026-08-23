import { Body, Controller, Get, Param, Patch, Post, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

interface OrderItemInput {
  name?: string;
  price?: number;
  qty?: number;
}

@Controller('orders')
export class OrdersController {
  private prisma = new PrismaClient();

  @Post()
  async createOrder(@Body() body: { businessId?: string; tableId?: string; customerName?: string; items: OrderItemInput[] }) {
    if (!Array.isArray(body.items) || body.items.length === 0) {
      throw new BadRequestException('items must be a non-empty array');
    }

    let total = 0;
    const normalizedItems = body.items.map((item) => {
      const price = Number(item.price);
      const qty = Number(item.qty ?? 1);
      if (!item.name || !Number.isFinite(price) || price < 0 || !Number.isInteger(qty) || qty < 1) {
        throw new BadRequestException('each item requires name, non-negative price and positive integer qty');
      }
      total += price * qty;
      return { name: item.name, price, qty };
    });

    const order = await this.prisma.order.create({
      data: {
        status: 'PENDING',
        total,
        tableId: body.tableId,
        customerName: body.customerName,
        businessId: body.businessId,
        items: normalizedItems,
      },
    });

    return { message: 'Order created successfully', order };
  }

  @Get('kitchen')
  async getKitchenOrders() {
    const orders = await this.prisma.order.findMany({
      where: { status: { in: ['PENDING', 'PREPARING'] } },
      orderBy: { createdAt: 'asc' },
    });
    return orders;
  }

  @Get()
  async listOrders() {
    return this.prisma.order.findMany({ orderBy: { createdAt: 'desc' }, take: 100 });
  }

  @Patch(':id/status')
  async updateStatus(@Param('id') id: string, @Body() body: { status: string }) {
    const allowed = ['PENDING', 'PREPARING', 'READY', 'COMPLETED', 'CANCELLED'];
    if (!allowed.includes(body.status)) {
      throw new BadRequestException(`status must be one of ${allowed.join(', ')}`);
    }
    const existing = await this.prisma.order.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Order ${id} not found`);
    }
    const order = await this.prisma.order.update({ where: { id }, data: { status: body.status } });
    return { message: 'Order updated', order };
  }

  @Get(':id')
  async getOrder(@Param('id') id: string) {
    const order = await this.prisma.order.findUnique({ where: { id } });
    if (!order) {
      throw new NotFoundException(`Order ${id} not found`);
    }
    return order;
  }
}
