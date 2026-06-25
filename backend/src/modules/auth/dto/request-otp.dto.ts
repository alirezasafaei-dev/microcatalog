import { ApiProperty } from '@nestjs/swagger';
import { IsMobilePhone, IsString } from 'class-validator';

export class RequestOtpDto {
  @ApiProperty({ example: '+15551234567' })
  @IsString()
  @IsMobilePhone(undefined, { strictMode: false })
  phone!: string;
}
