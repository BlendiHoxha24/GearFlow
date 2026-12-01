import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { PASSWORD_MAX_LENGTH } from './register.dto.js';
import { normalizeEmail } from './transforms.js';

// Validators run bottom-up; the first failing message per field is returned.

export class LoginDto {
  @MaxLength(320, { message: 'Email is too long' })
  @IsEmail({}, { message: 'Enter a valid email address' })
  @IsNotEmpty({ message: 'Email is required' })
  @Transform(normalizeEmail)
  email!: string;

  @MaxLength(PASSWORD_MAX_LENGTH, { message: 'Password is too long' })
  @IsNotEmpty({ message: 'Password is required' })
  @IsString({ message: 'Password is required' })
  password!: string;
}
