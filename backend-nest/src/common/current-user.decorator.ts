import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { CurrentPrincipal } from '../security/current-principal.interface';

export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): CurrentPrincipal | undefined => {
  const req = ctx.switchToHttp().getRequest<{ user?: CurrentPrincipal }>();
  return req.user;
});
