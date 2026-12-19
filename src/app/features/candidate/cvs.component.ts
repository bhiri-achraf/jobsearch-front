import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { CandidateApi, PublicApi } from '../../core/api/api.service';
import { CvDocument } from '../../core/api/models';
import { errorMessage } from '../../core/auth/api-error';
import { IconComponent } from '../../shared/icon/icon.component';
import { formatBytes, saveBlob, timeAgo } from '../../shared/format';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { ModalComponent } from '../../shared/ui/modal.component';
import { ToastService } from '../../shared/ui/toasts.component';

const MAX_BYTES = 10 * 1024 * 1024; // spring.servlet.multipart.max-file-size

// /candidate/cvs — upload, pick the default, delete
@Component({
  selector: 'app-cvs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, IconComponent, EmptyStateComponent, ModalComponent],
  template: `
    <div class="flex flex-col gap-6">
      <header class="flex flex-row flex-wrap items-end justify-between gap-4">
        <div class="flex flex-col gap-1">
          <h1 class="text-2xl font-semibold tracking-tight text-stone-900">My CVs</h1>
          <p class="text-sm text-stone-500">Keep a few versions (English, French…). The default one is picked first when you apply.</p>
        </div>
        <button type="button" class="btn-dark" (click)="openUpload()">
          <app-icon name="upload" class="size-4" /> Upload a CV
        </button>
      </header>

      @if (cvs.isLoading() && !cvs.hasValue()) {
        <div class="card h-32 animate-pulse bg-stone-100/60"></div>
      } @else if (cvs.error()) {
        <p class="alert-error" role="alert">{{ error() }}</p>
      } @else if (cvs.hasValue() && cvs.value().length === 0) {
        <app-empty-state icon="file" title="No CV yet" text="Upload a PDF or Word file to start applying.">
          <button type="button" class="btn-dark" (click)="openUpload()">Upload a CV</button>
        </app-empty-state>
      } @else if (cvs.hasValue()) {
        <ul class="card divide-y divide-stone-100">
          @for (cv of cvs.value(); track cv.id) {
            <li class="flex flex-row items-center gap-4 px-5 py-4">
              <span class="flex size-10 items-center justify-center rounded-lg bg-red-50 text-red-600">
                <app-icon name="file-text" class="size-5" />
              </span>
              <div class="flex min-w-0 flex-1 flex-col">
                <span class="flex flex-row items-center gap-2 text-sm font-medium text-stone-900">
                  {{ cv.label }}
                  @if (cv.isDefault) { <span class="badge badge-brand">Default</span> }
                </span>
                <span class="truncate text-xs text-stone-500">{{ cv.originalName }} · {{ bytes(cv.sizeBytes) }} · {{ ago(cv.createdAt) }}</span>
              </div>
              <button type="button" class="icon-btn" [attr.aria-label]="'Download ' + cv.label" (click)="download(cv)">
                <app-icon name="download" class="size-4" />
              </button>
              @if (!cv.isDefault) {
                <button type="button" class="btn-ghost" (click)="makeDefault(cv)">Make default</button>
              }
              <button type="button" class="icon-btn hover:text-red-600" [attr.aria-label]="'Delete ' + cv.label" (click)="deleting.set(cv)">
                <app-icon name="trash" class="size-4" />
              </button>
            </li>
          }
        </ul>
        <p class="field-hint">Deleting a CV doesn't remove it from applications you already sent.</p>
      }
    </div>

    @if (uploading()) {
      <app-modal title="Upload a CV" (closed)="uploading.set(false)">
        <form class="flex flex-col gap-4" (ngSubmit)="upload()">
          <div class="flex flex-col gap-1.5">
            <label for="file" class="field-label">File</label>
            <input id="file" type="file" accept=".pdf,.doc,.docx" class="field-input" (change)="pick($event)" />
            <p class="field-hint">PDF or Word, 10 MB max.</p>
          </div>
          <div class="flex flex-col gap-1.5">
            <label for="label" class="field-label">Name</label>
            <input id="label" name="label" class="field-input" maxlength="100" [(ngModel)]="label" placeholder="CV English" />
          </div>
          @if (uploadError()) {
            <p class="alert-error" role="alert">{{ uploadError() }}</p>
          }
          <div class="flex flex-row justify-end gap-2">
            <button type="button" class="btn-ghost" (click)="uploading.set(false)">Cancel</button>
            <button type="submit" class="btn-dark" [disabled]="!file() || !label().trim() || busy()">
              @if (busy()) { <span class="spinner"></span> } Upload
            </button>
          </div>
        </form>
      </app-modal>
    }

    @if (deleting(); as cv) {
      <app-modal title="Delete this CV?" (closed)="deleting.set(null)">
        <p class="text-sm text-stone-600"><strong>{{ cv.label }}</strong> ({{ cv.originalName }}) will be removed from your CVs.</p>
        <div class="flex flex-row justify-end gap-2">
          <button type="button" class="btn-ghost" (click)="deleting.set(null)">Cancel</button>
          <button type="button" class="btn-danger" [disabled]="busy()" (click)="remove(cv)">Delete</button>
        </div>
      </app-modal>
    }
  `,
})
export class CvsComponent {
  private readonly api = inject(CandidateApi);
  private readonly toasts = inject(ToastService);

  protected readonly bytes = formatBytes;
  protected readonly ago = timeAgo;

  protected readonly cvs = rxResource({ stream: () => this.api.cvs() });
  protected readonly error = computed(() => errorMessage(this.cvs.error()));

  protected readonly uploading = signal(false);
  protected readonly deleting = signal<CvDocument | null>(null);
  protected readonly file = signal<File | null>(null);
  protected readonly label = signal('');
  protected readonly busy = signal(false);
  protected readonly uploadError = signal<string | null>(null);

  protected openUpload(): void {
    this.file.set(null);
    this.label.set('');
    this.uploadError.set(null);
    this.uploading.set(true);
  }

  private readonly files = inject(PublicApi);

  protected download(cv: CvDocument): void {
    this.files.download(cv.fileUrl).subscribe({
      next: (blob) => saveBlob(blob, cv.originalName),
      error: (err) => this.toasts.error(err),
    });
  }

  protected pick(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0] ?? null;
    this.uploadError.set(file && file.size > MAX_BYTES ? 'This file is bigger than 10 MB.' : null);
    this.file.set(file && file.size <= MAX_BYTES ? file : null);
    if (file && !this.label().trim()) {
      this.label.set(file.name.replace(/\.[^.]+$/, '').slice(0, 100));
    }
  }

  protected upload(): void {
    const file = this.file();
    if (!file) {
      return;
    }
    this.busy.set(true);
    this.api.uploadCv(file, this.label().trim()).subscribe({
      next: () => {
        this.busy.set(false);
        this.uploading.set(false);
        this.toasts.success('CV uploaded');
        this.cvs.reload();
      },
      error: (err) => {
        this.busy.set(false);
        this.uploadError.set(errorMessage(err));
      },
    });
  }

  protected makeDefault(cv: CvDocument): void {
    this.api.makeDefaultCv(cv.id).subscribe({
      next: () => {
        this.toasts.success(`"${cv.label}" is now your default CV`);
        this.cvs.reload();
      },
      error: (err) => this.toasts.error(err),
    });
  }

  protected remove(cv: CvDocument): void {
    this.busy.set(true);
    this.api.deleteCv(cv.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.deleting.set(null);
        this.toasts.success('CV deleted');
        this.cvs.reload();
      },
      error: (err) => {
        this.busy.set(false);
        this.toasts.error(err);
      },
    });
  }
}
