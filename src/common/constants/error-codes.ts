export const ErrorCode = {
  AuthInvalidCredentials: 'AUTH_INVALID_CREDENTIALS',
  AuthTokenExpired: 'AUTH_TOKEN_EXPIRED',
  AuthTokenInvalid: 'AUTH_TOKEN_INVALID',
  AuthRefreshTokenRevoked: 'AUTH_REFRESH_TOKEN_REVOKED',
  AuthForbidden: 'AUTH_FORBIDDEN',
  UserEmailAlreadyExists: 'USER_EMAIL_ALREADY_EXISTS',
  StudentNotFound: 'STUDENT_NOT_FOUND',
  StudentEmailAlreadyExists: 'STUDENT_EMAIL_ALREADY_EXISTS',
  AuditLogNotFound: 'AUDIT_LOG_NOT_FOUND',
  AuditRevertUnavailable: 'AUDIT_REVERT_UNAVAILABLE',
  ValidationError: 'VALIDATION_ERROR',
  InternalServerError: 'INTERNAL_SERVER_ERROR',
} as const;

export type ErrorCodeValue = (typeof ErrorCode)[keyof typeof ErrorCode];
