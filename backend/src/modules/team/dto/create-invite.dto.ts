import { IsIn, IsString, Matches } from 'class-validator';

export class CreateInviteDto {
  @IsString()
  @Matches(/^\+[1-9]\d{7,14}$/, { message: 'Phone must be in E.164 format' })
  phone!: string;

  @IsIn(['editor', 'viewer'])
  role!: 'editor' | 'viewer';
}