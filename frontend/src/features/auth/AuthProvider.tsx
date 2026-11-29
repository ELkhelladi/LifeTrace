import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { User } from "firebase/auth";
import {
  loginWithEmail,
  logoutUser,
  observeAuthState,
  registerWithEmail,
  toUserProfile,
} from "./auth.service";
import { getAuthErrorMessage } from "../../shared/utils/errors";
import { AuthContext } from "./auth.context";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    const unsubscribe = observeAuthState(
      (currentUser) => {
        setUser(currentUser);
        setAuthLoading(false);
      },
      (err) => {
        console.error(err);
        setAuthError("Impossible de vérifier la session Firebase.");
        setAuthLoading(false);
      }
    );

    return unsubscribe;
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setAuthError("");
    try {
      await loginWithEmail(email, password);
    } catch (err) {
      const msg = getAuthErrorMessage(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  }, []);

  const register = useCallback(async (email: string, password: string) => {
    setAuthError("");
    try {
      await registerWithEmail(email, password);
    } catch (err) {
      const msg = getAuthErrorMessage(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  }, []);

  const logout = useCallback(async () => {
    await logoutUser();
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError("");
  }, []);

  const userProfile = useMemo(
    () => (user ? toUserProfile(user) : null),
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        userProfile,
        authLoading,
        authError,
        login,
        register,
        logout,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
