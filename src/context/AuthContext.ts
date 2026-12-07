import {
  createContext,
  useContext,
  type Dispatch,
  type SetStateAction,
} from "react";
import type { User } from "firebase/auth";

export interface AuthContextValue {
  user: User | null;
  setUser: Dispatch<SetStateAction<User | null>>;
  showAuth: boolean;
  setShowAuth: Dispatch<SetStateAction<boolean>>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuthContext(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error(
      "useAuthContext must be used within an AuthContext.Provider"
    );
  }
  return context;
}
