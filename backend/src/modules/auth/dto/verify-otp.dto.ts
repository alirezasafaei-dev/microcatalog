import { ApiProperty } from '@nestjs/swagger';
import { IsMobilePhone, IsString, Length } from 'class-validator';

export class VerifyOtpDto {
  @ApiProperty({ example: '+15551234567' })
  @IsString()
  @IsMobilePhone(undefined, { strictMode: false })
  phone!: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @Length(6, 6)
  code!: string;
}
