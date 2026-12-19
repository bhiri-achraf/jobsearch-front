import { Routes } from '@angular/router';
import { guestGuard, roleGuard } from './core/auth/auth.guards';
import { AuthLayoutComponent } from './layout/auth-layout.component';
import { ShellLayoutComponent } from './layout/shell-layout.component';

// The map of the app. Every page is lazy (its code loads the first time it opens).
//
//   /auth/login, /auth/register/candidate|employer          guestGuard
//   /jobs, /jobs/:id, /companies/:slug                         public
//   /candidate/**  applications, saved, profile, cvs           roleGuard('CANDIDATE')
//   /candidate/applications/:id, /candidate/attempts/:id, /candidate/interviews
//   /employer/**   dashboard, jobs…, applications/:id, assessments…, interviews, company   roleGuard('EMPLOYER')
//   /admin/**      overview, companies, users, catalog       roleGuard('ADMIN')
//   /notifications                                           any logged-in user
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
            path: 'applications/:id',
            title: 'Application · Jobsearch',
            loadComponent: () => import('./features/candidate/application-detail.component').then((m) => m.ApplicationDetailComponent),
          },
          {
            path: 'attempts/:id',
            title: 'Test · Jobsearch',
            loadComponent: () => import('./features/candidate/attempt.component').then((m) => m.AttemptComponent),
          },
          {
            path: 'interviews',
            title: 'Interviews · Jobsearch',
            loadComponent: () => import('./features/common/interviews.component').then((m) => m.InterviewsComponent),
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
            path: 'dashboard',
            title: 'Dashboard · Jobsearch',
            loadComponent: () => import('./features/employer/dashboard.component').then((m) => m.DashboardComponent),
          },
          {
            path: 'applications/:id',
            title: 'Application · Jobsearch',
            loadComponent: () => import('./features/employer/application-detail.component').then((m) => m.EmployerApplicationComponent),
          },
          {
            path: 'assessments',
            title: 'Tests · Jobsearch',
            loadComponent: () => import('./features/employer/assessments.component').then((m) => m.AssessmentsComponent),
          },
          {
            path: 'assessments/new',
            title: 'New test · Jobsearch',
            loadComponent: () => import('./features/employer/assessment-form.component').then((m) => m.AssessmentFormComponent),
          },
          {
            path: 'assessments/:id',
            title: 'Edit test · Jobsearch',
            loadComponent: () => import('./features/employer/assessment-form.component').then((m) => m.AssessmentFormComponent),
          },
          {
            path: 'interviews',
            title: 'Interviews · Jobsearch',
            loadComponent: () => import('./features/common/interviews.component').then((m) => m.InterviewsComponent),
          },
          {
            path: 'company',
            title: 'Company · Jobsearch',
            loadComponent: () => import('./features/employer/company.component').then((m) => m.CompanyComponent),
          },
          { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
        ],
      },
      {
        path: 'admin',
        canActivate: [roleGuard('ADMIN')],
        children: [
          {
            path: 'overview',
            title: 'Platform · Jobsearch',
            loadComponent: () => import('./features/admin/overview.component').then((m) => m.AdminOverviewComponent),
          },
          {
            path: 'companies',
            title: 'Companies · Jobsearch',
            loadComponent: () => import('./features/admin/companies.component').then((m) => m.AdminCompaniesComponent),
          },
          {
            path: 'users',
            title: 'Users · Jobsearch',
            loadComponent: () => import('./features/admin/users.component').then((m) => m.AdminUsersComponent),
          },
          {
            path: 'catalog',
            title: 'Catalog · Jobsearch',
            loadComponent: () => import('./features/admin/catalog.component').then((m) => m.AdminCatalogComponent),
          },
          { path: '', pathMatch: 'full', redirectTo: 'overview' },
        ],
      },
      {
        path: 'notifications',
        title: 'Notifications · Jobsearch',
        canActivate: [roleGuard('CANDIDATE', 'EMPLOYER', 'ADMIN')],
        loadComponent: () => import('./features/common/notifications.component').then((m) => m.NotificationsComponent),
      },
      { path: '', pathMatch: 'full', redirectTo: 'jobs' },
    ],
  },
  { path: '**', redirectTo: 'jobs' },
];
