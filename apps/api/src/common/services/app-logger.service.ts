import { Injectable, Logger } from '@nestjs/common';
import { RequestContextService } from './request-context.service.js';

@Injectable()
export class AppLoggerService {
  constructor(private readonly requestContext: RequestContextService) {}

  private getLogger(context?: string): Logger {
    return new Logger(context ?? 'WorkSphere');
  }

  private formatMessage(message: string): string {
    const requestId = this.requestContext.getRequestId();

    return requestId ? `[Request ID: ${requestId}] ${message}` : message;
  }

  log(message: string, context?: string): void {
    this.getLogger(context).log(this.formatMessage(message));
  }

  error(message: string, trace?: string, context?: string): void {
    this.getLogger(context).error(this.formatMessage(message), trace);
  }

  warn(message: string, context?: string): void {
    this.getLogger(context).warn(this.formatMessage(message));
  }

  debug(message: string, context?: string): void {
    this.getLogger(context).debug(this.formatMessage(message));
  }

  verbose(message: string, context?: string): void {
    this.getLogger(context).verbose(this.formatMessage(message));
  }
}
