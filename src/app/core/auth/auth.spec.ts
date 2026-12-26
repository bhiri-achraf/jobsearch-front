import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Observable, firstValueFrom } from 'rxjs';
import { roleGuard } from './auth.guards';
import { authInterceptor } from './auth.interceptor';
import { UserRole } from './auth.models';
import { AuthService } from './auth.service';

const unauthorized = { status: 401, statusText: 'Unauthorized' };

// a token that ends in some seconds (or ended, with a minus)
const token = (seconds: number, more: object = {}) =>
  `header.${btoa(JSON.stringify({ sub: '1', role: 'CANDIDATE', exp: Date.now() / 1000 + seconds, ...more }))}.signature`;

describe('login session', () => {
  let http: HttpTestingController;
  let client: HttpClient;
  let navigate: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    client = TestBed.inject(HttpClient);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  afterEach(() => http.verify());

  function logIn(accessToken: string): void {
    TestBed.inject(AuthService).login({ email: 'a@b.com', password: 'secret' }).subscribe();
    http.expectOne('/api/auth/login').flush({ accessToken, refreshToken: 'r1' });
  }

  it('adds the token to a request, but never to a login', () => {
    const old = token(60);
    logIn(old);
    client.get('/api/me/applications').subscribe();
    expect(http.expectOne('/api/me/applications').request.headers.get('Authorization')).toBe(
      `Bearer ${old}`,
    );

    client.post('/api/auth/login', {}).subscribe();
    expect(http.expectOne('/api/auth/login').request.headers.has('Authorization')).toBe(false);
  });

  it('refreshes once when several requests get a 401 together, then sends them again', () => {
    logIn(token(-60));
    const answers: unknown[] = [];
    client.get('/api/me/applications').subscribe((answer) => answers.push(answer));
    client.get('/api/me').subscribe((answer) => answers.push(answer));
    http.expectOne('/api/me/applications').flush(null, unauthorized);
    http.expectOne('/api/me').flush(null, unauthorized);

    // expectOne fails if there are two: the backend accepts a refresh token only one time
    const refresh = http.expectOne('/api/auth/refresh');
    expect(refresh.request.body).toEqual({ refreshToken: 'r1' });
    const fresh = token(60);
    refresh.flush({ accessToken: fresh, refreshToken: 'r2' });

    for (const url of ['/api/me/applications', '/api/me']) {
      const again = http.expectOne(url);
      expect(again.request.headers.get('Authorization')).toBe(`Bearer ${fresh}`);
      again.flush(url);
    }
    expect(answers).toEqual(['/api/me/applications', '/api/me']);
  });

  it('goes back to login when the refresh is refused', () => {
    logIn(token(-60));
    client.get('/api/me/applications').subscribe({ error: () => {} });
    http.expectOne('/api/me/applications').flush(null, unauthorized);
    http.expectOne('/api/auth/refresh').flush(null, unauthorized);

    expect(TestBed.inject(AuthService).hasRefreshToken()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/auth/login'], { queryParams: { returnUrl: '/' } });
  });

  it('forgets the user on logout, even if the server does not answer', () => {
    logIn(token(60));
    const auth = TestBed.inject(AuthService);
    auth.logout();
    http.expectOne('/api/auth/logout').error(new ProgressEvent('error'));
    expect(auth.isTokenValid()).toBe(false);
    expect(auth.hasRefreshToken()).toBe(false);
  });

  it('refuses a token that is broken', () => {
    logIn('not-a-token');
    expect(TestBed.inject(AuthService).isTokenValid()).toBe(false);
  });

  describe('the pages of one role', () => {
    const open = async (...roles: UserRole[]) =>
      String(
        await firstValueFrom(
          TestBed.runInInjectionContext(() =>
            roleGuard(...roles)({} as never, { url: '/employer/jobs' } as never),
          ) as Observable<unknown>,
        ),
      );

    it('open for that role, and send the others to their own home', async () => {
      logIn(token(60, { role: 'CANDIDATE' }));
      expect(await open('CANDIDATE')).toBe('true');
      expect(await open('EMPLOYER', 'ADMIN')).toBe('/candidate');
    });

    it('send a stranger to login, and remember the page', async () => {
      expect(await open('EMPLOYER')).toBe('/auth/login?returnUrl=%2Femployer%2Fjobs');
    });
  });

  it('knows a read-only demo account', () => {
    logIn(token(60, { demo: true }));
    expect(TestBed.inject(AuthService).readOnly()).toBe(true);
  });
});
