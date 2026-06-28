// path: backend/src/shared/utils/logger.util.ts
import { Logger } from '@nestjs/common';
import { Request } from 'express';

export class CorrelationLogger extends Logger {
  constructor(context?: string, _isProduction = false) {
    super(context || 'CorrelationLogger', {
      timestamp: true,
    });
  }

  logWithCorrelation(message: string, req?: Request, context?: string): void {
    const correlationId = req?.correlationId || 'N/A';
    const formattedMessage = `[${correlationId}] ${message}`;
    this.log(formattedMessage, context);
  }

  errorWithCorrelation(message: string, req?: Request, context?: string, trace?: string): void {
    const correlationId = req?.correlationId || 'N/A';
    const formattedMessage = `[${correlationId}] ${message}`;
    this.error(formattedMessage, trace, context);
  }

  warnWithCorrelation(message: string, req?: Request, context?: string): void {
    const correlationId = req?.correlationId || 'N/A';
    const formattedMessage = `[${correlationId}] ${message}`;
    this.warn(formattedMessage, context);
  }

  debugWithCorrelation(message: string, req?: Request, context?: string): void {
    const correlationId = req?.correlationId || 'N/A';
    const formattedMessage = `[${correlationId}] ${message}`;
    this.debug(formattedMessage, context);
  }
}
