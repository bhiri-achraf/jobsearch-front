import { HttpErrorResponse } from '@angular/common/http';

// The backend answers errors as a ProblemDetail: { status, detail, errors? }

export function errorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (
      error.status === 0 ||
      error.status === 502 ||
      error.status === 503 ||
      error.status === 504
    ) {
      return 'Cannot reach the server. Is the backend running?';
    }
    if (typeof error.error?.detail === 'string') {
      return error.error.detail;
    }
  }
  return 'Something went wrong. Please try again.';
}

// For a 400 "Validation failed": { errors: { email: "must not be blank", ... } }
export function fieldErrors(error: unknown): Record<string, string> {
  if (error instanceof HttpErrorResponse && error.status === 400 && error.error?.errors) {
    return error.error.errors as Record<string, string>;
  }
  return {};
}
