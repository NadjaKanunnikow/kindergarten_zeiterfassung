/** An expected error with a German message for the user and an HTTP status for the route. */
export class ServiceError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ServiceError';
    this.status = status;
  }
}

/** 400: the input is invalid. */
export function badRequest(message: string): ServiceError {
  return new ServiceError(400, message);
}

/** 403: the user is not allowed to do this. */
export function forbidden(message = 'Dafür hast du keine Berechtigung.'): ServiceError {
  return new ServiceError(403, message);
}

/** 404: the requested data does not exist. */
export function notFound(message = 'Nicht gefunden.'): ServiceError {
  return new ServiceError(404, message);
}
