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
  Query,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import type { Paginated } from '../../common/dto/pagination.js';
import { fieldValidationError } from '../../common/http-errors.js';
import { Role } from '../../generated/prisma/client.js';
import { OptionalUser } from '../auth/decorators/optional-user.decorator.js';
import { Public } from '../auth/decorators/public.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { ACCEPTED_IMAGE_MIME_TYPES } from '../storage/image-type.js';
import type { PublicUser } from '../users/user.types.js';
import { ListProductsQueryDto } from './dto/list-products.query.js';
import { CreateProductDto, UpdateProductDto } from './dto/product.dto.js';
import {
  MAX_IMAGE_SIZE_BYTES,
  MAX_IMAGES_PER_UPLOAD,
  type ProductImageResponse,
  type ProductResponse,
} from './product.types.js';
import { ProductsService } from './products.service.js';

const uuid = new ParseUUIDPipe();

/**
 * Multipart upload limits. Files are kept in memory (max 5 MB each) so their
 * content can be verified before anything is written to disk.
 */
const imageUpload = FilesInterceptor('images', MAX_IMAGES_PER_UPLOAD, {
  storage: memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_SIZE_BYTES,
    files: MAX_IMAGES_PER_UPLOAD,
    fields: 0,
    parts: MAX_IMAGES_PER_UPLOAD,
  },
  fileFilter: (_req, file, callback) => {
    if (!ACCEPTED_IMAGE_MIME_TYPES.includes(file.mimetype)) {
      callback(fieldValidationError('images', 'Only JPEG, PNG and WebP images are allowed'), false);
      return;
    }
    callback(null, true);
  },
});

@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  /**
   * GET /api/v1/products (public)
   * Query: q, categoryId, minPrice, maxPrice, sort, page, pageSize, status (admins only)
   */
  @Public()
  @Get()
  findAll(
    @Query() query: ListProductsQueryDto,
    @OptionalUser() user?: PublicUser,
  ): Promise<Paginated<ProductResponse>> {
    return this.products.findAll(query, user);
  }

  /** GET /api/v1/products/:id (public; inactive products are visible to admins only) */
  @Public()
  @Get(':id')
  findOne(
    @Param('id', uuid) id: string,
    @OptionalUser() user?: PublicUser,
  ): Promise<ProductResponse> {
    return this.products.findOne(id, user);
  }

  /** POST /api/v1/products (admin) */
  @Roles(Role.ADMIN)
  @Post()
  create(@Body() dto: CreateProductDto): Promise<ProductResponse> {
    return this.products.create(dto);
  }

  /** PATCH /api/v1/products/:id (admin) */
  @Roles(Role.ADMIN)
  @Patch(':id')
  update(
    @Param('id', uuid) id: string,
    @Body() dto: UpdateProductDto,
  ): Promise<ProductResponse> {
    return this.products.update(id, dto);
  }

  /** DELETE /api/v1/products/:id (admin): refused while bookings exist */
  @Roles(Role.ADMIN)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', uuid) id: string): Promise<void> {
    return this.products.remove(id);
  }

  /** POST /api/v1/products/:id/images (admin): multipart field "images" (JPEG/PNG/WebP, ≤ 5 MB each) */
  @Roles(Role.ADMIN)
  @Post(':id/images')
  @UseInterceptors(imageUpload)
  uploadImages(
    @Param('id', uuid) id: string,
    @UploadedFiles() files: Express.Multer.File[] | undefined,
  ): Promise<ProductImageResponse[]> {
    return this.products.addImages(id, files ?? []);
  }

  /** POST /api/v1/products/:id/images/:imageId/primary (admin): make this the cover image */
  @Roles(Role.ADMIN)
  @Post(':id/images/:imageId/primary')
  @HttpCode(HttpStatus.OK)
  setPrimaryImage(
    @Param('id', uuid) id: string,
    @Param('imageId', uuid) imageId: string,
  ): Promise<ProductImageResponse[]> {
    return this.products.setPrimaryImage(id, imageId);
  }

  /** DELETE /api/v1/products/:id/images/:imageId (admin) */
  @Roles(Role.ADMIN)
  @Delete(':id/images/:imageId')
  removeImage(
    @Param('id', uuid) id: string,
    @Param('imageId', uuid) imageId: string,
  ): Promise<ProductImageResponse[]> {
    return this.products.removeImage(id, imageId);
  }
}
