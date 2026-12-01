// The `codex app-server` child: the shared JSON-RPC stdio process (../jsonrpc.ts), without
// the `jsonrpc` field (app-server leaves it out). `ws`: a remote daemon behind `codex app-server proxy`.
// DeepSeek's ACP agent reuses it with its own label and the `jsonrpc` field.
import { JsonRpcProcess, RpcError } from "../jsonrpc.ts";

export { RpcError as CodexRpcError };
export type { ExitInfo, RequestId } from "../jsonrpc.ts";

export class CodexProcess extends JsonRpcProcess {
  constructor(opts: { command: string; args: string[]; cwd: string; env: NodeJS.ProcessEnv; ws?: boolean; label?: string; jsonrpc?: boolean }) {
    super({ ...opts, label: opts.label ?? "Codex", jsonrpc: opts.jsonrpc ?? false });
  }
}
