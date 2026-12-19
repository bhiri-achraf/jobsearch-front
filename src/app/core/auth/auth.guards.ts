import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Observable, catchError, map, of } from 'rxjs';
import { UserRole } from './auth.models';
import { AuthService, homeFor } from './auth.service';

// true if the access token is valid, or if a refresh gets a new one
function ensureSession(auth: AuthService): Observable<boolean> {
  if (auth.isTokenValid()) {
    return of(true);
  }
  if (!auth.hasRefreshToken()) {
    return of(false);
  }
  // the access token is too old (the tab was closed for a while): try to get a new one
  return auth.refresh().pipe(
    map(() => true),
    catchError(() => {
      auth.clearTokens();
      return of(false);
    }),
  );
}

// Pages for one role: /candidate/** for CANDIDATE, /employer/** for EMPLOYER...
// Not logged in -> login (and back here after). Wrong role -> that user's own home.
// Only to hide pages: the backend's @PreAuthorize is the real check.
export function roleGuard(...roles: UserRole[]): CanActivateFn {
  return (_route, state) => {
    const auth = inject(AuthService);
    const router = inject(Router);
    return ensureSession(auth).pipe(
      map((ok) => {
        if (!ok) {
          return router.createUrlTree(['/auth/login'], { queryParams: { returnUrl: state.url } });
        }
        const role = auth.role();
        return role && roles.includes(role) ? true : router.createUrlTree([homeFor(role)]);
      }),
    );
  };
}

// login / register: someone already logged in goes to their home
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isTokenValid() ? inject(Router).createUrlTree([homeFor(auth.role())]) : true;
};
