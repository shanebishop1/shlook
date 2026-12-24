// @vitest-environment node
import { expect, test, vi } from "vitest";

import { runCli } from "../cli";
import { encodeConnectionCredential } from "../cli-connection.ts";
import { DEFAULT_ORIGIN, assetId, harness, storedCredential } from "./test-harness.ts";

// With Node's fetch, a large body that is never read can keep its socket open, which keeps
// the CLI process alive after it has printed its result. Every status-only path must cancel it.
function unreadBody(status: number, headers: Record<string, string> = {}) {
  const state = { cancelled: false, pulls: 0 };
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      // Bounded, so a change that reads the body fails the assertion instead of hanging.
      if (++state.pulls > 64) controller.close();
      else controller.enqueue(new Uint8Array(1024));
    },
    cancel() {
      state.cancelled = true;
    },
  });
  return { response: new Response(body, { status, headers }), state };
}

const live = () => Response.json({ asset: { id: assetId, state: "live" } });

test("verify cancels the artifact body it only checks the status of", async () => {
  const artifact = unreadBody(200, { "content-type": "text/html" });
  const fetch = vi.fn().mockResolvedValueOnce(live()).mockResolvedValueOnce(artifact.response);
  const context = harness({ fetch });

  expect(await runCli(["verify", assetId, "--json"], context.dependencies)).toBe(0);
  expect(artifact.state.cancelled).toBe(true);
});

test("verify cancels both bodies when it follows the canonical redirect", async () => {
  const canonical = `https://private.example.com/assets/${assetId}/index.html`;
  const redirect = unreadBody(302, { location: canonical });
  const artifact = unreadBody(200, { "content-type": "text/html" });
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(live())
    .mockResolvedValueOnce(redirect.response)
    .mockResolvedValueOnce(artifact.response);
  const context = harness({ fetch });

  expect(await runCli(["verify", assetId, "--json"], context.dependencies)).toBe(0);
  expect(redirect.state.cancelled).toBe(true);
  expect(artifact.state.cancelled).toBe(true);
});

test("API calls cancel the body of a failed response", async () => {
  const failure = unreadBody(404, { "content-type": "text/html" });
  const fetch = vi.fn().mockResolvedValueOnce(failure.response);
  const context = harness({ fetch });

  expect(await runCli(["verify", assetId, "--json"], context.dependencies)).toBe(1);
  expect(JSON.parse(context.stderr[0]).error).toMatchObject({ code: "api_error", status: 404 });
  expect(fetch.mock.calls[0][0]).toBe(`${DEFAULT_ORIGIN}/api/assets/${assetId}`);
  expect(failure.state.cancelled).toBe(true);
});

test("API calls cancel a non-JSON body they do not parse", async () => {
  const page = unreadBody(200, { "content-type": "text/html" });
  const fetch = vi.fn().mockResolvedValueOnce(page.response);
  const context = harness({ fetch });

  expect(await runCli(["verify", assetId, "--json"], context.dependencies)).toBe(1);
  expect(JSON.parse(context.stderr[0]).error.code).toBe("verification_failed");
  expect(page.state.cancelled).toBe(true);
});

test("connect cancels the health body of a failed verification", async () => {
  const failure = unreadBody(403, { "content-type": "text/html" });
  const context = harness({
    env: {},
    readSecretInput: vi.fn(async () => encodeConnectionCredential(storedCredential)),
    persistConnection: vi.fn(),
    fetch: vi.fn(async () => failure.response),
  });

  expect(await runCli(["connect", "--json"], context.dependencies)).toBe(1);
  expect(JSON.parse(context.stderr[0]).error).toMatchObject({
    code: "connection_verification_failed",
    status: 403,
  });
  expect(failure.state.cancelled).toBe(true);
});

test("connect cancels a health body that is not JSON", async () => {
  const page = unreadBody(200, { "content-type": "text/html" });
  const context = harness({
    env: {},
    readSecretInput: vi.fn(async () => encodeConnectionCredential(storedCredential)),
    persistConnection: vi.fn(),
    fetch: vi.fn(async () => page.response),
  });

  expect(await runCli(["connect", "--json"], context.dependencies)).toBe(1);
  expect(JSON.parse(context.stderr[0]).error.code).toBe("connection_verification_failed");
  expect(page.state.cancelled).toBe(true);
});

const nativeToken = `shlook_api_v1_${"a".repeat(43)}`;
const homeProfile = {
  version: 1 as const,
  instances: { home: { type: "native" as const, url: "https://home.example" } },
};

test("connect --instance cancels the health body of a failed verification", async () => {
  const failure = unreadBody(503, { "content-type": "text/html" });
  const context = harness({
    env: { SHLOOK_API_TOKEN_HOME: nativeToken },
    loadProfileConfiguration: async () => homeProfile,
    fetch: vi.fn(async () => failure.response),
  });

  expect(
    await runCli(["connect", "--instance", "home", "--from-env", "--json"], context.dependencies),
  ).toBe(1);
  expect(JSON.parse(context.stderr[0]).error).toMatchObject({
    code: "connection_verification_failed",
    status: 503,
  });
  expect(failure.state.cancelled).toBe(true);
});
