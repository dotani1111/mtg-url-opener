import { homedir } from "node:os";
import { join } from "node:path";
import { mkdir, readFile, writeFile } from "node:fs/promises";

// 「いつどの予定を開いたか」を残し、同じ予定を二度開かないようにする。
const STATE_DIR = join(homedir(), "Library", "Application Support", "mtg-url-opener");
const STATE_FILE = join(STATE_DIR, "opened.json");

// key -> 開いた予定の開始時刻(ISO)。古いものを捨てるために値として開始時刻を持つ。
type OpenedRecord = Record<string, string>;

function isNotFound(err: unknown): boolean {
  return (
    typeof err === "object" && err !== null && "code" in err && err.code === "ENOENT"
  );
}

export async function loadOpened(): Promise<Map<string, string>> {
  try {
    const json = await readFile(STATE_FILE, "utf8");
    return new Map(Object.entries(JSON.parse(json) as OpenedRecord));
  } catch (err) {
    // ファイル未作成（初回）は想定内なので静かに空集合。
    // それ以外（破損 JSON・権限など）は「全件を未オープン扱い→全部開き直す」という
    // 危険な挙動につながるため、必ずログに残してからフォールバックする。
    if (!isNotFound(err)) {
      console.error(
        `[${new Date().toISOString()}] WARN: failed to read state, treating as empty: ` +
          `${err instanceof Error ? err.message : String(err)}`
      );
    }
    return new Map();
  }
}

// 24 時間より古いエントリは捨ててから保存する（無限肥大の防止）。
export async function saveOpened(opened: Map<string, string>, now: Date): Promise<void> {
  const cutoff = now.getTime() - 24 * 60 * 60_000;
  const fresh: OpenedRecord = {};
  for (const [key, startIso] of opened) {
    if (new Date(startIso).getTime() >= cutoff) {
      fresh[key] = startIso;
    }
  }
  await mkdir(STATE_DIR, { recursive: true });
  await writeFile(STATE_FILE, JSON.stringify(fresh, null, 2), "utf8");
}
