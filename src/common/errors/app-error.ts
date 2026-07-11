import { HttpException, HttpStatus } from '@nestjs/common';
import { ErrorCodeValue } from '../constants/error-codes';

export class AppError extends HttpException {
  constructor(
    readonly code: ErrorCodeValue,
    message: string,
    status: HttpStatus = HttpStatus.BAD_REQUEST,
  ) {
    super({ code, message }, status);
  }
}
