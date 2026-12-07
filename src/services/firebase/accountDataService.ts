import {
  doc,
  setDoc,
  collection,
  getDocs,
  writeBatch,
} from "firebase/firestore";
import { db } from "./firebaseHelper";
import { COLLECTIONS, BATCH_LIMIT } from "./profilePlanService";

export interface DeleteUserDataResult {
  deletedWorkoutsCount: number;
}

export interface AccountDataService {
  resetUserProgram: (userId: string) => Promise<void>;
  deleteUserData: (userId: string) => Promise<DeleteUserDataResult>;
}

export async function resetUserProgram(userId: string): Promise<void> {
  if (!userId) {
    throw new Error("User ID is required to reset program.");
  }
  try {
    const userRef = doc(db, COLLECTIONS.USERS, userId);
    await setDoc(
      userRef,
      {
        plan: null,
        profile: null,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (error) {
    console.error("Error resetting user program:", error);
    throw error;
  }
}

export async function deleteUserData(
  userId: string
): Promise<DeleteUserDataResult> {
  if (!userId) {
    throw new Error("User ID is required to delete user data.");
  }
  try {
    const workoutsRef = collection(
      db,
      COLLECTIONS.USERS,
      userId,
      COLLECTIONS.WORKOUTS
    );
    const snapshot = await getDocs(workoutsRef);
    const workoutRefs = snapshot.docs.map((d) =>
      doc(db, COLLECTIONS.USERS, userId, COLLECTIONS.WORKOUTS, d.id)
    );
    const userRef = doc(db, COLLECTIONS.USERS, userId);
    const refsToDelete = [...workoutRefs, userRef];

    for (let i = 0; i < refsToDelete.length; i += BATCH_LIMIT) {
      const chunk = refsToDelete.slice(i, i + BATCH_LIMIT);
      const batch = writeBatch(db);
      for (const ref of chunk) {
        batch.delete(ref);
      }
      await batch.commit();
    }

    return { deletedWorkoutsCount: workoutRefs.length };
  } catch (error) {
    console.error("Error deleting user data:", error);
    throw error;
  }
}

export const accountDataService: AccountDataService = {
  resetUserProgram,
  deleteUserData,
};
