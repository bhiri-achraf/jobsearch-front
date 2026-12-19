// The public demo accounts (DemoSeeder in the backend, DEMO_ENABLED=true). Read-only on the server.
export const DEMO_PASSWORD = 'demo1234';

export const DEMO_ACCOUNTS = [
  { label: 'Candidate', email: 'candidate@demo.com', icon: 'user' },
  { label: 'Employer', email: 'employer@demo.com', icon: 'building' },
  { label: 'Admin', email: 'admin@demo.com', icon: 'shield' },
] as const;
