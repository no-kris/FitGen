import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendPasswordResetEmail,
  deleteUser,
  EmailAuthProvider,
  reauthenticateWithCredential,
  type NextOrObserver,
  type Unsubscribe,
  type User,
} from "firebase/auth";
import { auth } from "./firebaseHelper";

export interface AuthService {
  signUp: (email: string, password: string) => Promise<User>;
  signIn: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  reauthenticate: (password: string) => Promise<void>;
  deleteAccount: () => Promise<void>;
  subscribeToAuthChanges: (callback: NextOrObserver<User>) => Unsubscribe;
}

export const authService: AuthService = {
  // Sign Up
  signUp: async (email, password) => {
    const userCredential = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );
    return userCredential.user;
  },

  // Sign In
  signIn: async (email, password) => {
    const userCredential = await signInWithEmailAndPassword(
      auth,
      email,
      password
    );
    return userCredential.user;
  },

  // Log Out
  logout: async () => {
    await signOut(auth);
  },

  // Password Reset
  resetPassword: async (email) => {
    await sendPasswordResetEmail(auth, email);
  },

  // Re-authenticate
  reauthenticate: async (password) => {
    const user = auth.currentUser;
    if (!user || !user.email) {
      throw new Error("No authenticated email user found.");
    }
    if (typeof password !== "string" || password.length === 0) {
      throw new Error("Password is required for re-authentication.");
    }
    const credential = EmailAuthProvider.credential(user.email, password);
    await reauthenticateWithCredential(user, credential);
  },

  // Delete User information
  deleteAccount: async () => {
    if (!auth.currentUser) {
      throw new Error("No authenticated user found.");
    }
    await deleteUser(auth.currentUser);
  },

  // Auth State Listener
  subscribeToAuthChanges: (callback) => {
    return onAuthStateChanged(auth, callback);
  },
};
