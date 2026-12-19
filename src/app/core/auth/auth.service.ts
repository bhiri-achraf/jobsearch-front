import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, finalize, map, shareReplay, tap, throwError } from 'rxjs';
import {
  LoginRequest,
  RegisterCandidateRequest,
  RegisterEmployerRequest,
  TokenPayload,
  TokenResponse,
  UserResponse,
  UserRole,
} from './auth.models';

const ACCESS_TOKEN_KEY = 'jobsearch.access_token';
const REFRESH_TOKEN_KEY = 'jobsearch.refresh_token';

// where each role lands after login (and when it opens a page it can't use).
export function homeFor(role: UserRole | null | undefined): string {
  switch (role) {
    case 'EMPLOYER':
      return '/employer';
    case 'CANDIDATE':
      return '/candidate';
    case 'ADMIN':
      return '/admin';
    default:
      return '/jobs';
  }
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);

  private readonly token = signal<string | null>(localStorage.getItem(ACCESS_TOKEN_KEY));

  // the refresh that is running now, shared by every request that waits for it
  private refreshing$: Observable<string> | null = null;

  readonly accessToken = this.token.asReadonly();

  // the logged-in user (GET /api/me)
  private readonly currentUser = signal<UserResponse | null>(null);
  readonly user = this.currentUser.asReadonly();

  // read from the token itself: available at once, no HTTP call
  readonly payload = computed(() => readPayload(this.token()));
  readonly role = computed(() => this.payload()?.role ?? null);
  readonly loggedIn = computed(() => this.payload() !== null);
  // a demo account (its password is on the login page): the backend refuses its writes
  readonly readOnly = computed(() => this.payload()?.demo === true);

  login(request: LoginRequest): Observable<TokenResponse> {
    return this.http
      .post<TokenResponse>('/api/auth/login', request)
      .pipe(tap((tokens) => this.saveTokens(tokens)));
  }

  // the backend answers 201 + the user, NOT tokens: log in right after
  registerCandidate(request: RegisterCandidateRequest): Observable<UserResponse> {
    return this.http.post<UserResponse>('/api/auth/register/candidate', request);
  }

  registerEmployer(request: RegisterEmployerRequest): Observable<UserResponse> {
    return this.http.post<UserResponse>('/api/auth/register/employer', request);
  }

  me(): Observable<UserResponse> {
    return this.http.get<UserResponse>('/api/me').pipe(tap((user) => this.currentUser.set(user)));
  }

  // The backend accepts each refresh token only ONE time (it rotates them).
  // If 3 requests get a 401 together, they must share the same refresh call.
  refresh(): Observable<string> {
    const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
    if (!refreshToken) {
      return throwError(() => new Error('No refresh token'));
    }
    if (!this.refreshing$) {
      this.refreshing$ = this.http.post<TokenResponse>('/api/auth/refresh', { refreshToken }).pipe(
        tap((tokens) => this.saveTokens(tokens)),
        map((tokens) => tokens.accessToken),
        finalize(() => (this.refreshing$ = null)),
        shareReplay(1),
      );
    }
    return this.refreshing$;
  }

  hasRefreshToken(): boolean {
    return localStorage.getItem(REFRESH_TOKEN_KEY) !== null;
  }

  logout(): void {
    const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
    this.clearTokens();
    if (refreshToken) {
      this.http.post('/api/auth/logout', { refreshToken }).subscribe({ error: () => {} });
    }
  }

  // only to hide pages: the backend checks the token for real
  isTokenValid(): boolean {
    const payload = this.payload();
    return payload !== null && payload.exp * 1000 > Date.now();
  }

  clearTokens(): void {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    this.token.set(null);
    this.currentUser.set(null);
  }

  private saveTokens(tokens: TokenResponse): void {
    localStorage.setItem(ACCESS_TOKEN_KEY, tokens.accessToken);
    localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken);
    this.token.set(tokens.accessToken);
  }
}

// A JWT is "header.payload.signature". The payload is base64url JSON: anyone can read it.
function readPayload(token: string | null): TokenPayload | null {
  if (!token) {
    return null;
  }
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(base64)) as TokenPayload;
  } catch {
    return null;
  }
}
