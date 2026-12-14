import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import { AsyncLocalStorage } from 'async_hooks';
import { randomUUID } from 'crypto';
import { NextFunction, Request, Response } from 'express';

export const traceStorage = new AsyncLocalStorage<{ traceId: string }>();

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function getCurrentTraceId(): string {
  return traceStorage.getStore()?.traceId ?? randomUUID();
}

@Injectable()
export class RequestTraceMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  use(req: Request, res: Response, next: NextFunction): void {
    const incoming = req.header('X-Request-Id')?.trim();
    const traceId = incoming && UUID_REGEX.test(incoming) ? incoming.toLowerCase() : randomUUID();
    const startNs = process.hrtime.bigint();

    res.setHeader('X-Request-Id', traceId);

    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
      const uri = req.originalUrl || req.url;
      if (uri !== '/actuator/health' && uri !== '/api/health') {
        this.logger.log(`[${traceId}] HTTP ${req.method} ${uri} -> ${res.statusCode} (${durationMs.toFixed(0)}ms)`);
      }
    });

    traceStorage.run({ traceId }, () => next());
  }
}
