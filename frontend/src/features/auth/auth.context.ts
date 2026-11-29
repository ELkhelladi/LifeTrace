import { createContext } from "react";
import type { User } from "firebase/auth";
import type { UserProfile } from "../../shared/types";

export interface AuthContextValue {
  user: User | null;
  userProfile: UserProfile | null;
  authLoading: boolean;
  authError: string;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  clearAuthError: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
