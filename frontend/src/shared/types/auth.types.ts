export interface UserProfile {
  uid: string;
  email: string | null;
  displayName?: string | null;
  emailVerified: boolean;
  createdAt?: string;
  lastLoginAt?: string;
}

export interface AuthCredentials {
  email: string;
  password: string;
}
