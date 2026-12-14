import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ExceptionFilter,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { ApiException } from './api.exception';
import { getCurrentTraceId } from './request-trace.middleware';

@Catch()
export class ProblemDetailExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemDetailExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const req = ctx.getRequest<Request>();
    const res = ctx.getResponse<Response>();
    const traceId = getCurrentTraceId();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_ERROR';
    let detail = 'An unexpected error occurred.';

    if (exception instanceof ApiException) {
      status = exception.getStatus();
      code = exception.code;
      detail = exception.message;
      this.logger.warn(
        `API error ${status} on ${req.method} ${req.originalUrl}: ${code} (${detail})`,
      );
    } else if (exception instanceof BadRequestException) {
      const body = exception.getResponse() as { message?: string | string[] };
      if (Array.isArray(body?.message)) {
        status = HttpStatus.UNPROCESSABLE_ENTITY;
        code = 'VALIDATION_ERROR';
        detail = body.message.join('; ');
      } else {
        status = HttpStatus.BAD_REQUEST;
        code = 'BAD_REQUEST';
        detail = typeof body?.message === 'string' ? body.message : exception.message;
      }
      this.logger.warn(`Validation/BadRequest on ${req.method} ${req.originalUrl}: ${detail}`);
    } else if (exception instanceof UnauthorizedException) {
      status = HttpStatus.UNAUTHORIZED;
      code = 'UNAUTHORIZED';
      detail = 'Authentication required.';
    } else if (exception instanceof ForbiddenException) {
      status = HttpStatus.FORBIDDEN;
      code = 'FORBIDDEN';
      detail = 'Access denied';
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      code = HttpStatus[status] || 'HTTP_ERROR';
      detail = exception.message;
    } else if (exception instanceof Error) {
      this.logger.error(
        `Unhandled exception on ${req.method} ${req.originalUrl}: ${exception.message}`,
        exception.stack,
      );
    } else {
      this.logger.error(`Unhandled unknown exception on ${req.method} ${req.originalUrl}`);
    }

    res.status(status).json({
      type: 'about:blank',
      title: code,
      status,
      detail,
      instance: req.originalUrl,
      code,
      traceId,
      timestamp: new Date().toISOString(),
    });
  }
}
