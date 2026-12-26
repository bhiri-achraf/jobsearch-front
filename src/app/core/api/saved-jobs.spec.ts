import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { UserRole } from '../auth/auth.models';
import { SavedJobsStore } from './saved-jobs.store';

describe('saved jobs', () => {
  let http: HttpTestingController;
  let store: SavedJobsStore;

  function start(role: UserRole): void {
    const payload = btoa(JSON.stringify({ sub: '1', role, exp: Date.now() / 1000 + 60 }));
    localStorage.setItem('jobsearch.access_token', `header.${payload}.signature`);
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    store = TestBed.inject(SavedJobsStore);
    store.load();
  }

  const answerList = () =>
    http.expectOne((r) => r.url === '/api/me/saved-jobs').flush({ items: [{ id: 5 }] });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('loads the saved jobs of a candidate only once', () => {
    start('CANDIDATE');
    answerList();
    store.load(); // http.verify() fails if this asks again
    expect(store.isSaved(5)).toBe(true);
    expect(store.isSaved(6)).toBe(false);
  });

  it('asks nothing for an employer', () => {
    start('EMPLOYER');
    expect(store.isSaved(5)).toBe(false);
  });

  it('tries again after an error', () => {
    start('CANDIDATE');
    http
      .expectOne((r) => r.url === '/api/me/saved-jobs')
      .flush(null, { status: 500, statusText: 'Error' });
    store.load();
    answerList();
    expect(store.isSaved(5)).toBe(true);
  });

  it('changes the heart only when the server says yes', () => {
    start('CANDIDATE');
    answerList();
    store.toggle(6).subscribe({ error: () => {} });
    http.expectOne('/api/me/saved-jobs/6').flush(null, { status: 403, statusText: 'Forbidden' });
    expect(store.isSaved(6)).toBe(false);

    store.toggle(5).subscribe();
    const call = http.expectOne('/api/me/saved-jobs/5');
    expect(call.request.method).toBe('DELETE');
    call.flush(null);
    expect(store.isSaved(5)).toBe(false);
  });
});
