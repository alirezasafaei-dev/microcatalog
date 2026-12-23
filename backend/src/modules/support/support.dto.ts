import { Transform, TransformFnParams } from 'class-transformer';
import { IsIn, IsString, Length, Matches, NotContains } from 'class-validator';

function text({ obj, key }: TransformFnParams): unknown {
  const value = (obj as Record<string, unknown>)[key];
  return typeof value === 'string' ? value.trim() : value;
}

export class ReadSupportDto {
  @Transform(text)
  @IsString()
  @Matches(/^[a-f0-9]{32}$/)
  receipt: string;
}

export class WriteSupportDto extends ReadSupportDto {
  @Transform(text)
  @IsIn(['login', 'catalog', 'orders', 'privacy', 'other'])
  topic: string;

  @Transform(text)
  @IsString()
  @Length(10, 1000)
  @NotContains('@')
  @NotContains(String.fromCharCode(0))
  @Matches(/^(?![\s\S]*(?:[0-9۰-۹٠-٩][\s-]*){6})(?![\s\S]*[a-zA-Z0-9]{24})[\s\S]+$/u, {
    message: 'اطلاعات تماس، رمز و کدها را از پیام حذف کنید.',
  })
  question: string;
}

export class AnswerSupportDto {
  @Transform(text)
  @IsString()
  @Length(3, 1500)
  @NotContains(String.fromCharCode(0))
  reply: string;
}
