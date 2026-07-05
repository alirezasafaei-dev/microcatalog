import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsEnum, IsUUID } from 'class-validator';

export class BulkActionDto {
  @ApiProperty({ description: 'Product IDs to act on', type: [String] })
  @IsArray()
  @IsUUID('4', { each: true })
  ids: string[];

  @ApiProperty({
    description: 'Action to perform',
    enum: ['publish', 'archive', 'delete'],
  })
  @IsEnum(['publish', 'archive', 'delete'])
  action: 'publish' | 'archive' | 'delete';
}

export class BulkActionResultDto {
  @ApiProperty({ description: 'Number of products affected' })
  affected: number;

  @ApiProperty({ description: 'Number of products that failed' })
  failed: number;

  @ApiProperty({ description: 'Action performed' })
  action: string;

  @ApiProperty({ description: 'Error details for failed items', required: false })
  errors?: Array<{ id: string; message: string }>;
}
