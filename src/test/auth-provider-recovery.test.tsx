import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  oauth: vi.fn(),
  getSession: vi.fn(),
  password: vi.fn(),
  signup: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => ({ options }),
  useNavigate: () => mocks.navigate,
}));
vi.mock("@/integrations/lovable", () => ({
  lovable: { auth: { signInWithOAuth: mocks.oauth } },
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: mocks.getSession,
      signInWithPassword: mocks.password,
      signUp: mocks.signup,
    },
  },
}));

import { Route } from "@/routes/auth";

function showAuth() {
  const AuthPage = Route.options.component!;
  render(<AuthPage />);
}

describe("app sign-in provider recovery", () => {
  beforeEach(() => vi.resetAllMocks());

  it.each(["returned", "rejected"])(
    "keeps existing email login available after a %s provider error",
    async (kind) => {
      const error = new Error("Failed to load SSO provider");
      if (kind === "returned") mocks.oauth.mockResolvedValueOnce({ error });
      else mocks.oauth.mockRejectedValueOnce(error);
      showAuth();
      fireEvent.click(screen.getByRole("button", { name: "Continue with Lovable" }));
      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Couldn't finish signing in with Lovable",
      );
      expect(screen.getByRole("button", { name: "Continue with Google" })).toBeEnabled();
      expect(mocks.navigate).not.toHaveBeenCalled();

      mocks.password.mockResolvedValueOnce({ error: null });
      fireEvent.change(screen.getByLabelText("Email"), { target: { value: "test@example.com" } });
      fireEvent.change(screen.getByLabelText("Password"), {
        target: { value: "synthetic-password" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
      await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith({ to: "/" }));
    },
  );

  it.each([null, "previous-session"])(
    "does not navigate after OAuth with session %s",
    async (token) => {
      mocks.oauth.mockResolvedValueOnce({ tokens: { access_token: "new-session" } });
      mocks.getSession.mockResolvedValueOnce({
        data: { session: token ? { access_token: token, user: { is_anonymous: false } } : null },
        error: null,
      });
      showAuth();
      fireEvent.click(screen.getByRole("button", { name: "Continue with Google" }));
      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Couldn't finish signing in with Google",
      );
      expect(mocks.navigate).not.toHaveBeenCalled();
    },
  );

  it("navigates when the inline provider response established the matching app session", async () => {
    mocks.oauth.mockResolvedValueOnce({ tokens: { access_token: "new-session" } });
    mocks.getSession.mockResolvedValueOnce({
      data: { session: { access_token: "new-session", user: { is_anonymous: false } } },
      error: null,
    });
    showAuth();
    fireEvent.click(screen.getByRole("button", { name: "Continue with Google" }));
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith({ to: "/" }));
  });

  it("leaves a redirected attempt to the provider instead of starting a second sign-in", async () => {
    let finish!: (result: { redirected: true }) => void;
    mocks.oauth.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    showAuth();
    fireEvent.click(screen.getByRole("button", { name: "Continue with Lovable" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Continue with Google" })).toBeDisabled(),
    );
    expect(screen.getByRole("button", { name: "Sign in" })).toBeDisabled();
    finish({ redirected: true });
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Continue with Google" })).toBeEnabled(),
    );
    expect(mocks.oauth).toHaveBeenCalledTimes(1);
    expect(mocks.getSession).not.toHaveBeenCalled();
    expect(mocks.navigate).not.toHaveBeenCalled();
  });
});

describe("email signup landing", () => {
  beforeEach(() => vi.resetAllMocks());

  function startSignup() {
    showAuth();
    fireEvent.click(screen.getByRole("button", { name: "Create an account" }));
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "fixture@example.test" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "synthetic-fixture" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign up" }));
  }

  it("continues to the existing landing when signup established a non-guest session", async () => {
    mocks.signup.mockResolvedValueOnce({
      data: { session: { user: { id: "fixture-account", is_anonymous: false } } },
      error: null,
    });
    startSignup();
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith({ to: "/" }));
  });

  it.each([null, { user: { is_anonymous: true } }])(
    "does not take a pending or anonymous signup into the app (%s)",
    async (session) => {
      mocks.signup.mockResolvedValueOnce({ data: { session }, error: null });
      startSignup();
      expect(await screen.findByText(/Check your email to confirm/)).toBeVisible();
      expect(mocks.navigate).not.toHaveBeenCalled();
    },
  );

  it("keeps the user on the form when signup failed", async () => {
    mocks.signup.mockResolvedValueOnce({
      data: { session: null },
      error: new Error("Fixture refusal"),
    });
    startSignup();
    expect(await screen.findByRole("alert")).toBeVisible();
    expect(mocks.navigate).not.toHaveBeenCalled();
  });
});
