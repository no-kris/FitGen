// @vitest-environment jsdom
import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
  type MockInstance,
} from "vitest";
import { renderHook, act, waitFor, cleanup } from "@testing-library/react";
import type { User } from "firebase/auth";

const authServiceMock = vi.hoisted(() => ({
  subscribeToAuthChanges: vi.fn(),
  logout: vi.fn(),
}));

vi.mock("../services/firebase/authServices", () => ({
  authService: authServiceMock,
}));

import { useAuthObserver } from "./useAuthObserver";

function makeUser(uid: string, isAnonymous: boolean): User {
  return { uid, isAnonymous } as User;
}

describe("useAuthObserver", () => {
  let authListener: ((user: User | null) => void) | null;
  let unsubscribeMock: ReturnType<typeof vi.fn>;
  let consoleErrorSpy: MockInstance;

  beforeEach(() => {
    vi.resetAllMocks();
    authListener = null;
    unsubscribeMock = vi.fn();
    authServiceMock.subscribeToAuthChanges.mockImplementation(
      (cb: (user: User | null) => void) => {
        authListener = cb;
        return unsubscribeMock;
      }
    );
    authServiceMock.logout.mockResolvedValue(undefined);
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    cleanup();
    consoleErrorSpy.mockRestore();
  });

  it("returns strictly user and setUser keys", () => {
    const { result } = renderHook(() => useAuthObserver(vi.fn()));

    expect(Object.keys(result.current).sort()).toEqual(["setUser", "user"]);
    expect(result.current.user).toBeNull();
  });

  it("sets user when a non-anonymous user signs in without logging out", () => {
    const onLogout = vi.fn();
    const { result } = renderHook(() => useAuthObserver(onLogout));
    const emailUser = makeUser("u1", false);

    act(() => {
      authListener?.(emailUser);
    });

    expect(result.current.user).toEqual(emailUser);
    expect(authServiceMock.logout).not.toHaveBeenCalled();
    expect(onLogout).not.toHaveBeenCalled();
  });

  it("keeps user null, calls authService.logout, and invokes onLogout for an anonymous user", () => {
    const onLogout = vi.fn();
    const { result } = renderHook(() => useAuthObserver(onLogout));

    act(() => {
      authListener?.(makeUser("a1", true));
    });

    expect(result.current.user).toBeNull();
    expect(authServiceMock.logout).toHaveBeenCalledTimes(1);
    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  it("handles asynchronous rejection from authService.logout safely during anonymous sign-out", async () => {
    authServiceMock.logout.mockRejectedValueOnce(
      new Error("Async sign-out failure")
    );
    const onLogout = vi.fn();
    const { result } = renderHook(() => useAuthObserver(onLogout));

    act(() => {
      authListener?.(makeUser("a2", true));
    });

    await waitFor(() => {
      expect(consoleErrorSpy).toHaveBeenCalled();
    });

    expect(result.current.user).toBeNull();
    expect(authServiceMock.logout).toHaveBeenCalledTimes(1);
    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  it("handles synchronous throw from authService.logout safely during anonymous sign-out", () => {
    authServiceMock.logout.mockImplementationOnce(() => {
      throw new Error("Sync sign-out failure");
    });
    const onLogout = vi.fn();
    const { result } = renderHook(() => useAuthObserver(onLogout));

    expect(() => {
      act(() => {
        authListener?.(makeUser("a3", true));
      });
    }).not.toThrow();

    expect(result.current.user).toBeNull();
    expect(authServiceMock.logout).toHaveBeenCalledTimes(1);
    expect(onLogout).toHaveBeenCalledTimes(1);
    expect(consoleErrorSpy).toHaveBeenCalled();
  });

  it("resets user to null and calls onLogout when auth emits null", () => {
    const onLogout = vi.fn();
    const { result } = renderHook(() => useAuthObserver(onLogout));
    const emailUser = makeUser("u1", false);

    act(() => {
      authListener?.(emailUser);
    });
    expect(result.current.user).toEqual(emailUser);

    act(() => {
      authListener?.(null);
    });

    expect(result.current.user).toBeNull();
    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  it("invokes the unsubscribe callback on unmount", () => {
    const { unmount } = renderHook(() => useAuthObserver(vi.fn()));

    expect(unsubscribeMock).not.toHaveBeenCalled();
    unmount();
    expect(unsubscribeMock).toHaveBeenCalledTimes(1);
  });
});
