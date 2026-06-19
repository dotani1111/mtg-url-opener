import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

// macOS の `open` で URL を既定ブラウザの新規タブとして開き、ブラウザを前面に出す。
export async function openUrl(url: string): Promise<void> {
  await execFileAsync("open", [url]);
}
