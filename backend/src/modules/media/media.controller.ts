// path: backend/src/modules/media/media.controller.ts
import {
  Controller,
  Post,
  Patch,
  Delete,
  Get,
  Param,
  Body,
  UseInterceptors,
  UseGuards,
  UploadedFile,
  BadRequestException,
  Req,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiTags,
  ApiOperation,
  ApiConsumes,
  ApiBody,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { MediaService } from './media.service';
import { MediaUploadDto } from './dto/media-upload.dto';
import { MediaReorderDto } from './dto/media-reorder.dto';
import {
  MediaUploadResponseDto,
  MediaReorderResponseDto,
  MediaDeleteResponseDto,
} from './dto/media-response.dto';
import { AuthGuard } from '../auth/guards/auth.guard';
import { MerchantMemberGuard } from '../auth/guards/merchant-member.guard';
import { BaseResponseDto } from '../../shared/dto/base-response.dto';

@ApiTags('Admin Media')
@ApiBearerAuth()
@Controller('admin/products/:id/media')
@UseGuards(AuthGuard, MerchantMemberGuard)
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  @Post()
  @ApiOperation({ summary: 'Upload product media' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
        alt: {
          type: 'string',
          description: 'Alternative text for the media',
        },
        sortOrder: {
          type: 'number',
          description: 'Sort order for this media item',
        },
      },
      required: ['file'],
    },
  })
  @ApiParam({ name: 'id', description: 'Product ID' })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024, files: 1 } }))
  async uploadProductMedia(
    @Param('id') productId: string,
    @UploadedFile() file: Express.Multer.File,
    @Body() uploadDto: MediaUploadDto,
    @Req() req: Request,
  ): Promise<BaseResponseDto<MediaUploadResponseDto>> {
    if (!file) {
      throw new BadRequestException('File is required');
    }

    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const merchantId = (req as any).merchantId;

    const result = await this.mediaService.uploadProductMedia(
      productId,
      file,
      uploadDto,
      merchantId,
    );
    return new BaseResponseDto(result);
  }

  @Get()
  @ApiOperation({ summary: 'Get product media' })
  @ApiParam({ name: 'id', description: 'Product ID' })
  async getProductMedia(
    @Param('id') productId: string,
    @Req() req: Request,
  ): Promise<BaseResponseDto<any[]>> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const merchantId = (req as any).merchantId;
    const result = await this.mediaService.getProductMedia(productId, merchantId);
    return new BaseResponseDto(result);
  }

  @Patch('order')
  @ApiOperation({ summary: 'Reorder product media' })
  @ApiParam({ name: 'id', description: 'Product ID' })
  async reorderProductMedia(
    @Param('id') productId: string,
    @Body() reorderDto: MediaReorderDto,
    @Req() req: Request,
  ): Promise<BaseResponseDto<MediaReorderResponseDto>> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const merchantId = (req as any).merchantId;
    const result = await this.mediaService.reorderProductMedia(productId, reorderDto, merchantId);
    return new BaseResponseDto(result);
  }

  @Delete(':mediaId')
  @ApiOperation({ summary: 'Delete product media' })
  @ApiParam({ name: 'id', description: 'Product ID' })
  @ApiParam({ name: 'mediaId', description: 'Media ID' })
  async deleteProductMedia(
    @Param('id') productId: string,
    @Param('mediaId') mediaId: string,
    @Req() req: Request,
  ): Promise<BaseResponseDto<MediaDeleteResponseDto>> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const merchantId = (req as any).merchantId;
    const result = await this.mediaService.deleteProductMedia(productId, mediaId, merchantId);
    return new BaseResponseDto(result);
  }
}
