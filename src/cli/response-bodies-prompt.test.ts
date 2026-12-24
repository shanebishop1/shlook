// @vitest-environment node
import { expect, test, vi } from "vitest";

import { withConnectionProfile } from "./origins.ts";
import { harness } from "./test-harness.ts";

// The interactive token check only runs on a TTY with no saved token, so the profile store is mocked.
vi.mock("./profiles.ts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./profiles.ts")>()),
  loadProfileConfig: async () => ({
    version: 1,
    instances: { home: { type: "native", url: "https://home.example" } },
  }),
}));

test("the interactive token check cancels the health body when it fails", async () => {
  const tty = Object.getOwnPropertyDescriptor(process.stdin, "isTTY");
  Object.defineProperty(process.stdin, "isTTY", { value: true, configurable: true });
  try {
    for (const [status, type] of [
      [503, "text/html"],
      [200, "text/html"],
    ] as const) {
      const state = { cancelled: false, pulls: 0 };
      const body = new ReadableStream<Uint8Array>({
        pull(controller) {
          if (++state.pulls > 64) controller.close();
          else controller.enqueue(new Uint8Array(1024));
        },
        cancel() {
          state.cancelled = true;
        },
      });
      const context = harness({
        env: {},
        readSecretInput: vi.fn(async () => `shlook_api_v1_${"a".repeat(43)}`),
        fetch: vi.fn(async () => new Response(body, { status, headers: { "content-type": type } })),
      });

      await expect(withConnectionProfile(context.dependencies, "home")).rejects.toMatchObject({
        code: "invalid_credential",
      });
      expect(state.cancelled).toBe(true);
    }
  } finally {
    if (tty) Object.defineProperty(process.stdin, "isTTY", tty);
    else delete (process.stdin as { isTTY?: boolean }).isTTY;
  }
});
