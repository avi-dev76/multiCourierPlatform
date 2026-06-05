export enum ErrorCode {
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  UNSUPPORTED_COURIER = 'UNSUPPORTED_COURIER',
  UNAUTHORIZED_COURIER = 'UNAUTHORIZED_COURIER',
  COURIER_SERVICEABILITY_ERROR = 'COURIER_SERVICEABILITY_ERROR',
  COURIER_INTEGRATION_ERROR = 'COURIER_INTEGRATION_ERROR',
  COURIER_RATE_LIMIT = 'COURIER_RATE_LIMIT',
  NOT_FOUND = 'NOT_FOUND',
  ORDER_ALREADY_EXISTS = 'ORDER_ALREADY_EXISTS',
  INTERNAL_SERVER_ERROR = 'INTERNAL_SERVER_ERROR'
}

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly errorCode: ErrorCode;
  public readonly details?: any;

  constructor(message: string, statusCode: number, errorCode: ErrorCode, details?: any) {
    super(message);
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.details = details;
    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: any) {
    super(message, 400, ErrorCode.VALIDATION_ERROR, details);
  }
}

export class UnsupportedCourierError extends AppError {
  constructor(message: string, details?: any) {
    super(message, 400, ErrorCode.UNSUPPORTED_COURIER, details);
  }
}

export class ServiceabilityError extends AppError {
  constructor(message: string, details?: any) {
    super(message, 400, ErrorCode.COURIER_SERVICEABILITY_ERROR, details);
  }
}

export class ConflictError extends AppError {
  constructor(message: string, details?: any) {
    super(message, 409, ErrorCode.ORDER_ALREADY_EXISTS, details);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string) {
    super(message, 404, ErrorCode.NOT_FOUND);
  }
}

export class CourierIntegrationError extends AppError {
  constructor(message: string, details?: any, statusCode: number = 502) {
    super(message, statusCode, ErrorCode.COURIER_INTEGRATION_ERROR, details);
  }
}
