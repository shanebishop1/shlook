import type { ConnectionCredential } from "../cli-connection.ts";
import type { ProfileConfig } from "./profiles.ts";
import type { PublishInput } from "../cli-files.ts";
import type { SetupInput } from "../cli-setup.ts";
import type {
  SetupCommandOptions,
  SetupRuntimeInput,
  SetupRuntimeResult,
} from "../cli-setup-runtime.ts";

export interface ConnectionTokenInput {
  readonly isTTY?: boolean;
  readonly isRaw?: boolean;
  readonly readableFlowing?: boolean | null;
  isPaused(): boolean;
  on(event: "data", listener: (chunk: string | Uint8Array) => void): unknown;
  on(event: "end", listener: () => void): unknown;
  on(event: "error", listener: (error: unknown) => void): unknown;
  pause(): unknown;
  removeListener(event: "data", listener: (chunk: string | Uint8Array) => void): unknown;
  removeListener(event: "end", listener: () => void): unknown;
  removeListener(event: "error", listener: (error: unknown) => void): unknown;
  resume(): unknown;
  setRawMode?(mode: boolean): unknown;
}

export interface ConnectionTokenPrompt {
  write(value: string): unknown;
}

export interface CliOptions {
  help?: boolean;
  json?: boolean;
  plan?: boolean;
  apply?: boolean;
  domain?: string;
  ownerEmail?: string;
  accountId?: string;
  showConnectionToken?: boolean;
  fromEnv?: boolean;
  adoptExisting?: boolean;
  entrypoint?: string;
  name?: string;
  description?: string;
  offset?: string;
  instance?: string;
  tokenEnv?: string;
  url?: string;
  allowLoopbackHttp?: boolean;
}

export interface CliDependencies {
  cwd: string;
  packageRoot?: string;
  nodeExecutable?: string;
  wranglerPath?: string;
  env: Record<string, string | undefined>;
  fetch: typeof fetch;
  runCommand: (
    command: string,
    args: string[],
    options: SetupCommandOptions,
  ) => Promise<{ code: number }>;
  stdout: (value: string) => void;
  stderr: (value: string) => void;
  readSecretInput?: () => Promise<string>;
  currentUid?: () => number | undefined;
  persistConnection?: (credential: ConnectionCredential) => Promise<string>;
  loadConnection?: () => Promise<ConnectionCredential>;
  backend?: "cloudflare" | "native";
  instanceName?: string;
  selectedOrigin?: string;
  selectedInstanceExplicit?: boolean;
  profileTokenEnv?: string;
  saveProfileCredential?: (
    name: string,
    type: "native" | "cloudflare",
    url: string,
    token: string,
  ) => Promise<void>;
  loadProfileCredential?: (
    name: string,
    type: "native" | "cloudflare",
    url: string,
  ) => Promise<string | undefined>;
  removeProfileCredential?: (name: string) => Promise<void>;
  loadProfileConfiguration?: () => Promise<ProfileConfig>;
  saveProfileConfiguration?: (config: ProfileConfig) => Promise<void>;
  loadPublishInput?: (path: string, entrypoint?: string) => Promise<PublishInput>;
  parseArguments?: (argv: string[]) => { positionals: string[]; options: CliOptions };
  planSetup?: (input: SetupInput) => Promise<unknown>;
  applySetup?: (input: SetupRuntimeInput) => Promise<SetupRuntimeResult | unknown>;
}

export interface CliCommandResult {
  command: string;
  data: unknown;
  exitCode?: number;
  allowSecrets?: boolean;
}
