import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { STATUS_CODES } from 'node:http';

import { Request, Response } from 'express';

import { AppLoggerService } from '../services/app-logger.service.js';
import { RequestContextService } from '../services/request-context.service.js';

@Catch()
@Injectable()
export class HttpExceptionFilter implements ExceptionFilter {
  constructor(
    private readonly logger: AppLoggerService,
    private readonly requestContext: RequestContextService,
  ) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();

    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Internal server error';
    let error = 'Internal Server Error';

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      error =
        STATUS_CODES[statusCode] ?? exception.name.replace(/Exception$/, '');

      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (
        typeof exceptionResponse === 'object' &&
        exceptionResponse !== null
      ) {
        const exceptionMessage = exceptionResponse as {
          message?: string | string[];
          error?: string;
        };

        if (exceptionMessage.message !== undefined) {
          message = exceptionMessage.message;
        }

        if (exceptionMessage.error !== undefined) {
          error = exceptionMessage.error;
        }
      }
    }

    const requestId = this.requestContext.getRequestId();
    // Query strings may contain short-lived media grants.
    const path = /\/media\/?$/.test(request.path) ? request.path : request.url;

    const logMessage =
      `${request.method} ${path} - ${statusCode} - ` +
      `${Array.isArray(message) ? message.join(', ') : message}`;

    if (statusCode >= 500) {
      const stack = exception instanceof Error ? exception.stack : undefined;

      this.logger.error(logMessage, stack, HttpExceptionFilter.name);
    } else {
      this.logger.warn(logMessage, HttpExceptionFilter.name);
    }

    response.status(statusCode).json({
      success: false,
      statusCode,
      message,
      error,
      timestamp: new Date().toISOString(),
      path,
      requestId,
    });
  }
}
