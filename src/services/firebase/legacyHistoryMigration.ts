import {
  doc,
  writeBatch,
  deleteField,
  type DocumentReference,
  type WriteBatch,
} from "firebase/firestore";
import { db } from "./firebaseHelper";
import { COLLECTIONS, BATCH_LIMIT } from "./profilePlanService";
import { normalizeWorkoutEntry } from "./workoutHistoryService";
import type { WorkoutLogPayload } from "../../types";

export interface MigrateLegacyHistoryResult {
  migratedCount: number;
}

export interface LegacyHistoryMigrationService {
  migrateLegacyHistory: (
    userId: string,
    legacyHistory: unknown
  ) => Promise<MigrateLegacyHistoryResult>;
}

interface IndexedLegacyEntry {
  entry: unknown;
  index: number;
}

function sanitizeIdPart(str: unknown): string {
  return String(str).replace(/[^a-zA-Z0-9-]/g, "_");
}

export function buildMigrationWorkoutId(
  normalizedEntry: Partial<WorkoutLogPayload> | null | undefined,
  index = 0
): string {
  const weekPart = normalizedEntry?.weekNumber ?? 0;
  const dayPart =
    normalizedEntry?.dayNumber != null
      ? `d${normalizedEntry.dayNumber}`
      : sanitizeIdPart((normalizedEntry?.dayName || "day").toLowerCase());
  const datePart = normalizedEntry?.completedAt
    ? sanitizeIdPart(normalizedEntry.completedAt)
    : `idx${index}`;

  return `migrated-w${weekPart}-${dayPart}-${datePart}`;
}

function collectValidLegacyEntries(
  legacyHistory: unknown[]
): IndexedLegacyEntry[] {
  const validEntries: IndexedLegacyEntry[] = [];
  legacyHistory.forEach((entry, index) => {
    if (entry && typeof entry === "object" && !Array.isArray(entry)) {
      validEntries.push({ entry, index });
    }
  });
  return validEntries;
}

function chunkLegacyEntries(
  entries: IndexedLegacyEntry[],
  chunkSize: number
): IndexedLegacyEntry[][] {
  const chunks: IndexedLegacyEntry[][] = [];
  for (let i = 0; i < entries.length; i += chunkSize) {
    chunks.push(entries.slice(i, i + chunkSize));
  }
  return chunks;
}

function queueDeleteLegacyHistoryField(
  batch: WriteBatch,
  userRef: DocumentReference
): void {
  batch.set(
    userRef,
    { history: deleteField(), updatedAt: new Date().toISOString() },
    { merge: true }
  );
}

async function clearEmptyLegacyHistory(
  userRef: DocumentReference
): Promise<void> {
  const batch = writeBatch(db);
  queueDeleteLegacyHistoryField(batch, userRef);
  await batch.commit();
}

async function commitMigrationChunk(
  userId: string,
  userRef: DocumentReference,
  chunk: IndexedLegacyEntry[],
  isFinalChunk: boolean
): Promise<void> {
  const batch = writeBatch(db);

  for (const { entry, index } of chunk) {
    const normalized = normalizeWorkoutEntry(entry);
    const docId = buildMigrationWorkoutId(normalized, index);
    const workoutRef = doc(
      db,
      COLLECTIONS.USERS,
      userId,
      COLLECTIONS.WORKOUTS,
      docId
    );
    batch.set(workoutRef, normalized);
  }

  if (isFinalChunk) {
    queueDeleteLegacyHistoryField(batch, userRef);
  }

  await batch.commit();
}

export async function migrateLegacyHistory(
  userId: string,
  legacyHistory: unknown
): Promise<MigrateLegacyHistoryResult> {
  if (!userId) {
    throw new Error("User ID is required to migrate workout history.");
  }
  if (!Array.isArray(legacyHistory)) {
    return { migratedCount: 0 };
  }

  try {
    const userRef = doc(db, COLLECTIONS.USERS, userId);
    const validEntries = collectValidLegacyEntries(legacyHistory);

    if (validEntries.length === 0) {
      await clearEmptyLegacyHistory(userRef);
      return { migratedCount: 0 };
    }

    const chunks = chunkLegacyEntries(validEntries, BATCH_LIMIT);
    for (let chunkIdx = 0; chunkIdx < chunks.length; chunkIdx += 1) {
      await commitMigrationChunk(
        userId,
        userRef,
        chunks[chunkIdx],
        chunkIdx === chunks.length - 1
      );
    }

    return { migratedCount: validEntries.length };
  } catch (error) {
    console.error("Error migrating legacy history:", error);
    throw error;
  }
}

export const legacyHistoryMigrationService: LegacyHistoryMigrationService = {
  migrateLegacyHistory,
};
