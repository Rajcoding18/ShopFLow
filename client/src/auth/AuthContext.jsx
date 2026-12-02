
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  loginUser,
  registerUser,
  getCurrentUser,
  logoutUser,
} from "../api/authApi";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");

  // Restore the user's session when the application opens.
  const refreshUser = useCallback(async () => {
    try {
      const result = await getCurrentUser();
      const currentUser = result?.user || null;

      setUser(currentUser);
      setAuthError("");

      return currentUser;
    } catch (error) {
      setUser(null);

      if (error?.response?.status !== 401) {
        setAuthError(
          error?.response?.data?.message ||
            "Unable to restore your session."
        );
      }

      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function initializeAuth() {
      try {
        const result = await getCurrentUser();

        if (active) {
          setUser(result?.user || null);
          setAuthError("");
        }
      } catch (error) {
        if (active) {
          setUser(null);

          if (error?.response?.status !== 401) {
            setAuthError(
              error?.response?.data?.message ||
                "Unable to check your login session."
            );
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    initializeAuth();

    return () => {
      active = false;
    };
  }, []);

  // Log in an existing user.
  const login = useCallback(async (credentials) => {
    setAuthError("");

    try {
      const result = await loginUser(credentials);
      const loggedInUser = result?.user || null;

      if (!loggedInUser) {
        throw new Error(
          "Login response did not contain a user."
        );
      }

      setUser(loggedInUser);
      return result;
    } catch (error) {
      setAuthError(
        error?.response?.data?.message ||
          error.message ||
          "Login failed."
      );
      throw error;
    }
  }, []);

  // Register a new user.
  const register = useCallback(async (details) => {
    setAuthError("");

    try {
      const result = await registerUser(details);
      const registeredUser = result?.user || null;

      // Registration may or may not create a logged-in session.
      if (registeredUser) {
        setUser(registeredUser);
      }

      return result;
    } catch (error) {
      setAuthError(
        error?.response?.data?.message ||
          error.message ||
          "Registration failed."
      );
      throw error;
    }
  }, []);

  // Log out and clear local authentication state.
  const logout = useCallback(async () => {
    setAuthError("");

    try {
      await logoutUser();
    } catch (error) {
      setAuthError(
        error?.response?.data?.message ||
          "The server logout request failed."
      );
      throw error;
    } finally {
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      authError,
      isAuthenticated: Boolean(user),
      login,
      register,
      logout,
      refreshUser,
    }),
    [
      user,
      loading,
      authError,
      login,
      register,
      logout,
      refreshUser,
    ]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used inside AuthProvider."
    );
  }

  return context;
}
