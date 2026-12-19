import { Routes } from '@angular/router';
import { guestGuard, roleGuard } from './core/auth/auth.guards';
import { AuthLayoutComponent } from './layout/auth-layout.component';
import { ShellLayoutComponent } from './layout/shell-layout.component';

// The map of the app. Every page is lazy (its code loads the first time it opens).
//
//   /auth/login, /auth/register/candidate|employer          guestGuard
//   /jobs, /jobs/:id, /companies/:slug                         public
//   /candidate/**  applications, saved, profile, cvs           roleGuard('CANDIDATE')
//   /employer/**   jobs, jobs/new, jobs/:id/edit|applicants, company   roleGuard('EMPLOYER')
export const routes: Routes = [
  {
    path: 'auth',
    component: AuthLayoutComponent,
    canActivate: [guestGuard],
    children: [
      {
        path: 'login',
        title: 'Sign in · Jobsearch',
        loadComponent: () => import('./features/auth/login.component').then((m) => m.LoginComponent),
      },
      {
        path: 'register/candidate',
        title: 'Create an account · Jobsearch',
        data: { kind: 'candidate' },
        loadComponent: () => import('./features/auth/register.component').then((m) => m.RegisterComponent),
      },
      {
        path: 'register/employer',
        title: 'Hire on Jobsearch',
        data: { kind: 'employer' },
        loadComponent: () => import('./features/auth/register.component').then((m) => m.RegisterComponent),
      },
      { path: 'register', pathMatch: 'full', redirectTo: 'register/candidate' },
      { path: '', pathMatch: 'full', redirectTo: 'login' },
    ],
  },
  {
    path: '',
    component: ShellLayoutComponent,
    children: [
      {
        path: 'jobs',
        title: 'Jobs · Jobsearch',
        loadComponent: () => import('./features/jobs/job-search.component').then((m) => m.JobSearchComponent),
      },
      {
        path: 'jobs/:id',
        title: 'Job · Jobsearch',
        loadComponent: () => import('./features/jobs/job-detail.component').then((m) => m.JobDetailComponent),
      },
      {
        path: 'companies/:slug',
        title: 'Company · Jobsearch',
        loadComponent: () => import('./features/companies/company-page.component').then((m) => m.CompanyPageComponent),
      },
      {
        path: 'candidate',
        canActivate: [roleGuard('CANDIDATE')],
        children: [
          {
            path: 'applications',
            title: 'My applications · Jobsearch',
            loadComponent: () => import('./features/candidate/applications.component').then((m) => m.ApplicationsComponent),
          },
          {
            path: 'saved',
            title: 'Saved jobs · Jobsearch',
            loadComponent: () => import('./features/candidate/saved-jobs.component').then((m) => m.SavedJobsComponent),
          },
          {
            path: 'profile',
            title: 'My profile · Jobsearch',
            loadComponent: () => import('./features/candidate/profile.component').then((m) => m.ProfileComponent),
          },
          {
            path: 'cvs',
            title: 'My CVs · Jobsearch',
            loadComponent: () => import('./features/candidate/cvs.component').then((m) => m.CvsComponent),
          },
          { path: '', pathMatch: 'full', redirectTo: 'applications' },
        ],
      },
      {
        path: 'employer',
        canActivate: [roleGuard('EMPLOYER')],
        children: [
          {
            path: 'jobs',
            title: 'Jobs · Jobsearch',
            loadComponent: () => import('./features/employer/my-jobs.component').then((m) => m.MyJobsComponent),
          },
          {
            path: 'jobs/new',
            title: 'New job · Jobsearch',
            loadComponent: () => import('./features/employer/job-form.component').then((m) => m.JobFormComponent),
          },
          {
            path: 'jobs/:id/edit',
            title: 'Edit job · Jobsearch',
            loadComponent: () => import('./features/employer/job-form.component').then((m) => m.JobFormComponent),
          },
          {
            path: 'jobs/:id/applicants',
            title: 'Applicants · Jobsearch',
            loadComponent: () => import('./features/employer/applicants.component').then((m) => m.ApplicantsComponent),
          },
          {
            path: 'company',
            title: 'Company · Jobsearch',
            loadComponent: () => import('./features/employer/company.component').then((m) => m.CompanyComponent),
          },
          { path: '', pathMatch: 'full', redirectTo: 'jobs' },
        ],
      },
      { path: '', pathMatch: 'full', redirectTo: 'jobs' },
    ],
  },
  { path: '**', redirectTo: 'jobs' },
];
