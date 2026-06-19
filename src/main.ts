import { readRawCalendar, parseCalendar } from "./calendar";
import { decide, type Decision } from "./decide";
import { loadOpened, saveOpened } from "./state";
import { openUrl } from "./open";

const DEBUG = process.env.DEBUG === "1"; // icalBuddy 生出力と全判定を表示
const DRY_RUN = process.env.DRY_RUN === "1"; // 実際には開かず・状態も保存しない

function log(message: string): void {
  console.log(`[${new Date().toISOString()}] ${message}`);
}

async function main(): Promise<void> {
  const raw = await readRawCalendar();
  if (DEBUG) {
    console.log("===== icalBuddy raw =====\n" + raw + "\n=========================");
  }

  const now = new Date();
  const events = parseCalendar(raw, now);
  const opened = await loadOpened();
  const openedKeys = new Set(opened.keys());

  const decisions = events.map((e) => decide(e, now, openedKeys));

  if (DEBUG) {
    for (const d of decisions) {
      log(
        d.kind === "open"
          ? `=> OPEN  [${d.provider}] ${d.title}  ${d.url}`
          : `=> skip  (${d.reason}) ${d.title}`
      );
    }
  }

  const toOpen = decisions.filter(
    (d): d is Extract<Decision, { kind: "open" }> => d.kind === "open"
  );

  const openedUrls = new Set<string>();
  for (const d of toOpen) {
    // 同じ URL が複数の予定に出ても 1 回だけ開く。
    if (!openedUrls.has(d.url)) {
      log(`open [${d.provider}] ${d.title} -> ${d.url}`);
      if (!DRY_RUN) {
        await openUrl(d.url);
      }
      openedUrls.add(d.url);
    }
    // 開いた印は重複 URL でも各予定に付け、次回以降の再オープンを防ぐ。
    opened.set(d.key, d.start.toISOString());
  }

  // 毎回 1 行残す。launchd 経由でカレンダーが読めているかの確認（心拍）も兼ねる。
  // "checked 0 events" が続くなら同期切れか TCC 権限不足を疑う。
  log(`checked ${events.length} events, opened ${openedUrls.size}`);

  if (!DRY_RUN) {
    await saveOpened(opened, now);
  }
}

main().catch((err) => {
  log(`ERROR: ${err instanceof Error ? (err.stack ?? err.message) : String(err)}`);
  process.exitCode = 1;
});
