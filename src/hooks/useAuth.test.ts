import { existsSync, readFileSync } from "node:fs";
import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
  type MockInstance,
} from "vitest";

const authServiceMock = vi.hoisted(() => ({
  signUp: vi.fn(),
  signIn: vi.fn(),
  logout: vi.fn(),
  resetPassword: vi.fn(),
  reauthenticate: vi.fn(),
  deleteAccount: vi.fn(),
  subscribeToAuthChanges: vi.fn(),
}));

const activeWorkoutStoreMock = vi.hoisted(() => ({
  clear: vi.fn(),
}));

vi.mock("../services/firebase/authServices", () => ({
  authService: authServiceMock,
}));

vi.mock("../services/storage/activeWorkoutStore", () => ({
  activeWorkoutStore: activeWorkoutStoreMock,
}));

import { useAuth } from "./useAuth";

const EXPECTED_KEYS = [
  "handleDeleteAccount",
  "handleLogin",
  "handleLogout",
  "handleResetPassword",
  "handleSignUp",
];

function makeCodedError(message: string, code?: string): Error & { code?: string } {
  return Object.assign(new Error(message), code ? { code } : {});
}

describe("useAuth", () => {
  let consoleErrorSpy: MockInstance;
  let originalAlert: typeof globalThis.alert;

  beforeEach(() => {
    vi.resetAllMocks();
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    originalAlert = globalThis.alert;
    globalThis.alert = vi.fn();
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
    globalThis.alert = originalAlert;
  });

  it("returns only the 5 email-account auth handlers with options or no arguments", () => {
    const withOptions = useAuth({
      user: { uid: "u-1", isAnonymous: false },
      clearStorage: vi.fn(),
      setShowAuth: vi.fn(),
      deleteAll: vi.fn(),
    });
    expect(Object.keys(withOptions).sort()).toEqual(EXPECTED_KEYS);

    const noArgs = useAuth();
    expect(Object.keys(noArgs).sort()).toEqual(EXPECTED_KEYS);
  });

  describe("handleSignUp, handleLogin, and handleResetPassword", () => {
    it("signs up, toasts success, and closes auth modal in order with zero alert() calls", async () => {
      const callOrder: string[] = [];
      authServiceMock.signUp.mockImplementationOnce(async () => {
        callOrder.push("signUp");
      });
      const showToast = vi.fn(() => {
        callOrder.push("showToast");
        return "toast-1";
      });
      const setShowAuth = vi.fn(() => {
        callOrder.push("setShowAuth");
      });

      const { handleSignUp } = useAuth({ setShowAuth, showToast });
      await handleSignUp({ email: "new@example.com", password: "secret" });

      expect(authServiceMock.signUp).toHaveBeenCalledWith("new@example.com", "secret");
      expect(showToast).toHaveBeenCalledWith({
        message: "Account successfully created!",
        variant: "success",
      });
      expect(setShowAuth).toHaveBeenCalledWith(false);
      expect(callOrder).toEqual(["signUp", "showToast", "setShowAuth"]);
      expect(globalThis.alert).not.toHaveBeenCalled();
    });

    it("handles omitted callbacks on signUp and rejects cleanly on signUp failure", async () => {
      authServiceMock.signUp.mockResolvedValueOnce(undefined);
      await expect(
        useAuth().handleSignUp({ email: "solo@example.com", password: "secret" })
      ).resolves.toBeUndefined();

      const signUpError = new Error("auth/email-already-in-use");
      authServiceMock.signUp.mockRejectedValueOnce(signUpError);
      const showToast = vi.fn(() => null);
      const setShowAuth = vi.fn();

      await expect(
        useAuth({ setShowAuth, showToast }).handleSignUp({
          email: "dup@example.com",
          password: "secret",
        })
      ).rejects.toThrow("Failed to Sign up. Try again.");

      expect(consoleErrorSpy).toHaveBeenCalledWith("Signup failed", signUpError);
      expect(showToast).not.toHaveBeenCalled();
      expect(setShowAuth).not.toHaveBeenCalled();
      expect(globalThis.alert).not.toHaveBeenCalled();
    });

    it("logs in and closes auth modal, or throws a clear error on failure", async () => {
      authServiceMock.signIn.mockResolvedValueOnce(undefined);
      const setShowAuth = vi.fn();
      await useAuth({ setShowAuth }).handleLogin({
        email: "a@example.com",
        password: "pw",
      });
      expect(authServiceMock.signIn).toHaveBeenCalledWith("a@example.com", "pw");
      expect(setShowAuth).toHaveBeenCalledWith(false);

      authServiceMock.signIn.mockRejectedValueOnce(new Error("bad creds"));
      await expect(
        useAuth({ setShowAuth }).handleLogin({ email: "a@example.com", password: "bad" })
      ).rejects.toThrow("Failed to login. Try again or create an account.");
    });

    it("delegates resetPassword and logs failures without throwing", async () => {
      authServiceMock.resetPassword.mockResolvedValueOnce(undefined);
      await useAuth().handleResetPassword("a@example.com");
      expect(authServiceMock.resetPassword).toHaveBeenCalledWith("a@example.com");

      const resetErr = new Error("reset failed");
      authServiceMock.resetPassword.mockRejectedValueOnce(resetErr);
      await expect(
        useAuth().handleResetPassword("a@example.com")
      ).resolves.toBeUndefined();
      expect(consoleErrorSpy).toHaveBeenCalledWith("Reset password failed", resetErr);
    });
  });

  describe("handleLogout", () => {
    it("awaits logout then clears activeWorkoutStore and clearStorage in order without deleting cloud data", async () => {
      const callOrder: string[] = [];
      const clearStorage = vi.fn(() => {
        callOrder.push("clearStorage");
      });
      const deleteAll = vi.fn();
      authServiceMock.logout.mockImplementationOnce(async () => {
        callOrder.push("logout");
      });
      activeWorkoutStoreMock.clear.mockImplementationOnce(() => {
        callOrder.push("activeWorkoutStore.clear");
      });

      await useAuth({
        user: { uid: "u-1", isAnonymous: false },
        clearStorage,
        deleteAll,
      }).handleLogout();

      expect(callOrder).toEqual(["logout", "activeWorkoutStore.clear", "clearStorage"]);
      expect(deleteAll).not.toHaveBeenCalled();
      expect(authServiceMock.deleteAccount).not.toHaveBeenCalled();
    });

    it("handles omitted clearStorage and preserves local storage when logout rejects", async () => {
      authServiceMock.logout.mockResolvedValueOnce(undefined);
      await expect(
        useAuth({ user: { uid: "anon-1", isAnonymous: true } }).handleLogout()
      ).resolves.toBeUndefined();
      expect(activeWorkoutStoreMock.clear).toHaveBeenCalledTimes(1);

      vi.clearAllMocks();
      const logoutError = new Error("Network failure");
      const clearStorage = vi.fn();
      authServiceMock.logout.mockRejectedValueOnce(logoutError);

      await expect(
        useAuth({ user: { uid: "u-1" }, clearStorage }).handleLogout()
      ).rejects.toThrow("Failed to log out. Please try again.");
      expect(consoleErrorSpy).toHaveBeenCalledWith("Logout failed", logoutError);
      expect(activeWorkoutStoreMock.clear).not.toHaveBeenCalled();
      expect(clearStorage).not.toHaveBeenCalled();
    });
  });

  describe("handleDeleteAccount", () => {
    it("executes reauthenticate -> deleteAll -> deleteAccount -> local cleanup in strict order", async () => {
      const callOrder: string[] = [];
      const clearStorage = vi.fn(() => {
        callOrder.push("clearStorage");
      });
      const deleteAll = vi.fn(async () => {
        callOrder.push("deleteAll");
        return { deletedWorkoutsCount: 3 };
      });
      authServiceMock.reauthenticate.mockImplementationOnce(async (pw: string) => {
        callOrder.push(`reauthenticate:${pw}`);
      });
      authServiceMock.deleteAccount.mockImplementationOnce(async () => {
        callOrder.push("deleteAccount");
      });
      activeWorkoutStoreMock.clear.mockImplementationOnce(() => {
        callOrder.push("activeWorkoutStore.clear");
      });

      const result = await useAuth({
        user: { uid: "user-del-1", email: "user@example.com" },
        clearStorage,
        deleteAll,
      }).handleDeleteAccount("my pass 123");

      expect(result).toEqual({ deleted: true });
      expect(callOrder).toEqual([
        "reauthenticate:my pass 123",
        "deleteAll",
        "deleteAccount",
        "activeWorkoutStore.clear",
        "clearStorage",
      ]);
      expect(globalThis.alert).not.toHaveBeenCalled();
    });

    it.each([
      {
        label: "missing user",
        options: { user: null, deleteAll: vi.fn() },
        password: "secret",
        expected: "No authenticated user found.",
      },
      {
        label: "empty password",
        options: { user: { uid: "u-1" }, deleteAll: vi.fn() },
        password: "",
        expected: "Please enter your password to confirm account deletion.",
      },
      {
        label: "undefined password",
        options: { user: { uid: "u-1" }, deleteAll: vi.fn() },
        password: undefined as unknown as string,
        expected: "Please enter your password to confirm account deletion.",
      },
      {
        label: "missing deleteAll",
        options: { user: { uid: "u-1" } },
        password: "secret",
        expected: "Account deletion is unavailable. Please try again.",
      },
    ])("rejects immediately on $label with zero external calls", async ({ options, password, expected }) => {
      const clearStorage = vi.fn();
      await expect(
        useAuth({ ...options, clearStorage }).handleDeleteAccount(password)
      ).rejects.toThrow(expected);

      expect(authServiceMock.reauthenticate).not.toHaveBeenCalled();
      expect(authServiceMock.deleteAccount).not.toHaveBeenCalled();
      expect(activeWorkoutStoreMock.clear).not.toHaveBeenCalled();
      expect(clearStorage).not.toHaveBeenCalled();
    });

    it.each([
      {
        err: makeCodedError("raw", "auth/wrong-password"),
        code: "auth/wrong-password",
        expected: "Incorrect password. Please try again.",
      },
      {
        err: makeCodedError("raw", "auth/invalid-credential"),
        code: "auth/invalid-credential",
        expected: "Incorrect password. Please try again.",
      },
      {
        err: makeCodedError("raw", "auth/too-many-requests"),
        code: "auth/too-many-requests",
        expected: "Too many failed attempts. Please wait a moment and try again.",
      },
      {
        err: makeCodedError("raw", "auth/network-request-failed"),
        code: "auth/network-request-failed",
        expected: "Network error. Please check your connection and try again.",
      },
      {
        err: makeCodedError("raw", "auth/user-mismatch"),
        code: "auth/user-mismatch",
        expected: "Unable to verify your account. Please log out and sign back in.",
      },
      {
        err: new Error("   "),
        code: undefined,
        expected: "Failed to verify your password. Please try again.",
      },
    ])("maps re-auth failure ($code) to stage=reauthenticate without downstream calls", async ({ err, code, expected }) => {
      const clearStorage = vi.fn();
      const deleteAll = vi.fn();
      authServiceMock.reauthenticate.mockRejectedValueOnce(err);

      await expect(
        useAuth({ user: { uid: "u-1" }, clearStorage, deleteAll }).handleDeleteAccount("pw")
      ).rejects.toMatchObject({ message: expected, code, stage: "reauthenticate" });

      expect(deleteAll).not.toHaveBeenCalled();
      expect(authServiceMock.deleteAccount).not.toHaveBeenCalled();
      expect(activeWorkoutStoreMock.clear).not.toHaveBeenCalled();
      expect(clearStorage).not.toHaveBeenCalled();
    });

    it("aborts with stage=firestore on deleteAll failure and stage=auth on deleteAccount failure", async () => {
      const clearStorage = vi.fn();
      const deleteAll = vi
        .fn()
        .mockRejectedValueOnce(makeCodedError("denied", "permission-denied"));
      const authForAuthStage = useAuth({ user: { uid: "u-auth" }, clearStorage, deleteAll });
      authServiceMock.reauthenticate.mockResolvedValueOnce(undefined);

      await expect(
        useAuth({ user: { uid: "u-fs" }, clearStorage, deleteAll }).handleDeleteAccount("pw")
      ).rejects.toMatchObject({
        message: "Failed to delete your cloud data. Your account was not deleted. Please try again.",
        code: "permission-denied",
        stage: "firestore",
      });
      expect(authServiceMock.deleteAccount).not.toHaveBeenCalled();
      expect(clearStorage).not.toHaveBeenCalled();

      for (const [code, expected] of [
        [
          "auth/requires-recent-login",
          "Your session expired before account deletion completed. Please re-enter your password and try again.",
        ],
        [
          "auth/internal-error",
          "Your cloud data was deleted, but we could not remove your login account. Please try again.",
        ],
      ] as const) {
        vi.clearAllMocks();
        authServiceMock.reauthenticate.mockResolvedValueOnce(undefined);
        deleteAll.mockResolvedValueOnce({ deletedWorkoutsCount: 1 });
        authServiceMock.deleteAccount.mockRejectedValueOnce(makeCodedError("fail", code));

        await expect(
          authForAuthStage.handleDeleteAccount("pw")
        ).rejects.toMatchObject({ message: expected, code, stage: "auth" });
        expect(activeWorkoutStoreMock.clear).not.toHaveBeenCalled();
        expect(clearStorage).not.toHaveBeenCalled();
      }
    });
  });

  it("removes emailService and @emailjs/browser from useAuth.ts and package.json", () => {
    expect(existsSync(new URL("../services/api/emailService.js", import.meta.url))).toBe(false);
    expect(existsSync(new URL("../services/api/emailService.ts", import.meta.url))).toBe(false);

    const useAuthTsUrl = new URL("./useAuth.ts", import.meta.url);
    expect(existsSync(useAuthTsUrl)).toBe(true);
    const useAuthSource = readFileSync(useAuthTsUrl, "utf8");
    expect(useAuthSource).not.toContain("emailService");
    expect(useAuthSource).not.toContain("sendWelcomeMessage");

    const pkg = JSON.parse(
      readFileSync(new URL("../../package.json", import.meta.url), "utf8")
    ) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    expect(pkg.dependencies?.["@emailjs/browser"]).toBeUndefined();
    expect(pkg.devDependencies?.["@emailjs/browser"]).toBeUndefined();
  });
});
