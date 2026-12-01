import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { normalizeEmail, trimString } from './transforms.js';

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

// Note: validators run bottom-up, and only the first failing message per field is
// returned, so the most basic check (required/type) sits closest to the property.

export class RegisterDto {
  @MaxLength(320, { message: 'Email is too long' })
  @IsEmail({}, { message: 'Enter a valid email address' })
  @IsNotEmpty({ message: 'Email is required' })
  @Transform(normalizeEmail)
  email!: string;

  @Matches(/\d/, { message: 'Password must contain a number' })
  @Matches(/[A-Za-z]/, { message: 'Password must contain a letter' })
  @MaxLength(PASSWORD_MAX_LENGTH, {
    message: `Password must be at most ${PASSWORD_MAX_LENGTH} characters`,
  })
  @MinLength(PASSWORD_MIN_LENGTH, {
    message: `Password must be at least ${PASSWORD_MIN_LENGTH} characters`,
  })
  @IsString({ message: 'Password is required' })
  password!: string;

  @MaxLength(100, { message: 'First name is too long' })
  @IsNotEmpty({ message: 'First name is required' })
  @IsString({ message: 'First name is required' })
  @Transform(trimString)
  firstName!: string;

  @MaxLength(100, { message: 'Last name is too long' })
  @IsNotEmpty({ message: 'Last name is required' })
  @IsString({ message: 'Last name is required' })
  @Transform(trimString)
  lastName!: string;

  @Matches(/^\+?[0-9 ()-]{6,32}$/, { message: 'Enter a valid phone number' })
  @IsString({ message: 'Enter a valid phone number' })
  @Transform(trimString)
  @IsOptional()
  phone?: string;
}
