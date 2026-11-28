import { execFile } from "node:child_process";
import { promisify } from "node:util";

// One Codex invocation receives exactly one wallet server. Keep the two
// capability sets separate even when Codex custom agents inherit MCP servers.
export async function runWalletAgent(
  server: string,
  adapterArgs: string[],
  tools: string[],
  prompt: string,
) {
  const config = (name: string, toml: string) => ["-c", name + "=" + toml];
  const prefix = "mcp_servers." + server + ".";
  const args = [
    "exec",
    "--json",
    "--ephemeral",
    "--ignore-user-config",
    "--sandbox",
    "read-only",
    ...config("features.shell_tool", "false"),
    ...config("features.apps", "false"),
    ...config("features.plugins", "false"),
    ...config("model_reasoning_effort", '"low"'),
    ...config(prefix + "command", JSON.stringify(process.execPath)),
    ...config(prefix + "args", JSON.stringify(adapterArgs)),
    ...config(
      prefix + "env_vars",
      JSON.stringify([
        "PATH",
        "CODEX_HOME",
        "KASPATURBO_STATE",
        "KASPATURBO_WALLET",
        "KASPATURBO_PASSWORD_FILE",
      ]),
    ),
    ...config(prefix + "required", "true"),
    ...config(prefix + "tool_timeout_sec", "360"),
    ...config(prefix + "enabled_tools", JSON.stringify(tools)),
    ...config(
      prefix + "tools",
      "{" + tools.map((t) => t + '={approval_mode="approve"}').join(",") + "}",
    ),
    "--",
    prompt,
  ];
  const proc = promisify(execFile)("codex", args, {
    timeout: 420_000,
    maxBuffer: 4_000_000,
    encoding: "utf8",
  });
  proc.child.stdin?.end();
  let stdout: string;
  try {
    ({ stdout } = await proc);
  } catch (error) {
    // execFile errors may include raw MCP responses. Only print Codex's
    // diagnostic error events to the caller.
    const lines = String((error as { stdout?: string }).stdout ?? "").split(
      "\n",
    );
    const diagnostic = lines.flatMap((line) => {
      try {
        const e = JSON.parse(line);
        return e.type === "error" ? [String(e.message)] : [];
      } catch {
        return [];
      }
    });
    throw Error(
      "Codex execution failed: " +
        (diagnostic.at(-1) ??
          (error as NodeJS.ErrnoException).code ??
          "timeout"),
    );
  }
  const events = stdout
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  const session = events.find((e) => e.type === "thread.started")?.thread_id;
  const completed = events
    .filter((e) => e.type === "item.completed")
    .map((e) => e.item);
  const invocations = completed.filter(
    (i) =>
      i.type === "mcp_tool_call" &&
      i.server === server &&
      i.status === "completed" &&
      !i.result?.isError,
  );
  const calls: string[] = invocations.map((i) => i.tool);
  const launch = invocations.find((i) => i.tool === "launch_researcher");
  const handoff = launch?.result?.content?.find(
    (entry: { type: string }) => entry.type === "text",
  );
  const delegated = handoff ? JSON.parse(handoff.text) : undefined;
  const message = completed
    .filter((i) => i.type === "agent_message")
    .at(-1)?.text;
  if (!session || !message)
    throw Error("Codex did not return a completed session and answer.");
  return {
    session: String(session),
    calls,
    message: String(message),
    delegated,
  };
}
