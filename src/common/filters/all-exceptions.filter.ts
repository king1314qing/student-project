import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { ErrorCode } from '../constants/error-codes';
import { AppError } from '../errors/app-error';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();

    if (exception instanceof AppError) {
      response.status(exception.getStatus()).json({
        success: false,
        error: exception.getResponse(),
      });
      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const exceptionResponse = exception.getResponse();
      const responseMessage =
        typeof exceptionResponse === 'string'
          ? exceptionResponse
          : (exceptionResponse as { message?: string | string[] }).message;
      const isValidationError = status === HttpStatus.BAD_REQUEST && Array.isArray(responseMessage);
      const message = isValidationError
        ? 'Request validation failed'
        : Array.isArray(responseMessage)
          ? responseMessage.join(', ')
          : responseMessage || 'Request failed';

      response.status(status).json({
        success: false,
        error: {
          code: isValidationError ? ErrorCode.ValidationError : this.codeForStatus(status),
          message,
          ...(isValidationError ? { details: responseMessage } : {}),
        },
      });
      return;
    }

    console.error(`Unhandled ${request.method} ${request.url}`, exception);
    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      success: false,
      error: {
        code: ErrorCode.InternalServerError,
        message: 'Internal server error',
      },
    });
  }

  private codeForStatus(status: number): string {
    if (status === HttpStatus.UNAUTHORIZED) return ErrorCode.AuthTokenInvalid;
    return status >= 500 ? ErrorCode.InternalServerError : 'REQUEST_FAILED';
  }
}
