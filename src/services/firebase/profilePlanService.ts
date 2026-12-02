import {
  doc,
  setDoc,
  getDoc,
  onSnapshot,
  type FirestoreError,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "./firebaseHelper";
import type { UserProfile, WorkoutPlan } from "../../types";

export const COLLECTIONS = {
  USERS: "users",
  WORKOUTS: "workouts",
} as const;

export const BATCH_LIMIT = 450;

export interface UserDocument {
  profile?: UserProfile | null;
  plan?: WorkoutPlan | null;
  updatedAt?: string;
  history?: unknown[];
  [key: string]: unknown;
}

export interface UserDataWriteInput {
  profile?: UserProfile | null;
  plan?: WorkoutPlan | null;
  history?: unknown;
  workouts?: unknown;
  [key: string]: unknown;
}

export type FirestoreErrorCallback = (error: FirestoreError) => void;
export type UserDataCallback = (data: UserDocument | null) => void;

export interface ProfilePlanService {
  saveUserData: (userId: string, data: UserDataWriteInput) => Promise<void>;
  getUserData: (userId: string) => Promise<UserDocument | null>;
  subscribeUserData: (
    userId: string,
    onData: UserDataCallback,
    onError?: FirestoreErrorCallback
  ) => Unsubscribe;
}

export function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefined(item)) as unknown as T;
  }

  if (value !== null && typeof value === "object") {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) {
      return value;
    }

    const cleaned: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value)) {
      if (val !== undefined) {
        cleaned[key] = stripUndefined(val);
      }
    }
    return cleaned as T;
  }

  return value;
}

export async function saveUserData(
  userId: string,
  data: UserDataWriteInput
): Promise<void> {
  if (!userId) {
    throw new Error("User ID is required to save user data.");
  }
  try {
    const sanitizedData: Record<string, unknown> = { ...(data || {}) };
    delete sanitizedData.history;
    delete sanitizedData.workouts;

    const cleaned = stripUndefined({
      ...sanitizedData,
      updatedAt: new Date().toISOString(),
    });
    const userRef = doc(db, COLLECTIONS.USERS, userId);
    await setDoc(userRef, cleaned, { merge: true });
  } catch (error) {
    console.error("Error saving user:", error);
    throw error;
  }
}

export async function getUserData(
  userId: string
): Promise<UserDocument | null> {
  try {
    const userRef = doc(db, COLLECTIONS.USERS, userId);
    const docSnap = await getDoc(userRef);

    if (docSnap.exists()) {
      return docSnap.data() as UserDocument;
    } else {
      return null;
    }
  } catch (error) {
    console.error("Error fetching user data:", error);
    throw error;
  }
}

export function subscribeUserData(
  userId: string,
  onData: UserDataCallback,
  onError?: FirestoreErrorCallback
): Unsubscribe {
  if (!userId) {
    throw new Error("User ID is required to subscribe to user data.");
  }
  if (typeof onData !== "function") {
    throw new Error("onData callback is required to subscribe to user data.");
  }
  const userRef = doc(db, COLLECTIONS.USERS, userId);
  return onSnapshot(
    userRef,
    (docSnap) => {
      onData(docSnap.exists() ? (docSnap.data() as UserDocument) : null);
    },
    (error) => {
      console.error("Error subscribing to user data:", error);
      if (typeof onError === "function") {
        onError(error);
      }
    }
  );
}

export const profilePlanService: ProfilePlanService = {
  saveUserData,
  getUserData,
  subscribeUserData,
};
