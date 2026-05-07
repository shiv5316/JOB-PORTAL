export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  role: 'JobSeeker' | 'Recruiter';
}

export interface TokenResponse {
  success: boolean;
  data: {
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
  };
}

export interface DecodedToken {
  userId: string;
  email: string;
  role: UserRole;
  companyId?: string;
  exp: number;
}

export type UserRole = 'JobSeeker' | 'Recruiter' | 'Admin';

export interface ResetPasswordRequest {
  token: string;
  newPassword: string;
}

export interface UserProfile {
  id: string;
  email: string;
  role: UserRole;
  displayName?: string;
  emailVerified: boolean;
  createdAt: string;
}
