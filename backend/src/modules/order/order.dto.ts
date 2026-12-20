import { Transform, TransformFnParams } from 'class-transformer';
import { IsIn, IsInt, IsString, IsUUID, Matches, Max, Min } from 'class-validator';
import { normalizeIranianPhone } from '../auth/dto/normalize-phone';

// Preserve JSON primitive types in the presence of the app's implicit conversion.
function original({ obj, key }: TransformFnParams): unknown {
  return (obj as Record<string, unknown>)[key];
}

export class RequestOrderDto {
  @Transform(original)
  @IsUUID('4')
  productId: string;

  @Transform(original)
  @IsInt()
  @Min(1)
  @Max(99)
  quantity: number;

  @Transform((params) => normalizeIranianPhone(original(params)))
  @IsString()
  @Matches(/^\+989[0-9]{9}$/, { message: 'شماره موبایل معتبر وارد کنید.' })
  contactPhone: string;

  @Transform(original)
  @IsInt()
  @Min(1)
  @Max(999999999999999)
  expectedPriceAmount: number;

  @Transform(original)
  @IsIn(['IRR'])
  expectedPriceCurrency: string;

  @Transform(original)
  @IsUUID('4')
  idempotencyKey: string;
}

export class TrackOrderDto {
  @Transform(original)
  @Matches(/^[0-9a-f]{32}$/)
  trackingCode: string;
}

export class DecideOrderDto {
  @Transform(original)
  @IsIn(['confirmed', 'rejected'])
  status: 'confirmed' | 'rejected';
}
