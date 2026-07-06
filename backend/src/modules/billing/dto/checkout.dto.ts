import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString } from 'class-validator';

export class CheckoutDto {
  @ApiProperty({ example: 'basic', enum: ['basic', 'pro'] })
  @IsString()
  @IsIn(['basic', 'pro'])
  planCode!: string;

  @ApiProperty({ required: false, enum: ['MOCK', 'ZARINPAL'] })
  @IsOptional()
  @IsString()
  provider?: string;
}