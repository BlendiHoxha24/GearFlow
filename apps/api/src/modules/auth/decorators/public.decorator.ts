import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'auth:isPublic';

/**
 * Marks a route or controller as accessible without authentication.
 * Every route requires a valid session unless it is marked with @Public().
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
