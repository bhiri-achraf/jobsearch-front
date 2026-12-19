// The same shapes as the Java records of the jobsearch backend (auth/dto, user/dto)

export interface LoginRequest {
  email: string;
  password: string;
}

// POST /api/auth/register/candidate
export interface RegisterCandidateRequest {
  email: string;
  password: string;
  fullName: string;
}

// POST /api/auth/register/employer: creates the user, the company and the OWNER membership
export interface RegisterEmployerRequest {
  email: string;
  password: string;
  companyName: string;
}

export interface TokenResponse {
  accessToken: string;
  refreshToken: string;
}

export type UserRole = 'CANDIDATE' | 'EMPLOYER' | 'ADMIN';

// GET /api/me and the answer of both register calls
export interface UserResponse {
  id: number;
  email: string;
  role: UserRole;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

// What JwtService puts inside the access token
export interface TokenPayload {
  sub: string; // the user id
  role: UserRole;
  demo?: boolean; // a public demo account: the backend refuses its writes
  iat: number;
  exp: number;
}
