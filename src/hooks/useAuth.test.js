import { existsSync, readFileSync } from "node:fs";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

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

describe("useAuth", () => {
  let consoleErrorSpy;
  let originalAlert;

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

  it("returns only the 5 email-account auth handlers", () => {
    const handlers = useAuth({
      user: { uid: "u-1", isAnonymous: false },
      clearStorage: vi.fn(),
      setShowAuth: vi.fn(),
      deleteAll: vi.fn(),
    });

    expect(Object.keys(handlers).sort()).toEqual([
      "handleDeleteAccount",
      "handleLogin",
      "handleLogout",
      "handleResetPassword",
      "handleSignUp",
    ]);
  });

  it("supports calling useAuth with no arguments", () => {
    let handlers;
    expect(() => {
      handlers = useAuth();
    }).not.toThrow();

    expect(Object.keys(handlers).sort()).toEqual([
      "handleDeleteAccount",
      "handleLogin",
      "handleLogout",
      "handleResetPassword",
      "handleSignUp",
    ]);
  });

  describe("handleLogout", () => {
    it("awaits authService.logout then clears activeWorkoutStore and invokes clearStorage without deleting cloud data", async () => {
      const callOrder = [];
      const clearStorage = vi.fn(() => callOrder.push("clearStorage"));
      const deleteAll = vi.fn();
      authServiceMock.logout.mockImplementationOnce(async () => {
        callOrder.push("logout");
      });
      activeWorkoutStoreMock.clear.mockImplementationOnce(() => {
        callOrder.push("activeWorkoutStore.clear");
      });

      const { handleLogout } = useAuth({
        user: { uid: "u-1", isAnonymous: false },
        clearStorage,
        setShowAuth: vi.fn(),
        deleteAll,
      });

      await handleLogout();

      expect(callOrder).toEqual([
        "logout",
        "activeWorkoutStore.clear",
        "clearStorage",
      ]);
      expect(deleteAll).not.toHaveBeenCalled();
      expect(authServiceMock.deleteAccount).not.toHaveBeenCalled();
    });

    it("clears storage on logout even if user.isAnonymous is true and handles omitted clearStorage", async () => {
      authServiceMock.logout.mockResolvedValueOnce(undefined);
      const deleteAll = vi.fn();

      const { handleLogout } = useAuth({
        user: { uid: "anon-1", isAnonymous: true },
        setShowAuth: vi.fn(),
        deleteAll,
      });

      await expect(handleLogout()).resolves.toBeUndefined();

      expect(authServiceMock.logout).toHaveBeenCalledTimes(1);
      expect(activeWorkoutStoreMock.clear).toHaveBeenCalledTimes(1);
      expect(deleteAll).not.toHaveBeenCalled();
      expect(authServiceMock.deleteAccount).not.toHaveBeenCalled();
    });

    it("logs, rethrows a clear error, and preserves local storage when authService.logout rejects", async () => {
      const logoutError = new Error("Network failure");
      const clearStorage = vi.fn();
      authServiceMock.logout.mockRejectedValueOnce(logoutError);

      const { handleLogout } = useAuth({
        user: { uid: "u-1", isAnonymous: false },
        clearStorage,
        setShowAuth: vi.fn(),
        deleteAll: vi.fn(),
      });

      await expect(handleLogout()).rejects.toThrow(
        "Failed to log out. Please try again."
      );
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        "Logout failed",
        logoutError
      );
      expect(activeWorkoutStoreMock.clear).not.toHaveBeenCalled();
      expect(clearStorage).not.toHaveBeenCalled();
    });
  });

  describe("handleDeleteAccount", () => {
    it("executes reauthenticate -> deleteAll -> deleteAccount -> local cleanup in strict order with zero alert() calls", async () => {
      const callOrder = [];
      const clearStorage = vi.fn(() => callOrder.push("clearStorage"));
      const deleteAll = vi.fn(async () => {
        callOrder.push("deleteAll");
        return { deletedWorkoutsCount: 3 };
      });

      authServiceMock.reauthenticate.mockImplementationOnce(async (pw) => {
        callOrder.push(`reauthenticate:${pw}`);
      });
      authServiceMock.deleteAccount.mockImplementationOnce(async () => {
        callOrder.push("deleteAccount");
      });
      activeWorkoutStoreMock.clear.mockImplementationOnce(() => {
        callOrder.push("activeWorkoutStore.clear");
      });

      const { handleDeleteAccount } = useAuth({
        user: { uid: "user-del-1", email: "user@example.com" },
        clearStorage,
        setShowAuth: vi.fn(),
        deleteAll,
      });

      const result = await handleDeleteAccount("my pass 123");

      expect(result).toEqual({ deleted: true });
      expect(callOrder).toEqual([
        "reauthenticate:my pass 123",
        "deleteAll",
        "deleteAccount",
        "activeWorkoutStore.clear",
        "clearStorage",
      ]);
      expect(deleteAll).toHaveBeenCalledTimes(1);
      expect(globalThis.alert).not.toHaveBeenCalled();
    });

    it("rejects immediately when password is empty or missing with zero external calls", async () => {
      const clearStorage = vi.fn();
      const deleteAll = vi.fn();
      const { handleDeleteAccount } = useAuth({
        user: { uid: "user-1" },
        clearStorage,
        deleteAll,
      });

      await expect(handleDeleteAccount("")).rejects.toThrow(
        "Please enter your password to confirm account deletion."
      );
      await expect(handleDeleteAccount(undefined)).rejects.toThrow(
        "Please enter your password to confirm account deletion."
      );

      expect(authServiceMock.reauthenticate).not.toHaveBeenCalled();
      expect(deleteAll).not.toHaveBeenCalled();
      expect(authServiceMock.deleteAccount).not.toHaveBeenCalled();
      expect(activeWorkoutStoreMock.clear).not.toHaveBeenCalled();
      expect(clearStorage).not.toHaveBeenCalled();
      expect(globalThis.alert).not.toHaveBeenCalled();
    });

    it("rejects immediately when user or user.uid is missing with zero external calls", async () => {
      const clearStorage = vi.fn();
      const deleteAll = vi.fn();
      const { handleDeleteAccount } = useAuth({
        user: null,
        clearStorage,
        deleteAll,
      });

      await expect(handleDeleteAccount("secret")).rejects.toThrow(
        "No authenticated user found."
      );

      expect(authServiceMock.reauthenticate).not.toHaveBeenCalled();
      expect(deleteAll).not.toHaveBeenCalled();
      expect(authServiceMock.deleteAccount).not.toHaveBeenCalled();
      expect(activeWorkoutStoreMock.clear).not.toHaveBeenCalled();
      expect(clearStorage).not.toHaveBeenCalled();
      expect(globalThis.alert).not.toHaveBeenCalled();
    });

    it("fails closed before re-authenticating when deleteAll is missing or not a function", async () => {
      const clearStorage = vi.fn();
      const { handleDeleteAccount } = useAuth({
        user: { uid: "user-1" },
        clearStorage,
      });

      await expect(handleDeleteAccount("secret")).rejects.toThrow(
        "Account deletion is unavailable. Please try again."
      );

      expect(authServiceMock.reauthenticate).not.toHaveBeenCalled();
      expect(authServiceMock.deleteAccount).not.toHaveBeenCalled();
      expect(activeWorkoutStoreMock.clear).not.toHaveBeenCalled();
      expect(clearStorage).not.toHaveBeenCalled();
      expect(globalThis.alert).not.toHaveBeenCalled();
    });

    it("aborts on re-auth wrong-password / invalid-credential and makes zero deleteAll, Auth delete, or storage cleanup calls", async () => {
      const clearStorage = vi.fn();
      const deleteAll = vi.fn();
      const { handleDeleteAccount } = useAuth({
        user: { uid: "user-1" },
        clearStorage,
        deleteAll,
      });

      for (const code of ["auth/wrong-password", "auth/invalid-credential"]) {
        vi.clearAllMocks();
        authServiceMock.reauthenticate.mockRejectedValueOnce(
          Object.assign(new Error("Firebase auth error"), { code })
        );

        await expect(handleDeleteAccount("bad-pass")).rejects.toMatchObject({
          message: "Incorrect password. Please try again.",
          code,
          stage: "reauthenticate",
        });

        expect(deleteAll).not.toHaveBeenCalled();
        expect(authServiceMock.deleteAccount).not.toHaveBeenCalled();
        expect(activeWorkoutStoreMock.clear).not.toHaveBeenCalled();
        expect(clearStorage).not.toHaveBeenCalled();
        expect(globalThis.alert).not.toHaveBeenCalled();
      }
    });

    it("maps too-many-requests, network-request-failed, and user-mismatch re-auth errors cleanly", async () => {
      const { handleDeleteAccount } = useAuth({
        user: { uid: "user-1" },
        clearStorage: vi.fn(),
        deleteAll: vi.fn(),
      });

      const cases = [
        [
          "auth/too-many-requests",
          "Too many failed attempts. Please wait a moment and try again.",
        ],
        [
          "auth/network-request-failed",
          "Network error. Please check your connection and try again.",
        ],
        [
          "auth/user-mismatch",
          "Unable to verify your account. Please log out and sign back in.",
        ],
      ];

      for (const [code, expectedMessage] of cases) {
        authServiceMock.reauthenticate.mockRejectedValueOnce(
          Object.assign(new Error("raw"), { code })
        );
        await expect(handleDeleteAccount("pass")).rejects.toMatchObject({
          message: expectedMessage,
          code,
          stage: "reauthenticate",
        });
      }
    });

    it("aborts on deleteAll failure without deleting Auth account or clearing local storage", async () => {
      const clearStorage = vi.fn();
      const deleteAll = vi.fn().mockRejectedValueOnce(
        Object.assign(new Error("permission-denied"), {
          code: "permission-denied",
        })
      );
      authServiceMock.reauthenticate.mockResolvedValueOnce(undefined);

      const { handleDeleteAccount } = useAuth({
        user: { uid: "user-fs-fail" },
        clearStorage,
        deleteAll,
      });

      await expect(handleDeleteAccount("good-pass")).rejects.toMatchObject({
        message:
          "Failed to delete your cloud data. Your account was not deleted. Please try again.",
        code: "permission-denied",
        stage: "firestore",
      });

      expect(authServiceMock.reauthenticate).toHaveBeenCalledTimes(1);
      expect(deleteAll).toHaveBeenCalledTimes(1);
      expect(authServiceMock.deleteAccount).not.toHaveBeenCalled();
      expect(activeWorkoutStoreMock.clear).not.toHaveBeenCalled();
      expect(clearStorage).not.toHaveBeenCalled();
      expect(globalThis.alert).not.toHaveBeenCalled();
    });

    it("propagates Auth deleteAccount failures with stage=auth and does not clear storage", async () => {
      const clearStorage = vi.fn();
      const deleteAll = vi.fn();
      const { handleDeleteAccount } = useAuth({
        user: { uid: "user-auth-fail" },
        clearStorage,
        deleteAll,
      });

      authServiceMock.reauthenticate.mockResolvedValueOnce(undefined);
      deleteAll.mockResolvedValueOnce({ deletedWorkoutsCount: 0 });
      authServiceMock.deleteAccount.mockRejectedValueOnce(
        Object.assign(new Error("Recent login required"), {
          code: "auth/requires-recent-login",
        })
      );

      await expect(handleDeleteAccount("good-pass")).rejects.toMatchObject({
        message:
          "Your session expired before account deletion completed. Please re-enter your password and try again.",
        code: "auth/requires-recent-login",
        stage: "auth",
      });
      expect(activeWorkoutStoreMock.clear).not.toHaveBeenCalled();
      expect(clearStorage).not.toHaveBeenCalled();
      expect(globalThis.alert).not.toHaveBeenCalled();

      vi.clearAllMocks();
      authServiceMock.reauthenticate.mockResolvedValueOnce(undefined);
      deleteAll.mockResolvedValueOnce({ deletedWorkoutsCount: 1 });
      authServiceMock.deleteAccount.mockRejectedValueOnce(
        Object.assign(new Error("Internal error"), {
          code: "auth/internal-error",
        })
      );

      await expect(handleDeleteAccount("good-pass")).rejects.toMatchObject({
        message:
          "Your cloud data was deleted, but we could not remove your login account. Please try again.",
        code: "auth/internal-error",
        stage: "auth",
      });
      expect(activeWorkoutStoreMock.clear).not.toHaveBeenCalled();
      expect(clearStorage).not.toHaveBeenCalled();
      expect(globalThis.alert).not.toHaveBeenCalled();
    });
  });

  describe("handleSignUp", () => {
    it("awaits signUp, invokes showToast with success variant, and closes auth modal with zero alert() calls", async () => {
      const callOrder = [];
      authServiceMock.signUp.mockImplementationOnce(async () => {
        callOrder.push("signUp");
      });
      const showToast = vi.fn(() => callOrder.push("showToast"));
      const setShowAuth = vi.fn(() => callOrder.push("setShowAuth"));

      const { handleSignUp } = useAuth({ setShowAuth, showToast });
      await handleSignUp({ email: "new@example.com", password: "secret" });

      expect(authServiceMock.signUp).toHaveBeenCalledWith(
        "new@example.com",
        "secret"
      );
      expect(showToast).toHaveBeenCalledTimes(1);
      expect(showToast).toHaveBeenCalledWith({
        message: "Account successfully created!",
        variant: "success",
      });
      expect(setShowAuth).toHaveBeenCalledWith(false);
      expect(callOrder).toEqual(["signUp", "showToast", "setShowAuth"]);
      expect(globalThis.alert).not.toHaveBeenCalled();
    });

    it("resolves safely when showToast and setShowAuth are omitted with zero alert() calls", async () => {
      authServiceMock.signUp.mockResolvedValueOnce(undefined);

      const { handleSignUp } = useAuth();
      await expect(
        handleSignUp({ email: "solo@example.com", password: "secret" })
      ).resolves.toBeUndefined();

      expect(globalThis.alert).not.toHaveBeenCalled();
    });

    it("rejects with a clear error on signUp failure without calling showToast, setShowAuth, or alert()", async () => {
      const signUpError = new Error("auth/email-already-in-use");
      authServiceMock.signUp.mockRejectedValueOnce(signUpError);
      const showToast = vi.fn();
      const setShowAuth = vi.fn();

      const { handleSignUp } = useAuth({ setShowAuth, showToast });

      await expect(
        handleSignUp({ email: "dup@example.com", password: "secret" })
      ).rejects.toThrow("Failed to Sign up. Try again.");

      expect(consoleErrorSpy).toHaveBeenCalledWith("Signup failed", signUpError);
      expect(showToast).not.toHaveBeenCalled();
      expect(setShowAuth).not.toHaveBeenCalled();
      expect(globalThis.alert).not.toHaveBeenCalled();
    });
  });

  it("removes emailService and @emailjs/browser from useAuth and package.json", () => {
    expect(
      existsSync(new URL("../services/api/emailService.js", import.meta.url))
    ).toBe(false);
    expect(
      existsSync(new URL("../services/api/emailService.ts", import.meta.url))
    ).toBe(false);

    const useAuthSource = readFileSync(
      new URL("./useAuth.js", import.meta.url),
      "utf8"
    );
    expect(useAuthSource).not.toContain("emailService");
    expect(useAuthSource).not.toContain("sendWelcomeMessage");

    const pkg = JSON.parse(
      readFileSync(new URL("../../package.json", import.meta.url), "utf8")
    );
    expect(pkg.dependencies?.["@emailjs/browser"]).toBeUndefined();
    expect(pkg.devDependencies?.["@emailjs/browser"]).toBeUndefined();
  });
});
