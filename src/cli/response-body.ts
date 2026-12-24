// A body that is never read can keep its connection open, which can keep the CLI process
// alive after it has written its result. Cancel any body the caller will not read.
export async function discardBody(response: Response): Promise<void> {
  await response.body?.cancel().catch(() => undefined);
}
