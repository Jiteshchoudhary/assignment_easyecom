import { HttpException, HttpStatus } from '@nestjs/common';

export class CourierIntegrationException extends HttpException {
  constructor(
    public readonly errorCode: string,
    message: string,
    status: HttpStatus = HttpStatus.BAD_REQUEST,
    public readonly details?: any,
  ) {
    super(
      {
        success: false,
        errorCode,
        message,
        details,
      },
      status,
    );
  }
}
