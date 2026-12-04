import {
  formatPreviousWeekSummary,
  formatRecentWorkouts,
  getEquipmentInstruction,
  getGoalInstruction,
  normalizeProfileText,
  resolveDurationMinutes,
} from "./_promptFormatters";
import type { GenerateWeekLastWeekSummary } from "../src/types/api";
import type { ProfileTextInput } from "../src/types/profile";

export {
  DEFAULT_DURATION_MINUTES,
  formatRecentWorkouts,
  normalizeProfileText,
  resolveDurationMinutes,
} from "./_promptFormatters";

export interface PlanSchemaSnippetOptions {
  mode?: "initial" | "week";
  weekNumber?: number;
  totalWeeks?: number;
}

export interface NextWeekPromptProfile {
  goal?: string;
  level?: string;
  equipment?: string;
  selectedDays?: string[];
  duration?: number | string;
  exclusions?: ProfileTextInput;
  priorities?: ProfileTextInput;
}

export interface InitialPlanPromptProfile extends NextWeekPromptProfile {
  weeks?: number;
}

export interface NextWeekPromptParams {
  profile?: NextWeekPromptProfile | null;
  programName?: string;
  lastWeek: GenerateWeekLastWeekSummary;
  recentWorkouts?: readonly unknown[];
  feedback?: string;
}

