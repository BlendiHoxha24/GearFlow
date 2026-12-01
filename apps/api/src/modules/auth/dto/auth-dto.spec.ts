import { BadRequestException, type ArgumentMetadata } from '@nestjs/common';
import { createValidationPipe } from '../../../common/pipes/validation.pipe.js';
import { LoginDto } from './login.dto.js';
import { RegisterDto } from './register.dto.js';

const pipe = createValidationPipe();
const meta = (metatype: ArgumentMetadata['metatype']): ArgumentMetadata => ({
  type: 'body',
  metatype,
});

async function errorsFor(
  metatype: ArgumentMetadata['metatype'],
  body: unknown,
): Promise<Record<string, string[]>> {
  try {
    await pipe.transform(body, meta(metatype));
  } catch (error) {
    if (error instanceof BadRequestException) {
      return (error.getResponse() as { errors: Record<string, string[]> })
        .errors;
    }
    throw error;
  }
  return {};
}

const validRegistration = {
  email: '  Ada@Example.COM ',
  password: 'analytical1',
  firstName: ' Ada ',
  lastName: 'Lovelace',
};

describe('RegisterDto', () => {
  it('accepts a valid payload and normalises email and names', async () => {
    const dto = (await pipe.transform(
      validRegistration,
      meta(RegisterDto),
    )) as RegisterDto;

    expect(dto).toBeInstanceOf(RegisterDto);
    expect(dto.email).toBe('ada@example.com');
    expect(dto.firstName).toBe('Ada');
  });

  it('returns one clear message per invalid field', async () => {
    const errors = await errorsFor(RegisterDto, {
      email: 'not-an-email',
      password: 'short',
      firstName: '   ',
    });

    expect(errors).toEqual({
      email: ['Enter a valid email address'],
      password: ['Password must be at least 8 characters'],
      firstName: ['First name is required'],
      lastName: ['Last name is required'],
    });
  });

  it('enforces password composition', async () => {
    expect(
      (await errorsFor(RegisterDto, { ...validRegistration, password: 'abcdefgh' }))
        .password,
    ).toEqual(['Password must contain a number']);
    expect(
      (await errorsFor(RegisterDto, { ...validRegistration, password: '12345678' }))
        .password,
    ).toEqual(['Password must contain a letter']);
  });

  it('rejects attempts to set the role or other unknown fields', async () => {
    const errors = await errorsFor(RegisterDto, {
      ...validRegistration,
      role: 'ADMIN',
    });

    expect(errors.role).toEqual(['property role should not exist']);
  });
});

describe('LoginDto', () => {
  it('requires email and password', async () => {
    expect(await errorsFor(LoginDto, {})).toEqual({
      email: ['Email is required'],
      password: ['Password is required'],
    });
  });

  it('normalises the email', async () => {
    const dto = (await pipe.transform(
      { email: ' ADA@example.com', password: 'x' },
      meta(LoginDto),
    )) as LoginDto;
    expect(dto.email).toBe('ada@example.com');
  });
});
