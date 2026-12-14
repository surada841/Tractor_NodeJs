import { HttpException, HttpStatus } from '@nestjs/common';

export class ApiException extends HttpException {
  public readonly code: string;

  constructor(status: HttpStatus, code: string, message: string) {
    super(message, status);
    this.code = code;
  }

  static notFound(message: string): ApiException {
    return new ApiException(HttpStatus.NOT_FOUND, 'NOT_FOUND', message);
  }

  static conflict(message: string): ApiException {
    return new ApiException(HttpStatus.CONFLICT, 'CONFLICT', message);
  }

  static forbidden(code: string, message: string): ApiException {
    return new ApiException(HttpStatus.FORBIDDEN, code, message);
  }

  static unprocessable(message: string): ApiException {
    return new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, 'VALIDATION_ERROR', message);
  }

  static badRequest(message: string): ApiException {
    return new ApiException(HttpStatus.BAD_REQUEST, 'BAD_REQUEST', message);
  }

  static unauthorized(message: string): ApiException {
    return new ApiException(HttpStatus.UNAUTHORIZED, 'UNAUTHORIZED', message);
  }
}
