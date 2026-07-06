import { IsString, Matches, MaxLength } from 'class-validator';

export class CreateDomainDto {
  @IsString()
  @MaxLength(255)
  @Matches(/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i, {
    message: 'Invalid hostname format',
  })
  hostname!: string;
}