import { IsIn } from 'class-validator';

export class UpdateMerchantStatusDto {
  @IsIn(['active', 'suspended'])
  status!: 'active' | 'suspended';
}