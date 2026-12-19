import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';

function withToken(req: HttpRequest<unknown>, token: string | null): HttpRequest<unknown> {
  return token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
}

// 1. Adds "Authorization: Bearer <access token>" to every call to our API.
// 2. On a 401 (the access token is too old), gets a new one with the refresh token,
//    then sends the same request again, one time.
// 3. If the refresh fails too (logged out, 30 days passed...), goes back to login.
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  // login, register, refresh, logout: never add a token, never refresh
  if (req.url.startsWith('/api/auth/')) {
    return next(req);
  }

  return next(withToken(req, auth.accessToken())).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status !== 401) {
        return throwError(() => error);
      }
      return auth.refresh().pipe(
        catchError(() => {
          auth.clearTokens();
          router.navigate(['/auth/login'], { queryParams: { returnUrl: router.url } });
          return throwError(() => error);
        }),
        // the request again, with the new token. If it fails again, the error goes to the page.
        switchMap((newToken) => next(withToken(req, newToken))),
      );
    }),
  );
};
