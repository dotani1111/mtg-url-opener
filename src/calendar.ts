import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { config } from "./config";

const execFileAsync = promisify(execFile);

export type CalendarEvent = {
  readonly uid: string;
  readonly title: string;
  readonly start: Date;
  readonly text: string; // URL 抽出に使う全文（タイトル + notes など chunk 全体）
};

// 各イベントの先頭に付ける目印。icalBuddy の -b（bullet）で指定する。
const EVENT_MARKER = ">>>EVENT>>>";

// icalBuddy を実行して生テキストを得る。外部コマンド実行（副作用）はここに閉じ込める。
export async function readRawCalendar(): Promise<string> {
  const { stdout } = await execFileAsync(
    "icalBuddy",
    [
      "-nc", // カレンダー名を出さない
      "-uid", // uid 行を出す（再オープン防止のキーに使う）
      "-b", EVENT_MARKER, // 各イベントの先頭マーカー
      "-po", "title,datetime,notes", // 出力プロパティの順
      "-iep", "title,datetime,notes", // 含めるプロパティ
      "-df", "%Y-%m-%d", // 日付フォーマット
      "-tf", "%H:%M", // 時刻フォーマット
      "-nrd", // "today" などの相対表記を使わない
      config.calendarSpec,
    ],
    { maxBuffer: 10 * 1024 * 1024 }
  );
  return stdout;
}

// 生テキストを CalendarEvent[] にパースする純粋関数。
// now は「時刻のみ」表記の予定に今日の日付を補うための基準時刻。
export function parseCalendar(raw: string, now: Date): CalendarEvent[] {
  // 先頭マーカーで分割。最初の要素はマーカー前の空文字なので捨てる。
  const chunks = raw.split(EVENT_MARKER).slice(1);
  return chunks.flatMap((chunk) => {
    const event = parseChunk(chunk, now);
    return event ? [event] : [];
  });
}

function parseChunk(chunk: string, now: Date): CalendarEvent | null {
  const lines = chunk.split("\n");
  const title = (lines[0] ?? "").trim();
  // -po の順に title→datetime→notes と並ぶため、日時は 2 行目。
  // notes 内の時刻表記を拾わないよう、本文全体ではなくこの行だけを見る。
  const start = parseStart(lines[1] ?? "", now);
  if (!start) return null; // 終日予定など、開始時刻が読めないものは対象外

  const uid = chunk.match(/uid:\s*(\S+)/)?.[1] ?? `${title}@${start.toISOString()}`;

  return { uid, title, start, text: chunk };
}

// 日時行から開始時刻を作る。icalBuddy は対象期間で表記を変える:
// - 複数日にまたがる範囲: "2026-06-18 at 09:00 - 09:30"（日付付き）
// - 今日だけの範囲:       "09:00 - 09:30"（時刻のみ）→ 今日の日付を補う
function parseStart(line: string, now: Date): Date | null {
  const full = line.match(/(\d{4})-(\d{2})-(\d{2}) at (\d{1,2}):(\d{2})/);
  if (full) {
    return new Date(
      Number(full[1]), Number(full[2]) - 1, Number(full[3]),
      Number(full[4]), Number(full[5])
    );
  }
  const timeOnly = line.match(/(\d{1,2}):(\d{2})/);
  if (timeOnly) {
    return new Date(
      now.getFullYear(), now.getMonth(), now.getDate(),
      Number(timeOnly[1]), Number(timeOnly[2])
    );
  }
  return null;
}
