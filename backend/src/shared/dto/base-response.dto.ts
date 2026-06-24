// path: backend/src/shared/dto/base-response.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import { ErrorCode } from '../enums/error-codes.enum';

export class ApiErrorDto {
  @ApiProperty({ enum: ErrorCode })
  code: ErrorCode;

  @ApiProperty()
  message: string;

  @ApiProperty({ required: false })
  details?: unknown;
}

export class BaseResponseDto<T> {
  constructor(data?: T, meta?: unknown) {
    this.success = true;
    this.data = data;
    this.meta = meta;
    this.timestamp = new Date().toISOString();
  }

  @ApiProperty()
  success: boolean;

  @ApiProperty({ required: false })
  data?: T;

  @ApiProperty({ type: ApiErrorDto, required: false })
  error?: ApiErrorDto;

  @ApiProperty({ required: false })
  meta?: unknown;

  @ApiProperty()
  timestamp: string;

  @ApiProperty({ required: false })
  path?: string;
}
