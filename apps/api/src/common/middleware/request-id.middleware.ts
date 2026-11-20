import { Injectable, NestMiddleware } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { NextFunction, Request, Response } from 'express';
import { RequestContextService } from '../services/request-context.service.js';

@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  constructor(private readonly requestContext: RequestContextService) {}
  use(request: Request, response: Response, next: NextFunction): void {
    const requestId = randomUUID();

    request.headers['x-request-id'] = requestId;
    response.setHeader('X-Request-ID', requestId);

    this.requestContext.run(requestId, () => next());
  }
}
