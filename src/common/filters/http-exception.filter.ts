import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { CourierIntegrationException } from '../exceptions/courier-integration.exception';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: any, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let errorCode = 'INTERNAL_SERVER_ERROR';
    let message = 'An unexpected error occurred on the server';
    let details: any = null;

    if (exception instanceof CourierIntegrationException) {
      status = exception.getStatus();
      const resBody = exception.getResponse() as any;
      errorCode = resBody.errorCode;
      message = resBody.message;
      details = resBody.details;
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const responseData = exception.getResponse() as any;
      
      if (typeof responseData === 'object') {
        errorCode = responseData.error || 'HTTP_EXCEPTION';
        message = responseData.message || exception.message;
        
        if (status === HttpStatus.BAD_REQUEST && responseData.message instanceof Array) {
          errorCode = 'VALIDATION_ERROR';
          message = 'Validation failed for the requested payload';
          details = responseData.message;
        }
      } else {
        message = responseData || exception.message;
      }
    } else {
      message = exception.message || 'Internal Server Error';
    }

    this.logger.error(
      `[${request.method}] ${request.url} - Error Code: ${errorCode} - Message: ${message}`,
      exception instanceof Error ? exception.stack : JSON.stringify(exception),
    );

    response.status(status).json({
      success: false,
      errorCode,
      message,
      timestamp: new Date().toISOString(),
      path: request.url,
      ...(details ? { details } : {}),
    });
  }
}
