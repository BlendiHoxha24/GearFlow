import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { Role } from '../../generated/prisma/client.js';
import { OptionalUser } from '../auth/decorators/optional-user.decorator.js';
import { Public } from '../auth/decorators/public.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import type { PublicUser } from '../users/user.types.js';
import {
  CategoriesService,
  type CategoryResponse,
} from './categories.service.js';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto.js';

const uuid = new ParseUUIDPipe();

@Controller('categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  /** GET /api/v1/categories (public) */
  @Public()
  @Get()
  findAll(@OptionalUser() user?: PublicUser): Promise<CategoryResponse[]> {
    return this.categories.findAll(user?.role === Role.ADMIN);
  }

  /** GET /api/v1/categories/:id (public) */
  @Public()
  @Get(':id')
  findOne(
    @Param('id', uuid) id: string,
    @OptionalUser() user?: PublicUser,
  ): Promise<CategoryResponse> {
    return this.categories.findOne(id, user?.role === Role.ADMIN);
  }

  /** POST /api/v1/categories (admin) */
  @Roles(Role.ADMIN)
  @Post()
  create(@Body() dto: CreateCategoryDto): Promise<CategoryResponse> {
    return this.categories.create(dto);
  }

  /** PATCH /api/v1/categories/:id (admin) */
  @Roles(Role.ADMIN)
  @Patch(':id')
  update(
    @Param('id', uuid) id: string,
    @Body() dto: UpdateCategoryDto,
  ): Promise<CategoryResponse> {
    return this.categories.update(id, dto);
  }

  /** DELETE /api/v1/categories/:id (admin): refused while the category has products */
  @Roles(Role.ADMIN)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', uuid) id: string): Promise<void> {
    return this.categories.remove(id);
  }
}