function resolveNonBlank(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

/** Single source of truth for the JSON plan schema included in both prompts. */
export function buildPlanSchemaSnippet({ mode = "initial", weekNumber = 1, totalWeeks }: PlanSchemaSnippetOptions = {}): string {
  const isInitial = mode === "initial";

  const schema = {
    programName: isInitial
      ? "Creative & Scientific Program Name"
      : `Same as previous week, just with week ${weekNumber} added.`,
    description: isInitial
      ? "Strategic summary of the training phase."
      : `Strategic summary of the training phase for week ${weekNumber}.`,
    ...(isInitial && totalWeeks !== undefined ? { totalWeeks } : {}),
    weeks: [
      {
        weekNumber,
        description: isInitial
          ? "Phase focus (e.g., 'Neuromuscular Adaptation' or 'Hypertrophy Block 1')."
          : "Brief summary of this week's specific training focus (e.g. 'Hypertrophy Phase - Volume Increase').",
        coachNotes: isInitial
          ? "Coach note for week 1 (e.g., 'System: Profile Analyzed. Exclusions Applied. Generating Optimal Sequence.')."
          : "Explain how you adapted the plan based on user feedback and performance.",
        schedule: [
          {
            dayNumber: 1,
            dayName: "Monday",
            focus: "Primary Focus (e.g., Push, Pull, Legs, Upper Body)",
            exercises: [
              {
                name: "Exercise Name",
                sets: 3,
                reps: "8-12",
                restSeconds: 60,
                rest: "60s",
                notes: isInitial ? "Keep chest up and core tight." : "Progression note",
                alternatives: ["Exact Alt 1", "Exact Alt 2", "Exact Alt 3"],
              },
            ],
          },
        ],
      },
    ],
  };

  return JSON.stringify(schema, null, 2);
}

/** Builds the initial week-1 workout plan generation prompt. */
export function buildInitialPlanPrompt(profile: InitialPlanPromptProfile): string {
  const goal = resolveNonBlank(profile?.goal, "general fitness");
  const level = resolveNonBlank(profile?.level, "beginner");
  const equipment = resolveNonBlank(profile?.equipment, "bodyweight");
  const days = Array.isArray(profile?.selectedDays) ? profile.selectedDays.join(", ") : "";
  const durationMinutes = resolveDurationMinutes(profile?.duration);
  const totalWeeks = profile?.weeks;
  const exclusions = normalizeProfileText(profile?.exclusions);
  const priorities = normalizeProfileText(profile?.priorities);
  const schemaSnippet = buildPlanSchemaSnippet({ mode: "initial", weekNumber: 1, totalWeeks });

  return `
    You are an expert fitness coach. Your mission is to generate a highly personalized workout plan strictly adhering to the user's input.

    **USER PROFILE:**
    - **Primary Goal:** ${goal}. (This is what the user wants to achieve)
    - **Experience Level:** ${level} (Adjust volume, complexity, and terminology accordingly)
    - **Schedule:** ${days} (Strictly enable workouts ONLY on these days)
    - **Session Duration:** ${durationMinutes} minutes (This is a HARD CONSTRAINT. Adjust volume/sets/rest periods to fit)
    - **Available Equipment:** ${getEquipmentInstruction(equipment)} (Do NOT prescribe exercises using unavailable equipment)
    - **EXCLUSIONS & INJURIES (CRITICAL):** ${exclusions} (You MUST filter out any exercises, distinct muscle groups, or movement patterns that conflict with these exclusions. Failure to do so is a safety violation.)
    - **PRIORITIZE MUSCLE GROUPS:** ${priorities} (You MUST focus on the user's priority muscle groups or movement patterns.)

    **TASK:**
    Create strictly **WEEK 1** of a ${totalWeeks}-week program.

    **OUTPUT FORMAT:**
    Returns STRICT, parseable JSON. No markdown, no preambles.
    Structure:
${schemaSnippet}

    **IMPORTANT RULES:**
    1. **Strict Scheduling:** Generate workouts ONLY for the specific days requested: ${days}.
    2. **Time Management:** Adjust volume (sets/exercises) to fit the ${durationMinutes} minute duration.
    3. **Alternatives:** Every exercise MUST have 3 valid alternatives using ONLY available equipment.
    4. **Specificity:** ${getGoalInstruction(goal)}
    5. **Safety:** DOUBLE-CHECK Exclusions: '${exclusions}'. If user excludes "Running", do NOT include treadmill warmups. If "Shoulder Pain", avoid overhead pressing.
    6. **Focus:** DOUBLE-CHECK Prioritize: '${priorities}'. If user prioritizes "Legs", focus on leg exercises.
  `;
}

/** Builds the next-week workout plan generation prompt. */
export function buildNextWeekPrompt({
  profile,
  programName = "",
  lastWeek,
  recentWorkouts = [],
  feedback = "",
}: NextWeekPromptParams): string {
  const nextWeekNumber = lastWeek.weekNumber + 1;
  const days = Array.isArray(profile?.selectedDays) ? profile.selectedDays.join(", ") : "";
  const goal = resolveNonBlank(profile?.goal, "general fitness");
  const level = resolveNonBlank(profile?.level, "intermediate");
  const equipment = resolveNonBlank(profile?.equipment, "bodyweight");
  const targetDurationMinutes = resolveDurationMinutes(profile?.duration);
  const exclusions = normalizeProfileText(profile?.exclusions);
  const priorities = normalizeProfileText(profile?.priorities);
  const safeProgramName = resolveNonBlank(programName, "their training program");
  const safeFeedback = resolveNonBlank(feedback, "None");
  const previousWeekSummary = formatPreviousWeekSummary(lastWeek);
  const recentHistory = formatRecentWorkouts(recentWorkouts);
  const schemaSnippet = buildPlanSchemaSnippet({ mode: "week", weekNumber: nextWeekNumber });

  return `
    You are an expert fitness coach. The user has just finished Week ${lastWeek.weekNumber} of "${safeProgramName}".

    User Profile: ${goal}, ${level}, ${equipment}.
    Exclusions & Injuries: ${exclusions}
    Prioritize Muscle Groups: ${priorities}
    Schedule: ${days}
    User Feedback for Week ${lastWeek.weekNumber}: "${safeFeedback}"

    Here is the structure of the previous week (Week ${lastWeek.weekNumber}):
    ${previousWeekSummary}

    Here is their recent performance summary:
    ${recentHistory}

    **TASK**: Generate the full schedule for **WEEK ${nextWeekNumber}**.
    - **CRITICAL**: Read the User Feedback. If they mention pain/injury (e.g., 'stiff shoulder'), MODIFY the plan to accommodate (e.g., remove overhead press).
    - If feedback is positive, apply progressive overload.
    - Respect profile exclusions ('${exclusions}') and priorities ('${priorities}').
    - Write a 'coachNotes' field explaining EXACTLY how you adapted the plan based on their feedback and performance. Write in a slightly robotic or tactical tone.
    - Ensure workouts are scheduled on: ${days}.
    - **CRITICAL**: Adjust volume to fit ${targetDurationMinutes} minutes.
    - Provide an "alternatives" array (3 items) for every exercise.

    **OUTPUT FORMAT:**
    Returns STRICT, parseable JSON. No markdown, no preambles.
    Structure:
${schemaSnippet}
  `;
}
