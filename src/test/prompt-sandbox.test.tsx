import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PromptSandbox } from "@/components/prompt-sandbox";

const { ask } = vi.hoisted(() => ({ ask: vi.fn() }));
vi.mock("@/lib/ai.functions", () => ({ askGuide: ask }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@tanstack/react-router", () => ({ useHydrated: () => true }));

function mount(enabled = false) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}
    >
      <PromptSandbox aiEnabled={enabled} />
    </QueryClientProvider>,
  );
}
function preview() {
  fireEvent.click(screen.getByRole("button", { name: "Use an example" }));
  fireEvent.click(screen.getByRole("button", { name: "Run local example" }));
}

describe("prompt sandbox boundaries", () => {
  beforeEach(() => ask.mockReset());
  it("keeps local previews usable without making a model call", () => {
    mount();
    preview();
    expect(screen.getByText(/Goal: Write a plain-English/)).toBeVisible();
    expect(screen.getByRole("button", { name: "Generate AI answer" })).toBeDisabled();
    expect(ask).not.toHaveBeenCalled();
  });
  it("sends a prepared PromptOS prompt to the separate guide only on explicit action", async () => {
    ask.mockResolvedValue({ text: "Review this example before use.", error: null });
    mount(true);
    preview();
    expect(ask).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Generate AI answer" }));
    await waitFor(() => expect(screen.getByText("Review this example before use.")).toBeVisible());
    expect(ask).toHaveBeenCalledWith({
      data: {
        question: expect.stringContaining("Verification:"),
        mode: "Explore",
        project: "promptos",
      },
    });
  });
  it("uses Chief decision review and preserves the prompt on provider failure", async () => {
    ask.mockResolvedValue({ text: null, error: "The AI guide is temporarily unavailable." });
    mount(true);
    fireEvent.change(screen.getByLabelText("Choose a demonstration"), {
      target: { value: "chief" },
    });
    preview();
    fireEvent.click(screen.getByRole("button", { name: "Generate AI answer" }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "The AI guide is temporarily unavailable.",
      ),
    );
    expect(screen.getByText(/Request: Compare starting/)).toBeVisible();
    expect(ask).toHaveBeenCalledWith({
      data: { question: expect.stringContaining("No execution"), mode: "OODA", project: "chief" },
    });
  });
});
