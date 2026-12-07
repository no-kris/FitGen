import {
  useState,
  useEffect,
  useRef,
  type Dispatch,
  type SetStateAction,
} from "react";
import type { User } from "firebase/auth";
import { authService } from "../services/firebase/authServices";

export interface UseAuthObserverResult {
  user: User | null;
  setUser: Dispatch<SetStateAction<User | null>>;
}

export function useAuthObserver(onLogout?: () => void): UseAuthObserverResult {
  const [user, setUser] = useState<User | null>(null);

  const onLogoutRef = useRef<(() => void) | undefined>(onLogout);
  useEffect(() => {
    onLogoutRef.current = onLogout;
  }, [onLogout]);

  useEffect(() => {
    const unsubscribe = authService.subscribeToAuthChanges((currentUser) => {
      if (currentUser && !currentUser.isAnonymous) {
        setUser(currentUser);
      } else if (currentUser && currentUser.isAnonymous) {
        setUser(null);
        if (onLogoutRef.current) {
          onLogoutRef.current();
        }
        try {
          Promise.resolve(authService.logout()).catch((error) => {
            console.error("Failed to sign out anonymous user:", error);
          });
        } catch (error) {
          console.error("Failed to sign out anonymous user:", error);
        }
      } else {
        setUser(null);
        if (onLogoutRef.current) {
          onLogoutRef.current();
        }
      }
    });
    return () => unsubscribe();
  }, []);

  return { user, setUser };
}
