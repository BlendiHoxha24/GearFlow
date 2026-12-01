import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { PublicUser } from '../../users/user.types.js';
import type { AuthenticatedRequest } from '../auth.types.js';

/** Injects the signed-in user on @Public() routes, or undefined for anonymous visitors. */
export const OptionalUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): PublicUser | undefined =>
    ctx.switchToHttp().getRequest<AuthenticatedRequest>().user,
);
