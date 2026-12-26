import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ToastService } from '../../shared/ui/toasts.component';
import { AttemptComponent } from './attempt.component';

const URL = '/api/me/attempts/1';

// The candidate's PC says 10:00, but the server says 10:05. The test ends at 10:07 on the server.
const ATTEMPT = {
  id: 1,
  applicationId: 2,
  title: 'Java test',
  instructions: null,
  status: 'IN_PROGRESS',
  deadlineAt: '2026-03-10T10:07:00Z',
  serverNow: '2026-03-10T10:05:00Z',
  questions: [
    {
      id: 11,
      type: 'MULTIPLE_CHOICE',
      prompt: 'Which are Java keywords?',
      points: 2,
      options: [
        { id: 1, label: 'final' },
        { id: 2, label: 'let' },
      ],
      selectedOptionIds: [1],
      textAnswer: null,
      starterCode: null,
    },
    {
      id: 12,
      type: 'TEXT',
      prompt: 'What is a record?',
      points: 3,
      options: [],
      selectedOptionIds: [],
      textAnswer: null,
      starterCode: null,
    },
  ],
};

describe('taking a test', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<AttemptComponent>;

  async function wait(milliseconds: number): Promise<void> {
    await vi.advanceTimersByTimeAsync(milliseconds);
    fixture.detectChanges();
  }

  const page = () => fixture.nativeElement as HTMLElement;
  const clock = () => page().querySelector('[role=timer]')!.textContent!.trim();

  beforeEach(async () => {
    localStorage.clear();
    vi.useFakeTimers({ now: new Date('2026-03-10T10:00:00Z') });
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AttemptComponent);
    fixture.componentRef.setInput('id', '1');
    fixture.detectChanges();
    http.expectOne(URL).flush(ATTEMPT);
    await wait(500);
  });

  afterEach(() => {
    fixture.destroy();
    http.verify();
    vi.useRealTimers();
  });

  it("counts down with the server's clock, not the PC's", async () => {
    expect(clock()).toBe('2:00');
    await wait(61_000);
    expect(clock()).toBe('0:59');
  });

  it('shows the answers that were already saved', () => {
    expect(page().textContent).toContain('1 of 2 answered');
    expect(page().querySelectorAll<HTMLInputElement>('input')[0].checked).toBe(true);
  });

  it('saves a choice at once, with the ones picked before', () => {
    page().querySelectorAll<HTMLInputElement>('input')[1].click();
    const save = http.expectOne(`${URL}/answers/11`);
    expect(save.request.body).toEqual({ optionIds: [1, 2] });
    save.flush(null);
  });

  it('saves a text once, a moment after typing stops', async () => {
    const box = page().querySelector('textarea')!;
    for (const text of ['A', 'A data class']) {
      box.value = text;
      box.dispatchEvent(new Event('input'));
      await wait(500);
    }
    http.expectNone(`${URL}/answers/12`);
    await wait(1200);
    const save = http.expectOne(`${URL}/answers/12`);
    expect(save.request.body).toEqual({ textAnswer: 'A data class' });
    save.flush(null);
  });

  it('submits by itself when the time is up, and only once', async () => {
    await wait(121_000);
    http.expectOne(`${URL}/submit`).flush(null, { status: 500, statusText: 'Error' });
    await wait(5_000);
    http.match(URL).forEach((call) => call.flush(ATTEMPT)); // the page loads the test again
    await wait(5_000);
    http.expectNone(`${URL}/submit`);
  });

  it('sends the last words before it submits', async () => {
    await wait(118_900);
    const box = page().querySelector('textarea')!;
    box.value = 'Almost late';
    box.dispatchEvent(new Event('input'));
    await wait(700); // the time is up, but the text was still waiting to be saved
    const save = http.expectOne(`${URL}/answers/12`);
    expect(save.request.body).toEqual({ textAnswer: 'Almost late' });
    http.expectNone(`${URL}/submit`);
    save.flush(null);
    await wait(1_000);
    http.expectOne(`${URL}/submit`).flush(ATTEMPT);
    http.match(URL).forEach((call) => call.flush({ ...ATTEMPT, status: 'SUBMITTED' }));
  });

  describe('on a slow or broken connection', () => {
    const type = (text: string) => {
      const box = page().querySelector('textarea')!;
      box.value = text;
      box.dispatchEvent(new Event('input'));
    };
    const clickSubmit = async () => {
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      [...page().querySelectorAll('button')]
        .find((button) => button.textContent!.trim() === 'Submit the test')!
        .click();
      await wait(0);
    };
    const failed = { status: 503, statusText: 'Down' };
    const lastToast = () => TestBed.inject(ToastService).toasts().at(-1)!.text;

    it('waits for a slow save, and only then submits', async () => {
      type('My answer');
      await clickSubmit();
      const save = http.expectOne(`${URL}/answers/12`);
      await wait(5_000);
      http.expectNone(`${URL}/submit`);
      expect(page().querySelector('textarea')!.disabled).toBe(true); // nothing new meanwhile

      save.flush(null);
      await wait(0);
      http.expectOne(`${URL}/submit`).flush(ATTEMPT);
      await wait(0);
      http.expectOne(URL).flush({ ...ATTEMPT, status: 'SUBMITTED' });
    });

    it('does not submit when an answer cannot be saved, and tries it again the next time', async () => {
      type('My answer');
      await clickSubmit();
      http.expectOne(`${URL}/answers/12`).flush(null, failed);
      await wait(0);
      http.expectNone(`${URL}/submit`);
      expect(lastToast()).toContain('Not submitted');
      expect(page().querySelector('textarea')!.disabled).toBe(false);

      await clickSubmit();
      const again = http.expectOne(`${URL}/answers/12`);
      expect(again.request.body).toEqual({ textAnswer: 'My answer' });
      again.flush(null);
      await wait(0);
      http.expectOne(`${URL}/submit`);
    });

    it('does not wait forever', async () => {
      type('My answer');
      await clickSubmit();
      http.expectOne(`${URL}/answers/12`); // the server never answers
      await wait(10_000);
      http.expectNone(`${URL}/submit`);
      expect(lastToast()).toContain('Not submitted');
    });

    it('submits what is saved when the time is up, even if the last answer fails', async () => {
      await wait(118_900);
      type('Almost late');
      await wait(700);
      http.expectOne(`${URL}/answers/12`).flush(null, failed);
      await wait(0);
      http.expectOne(`${URL}/submit`);
    });
  });
});
