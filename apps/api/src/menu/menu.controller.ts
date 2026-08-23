import { Body, Controller, Get, Param, Patch, Post, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Controller('menu')
export class MenuController {
  private prisma = new PrismaClient();

  @Post()
  async createItem(@Body() body: { businessId: string; name: string; price: number; category?: string; description?: string }) {
    if (!body.businessId || !body.name || !Number.isFinite(Number(body.price)) || Number(body.price) < 0) {
      throw new BadRequestException('businessId, name and a non-negative price are required');
    }
    const business = await this.prisma.business.findUnique({ where: { id: body.businessId } });
    if (!business) {
      throw new NotFoundException(`Business ${body.businessId} not found`);
    }
    const item = await this.prisma.menuItem.create({
      data: {
        name: body.name,
        price: Number(body.price),
        category: body.category ?? 'Main Course',
        description: body.description,
        businessId: body.businessId,
      },
    });
    return { message: 'Menu item created', item };
  }

  @Get('business/:businessId')
  async listByBusiness(@Param('businessId') businessId: string) {
    return this.prisma.menuItem.findMany({
      where: { businessId },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    });
  }

  @Patch(':id')
  async updateItem(@Param('id') id: string, @Body() body: { price?: number; available?: boolean; category?: string; description?: string }) {
    const existing = await this.prisma.menuItem.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Menu item ${id} not found`);
    }
    if (body.price !== undefined && (!Number.isFinite(Number(body.price)) || Number(body.price) < 0)) {
      throw new BadRequestException('price must be non-negative');
    }
    const item = await this.prisma.menuItem.update({
      where: { id },
      data: {
        ...(body.price !== undefined ? { price: Number(body.price) } : {}),
        ...(body.available !== undefined ? { available: Boolean(body.available) } : {}),
        ...(body.category !== undefined ? { category: body.category } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
      },
    });
    return { message: 'Menu item updated', item };
  }

  @Get('demo')
  async getDemoMenu() {
    const demo = await this.prisma.business.findFirst({ where: { industry: 'restaurant' }, include: { menuItems: true } });
    if (demo && demo.menuItems.length > 0) {
      return demo.menuItems;
    }
    return [
      { id: '1', name: 'Butter Chicken', price: 450, category: 'Main Course' },
      { id: '2', name: 'Paneer Tikka', price: 350, category: 'Starters' },
      { id: '3', name: 'Garlic Naan', price: 80, category: 'Breads' },
      { id: '4', name: 'Mango Lassi', price: 120, category: 'Beverages' },
    ];
  }
}
