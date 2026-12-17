import { afterEach, describe, expect, it, vi } from "vitest";
import { getEditorialAudit, getLabHealth } from "@/lib/audit.functions";

const { from, loadSettings, limit, setResponseHeader } = vi.hoisted(() => ({
  from: vi.fn(),
  loadSettings: vi.fn(),
  limit: vi.fn(),
  setResponseHeader: vi.fn(),
}));

vi.mock("@tanstack/react-start", () => ({
  createServerFn: ({ method }: { method: string }) => ({
    inputValidator: (validate: (input: unknown) => unknown) => ({
      handler:
        (handle: (ctx: { data: unknown }) => unknown) => async (options?: { data: unknown }) => {
          expect(method).toBe("POST");
          return handle({ data: validate(options?.data) });
        },
    }),
  }),
}));
vi.mock("@tanstack/react-start/server", () => ({ setResponseHeader }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from } }));
vi.mock("@/lib/ingest.server", () => ({ loadSettings }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe.each([
  { read: getEditorialAudit, table: "editorial_audit" },
  { read: getLabHealth, table: "webhook_deliveries" },
])("private $table read", ({ read, table }) => {
  it("rejects missing and wrong keys before any service-role read", async () => {
    vi.stubEnv("LAB_ADMIN_TOKEN", "test-only-admin");
    await expect(read({ data: { token: "" } })).rejects.toThrow();
    await expect(read({ data: { token: "wrong" } })).rejects.toThrow("Admin key not accepted");
    expect(from).not.toHaveBeenCalled();
    expect(loadSettings).not.toHaveBeenCalled();
  });

  it("fails closed when the deployment lacks the key", async () => {
    vi.stubEnv("LAB_ADMIN_TOKEN", "");
    await expect(read({ data: { token: "test-only-admin" } })).rejects.toThrow(
      "Admin key not accepted",
    );
    expect(from).not.toHaveBeenCalled();
  });

  it("allows the configured founder key and sets no-store", async () => {
    vi.stubEnv("LAB_ADMIN_TOKEN", "test-only-admin");
    from.mockReturnValue({ select: () => ({ order: () => ({ limit }) }) });
    limit.mockResolvedValue({ data: [], error: null });
    loadSettings.mockResolvedValue({ minReaderMentions: 1 });
    await expect(read({ data: { token: "test-only-admin" } })).resolves.toBeDefined();
    expect(from).toHaveBeenCalledExactlyOnceWith(table);
    expect(setResponseHeader).toHaveBeenCalledWith("Cache-Control", "private, no-store");
  });
});
