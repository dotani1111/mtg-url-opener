import { config } from "./config";
import { extractMeetingUrl } from "./extractUrl";
import type { CalendarEvent } from "./calendar";

// 「このイベントを今どうするか」を、全分岐をタグ付きで表した判別共用体。
export type SkipReason =
  | "no-meeting-url" // 会議 URL が見つからない
  | "not-due-yet" // まだ開く時刻ではない
  | "already-started" // 開始時刻（+猶予）を過ぎている
  | "already-opened"; // すでに開いた

export type Decision =
  | {
      readonly kind: "open";
      readonly key: string;
      readonly url: string;
      readonly provider: string;
      readonly title: string;
      readonly start: Date;
    }
  | { readonly kind: "skip"; readonly title: string; readonly reason: SkipReason };

// 再オープン防止のキー。同じ予定（uid）でも開始時刻が違えば別物として扱う（定期予定対策）。
export function eventKey(event: CalendarEvent): string {
  return `${event.uid}__${event.start.toISOString()}`;
}

export function decide(
  event: CalendarEvent,
  now: Date,
  openedKeys: ReadonlySet<string>
): Decision {
  const meeting = extractMeetingUrl(event.text);
  if (!meeting) {
    return { kind: "skip", title: event.title, reason: "no-meeting-url" };
  }

  const key = eventKey(event);
  if (openedKeys.has(key)) {
    return { kind: "skip", title: event.title, reason: "already-opened" };
  }

  const t = now.getTime();
  const openFrom = event.start.getTime() - config.leadMinutes * 60_000;
  const openUntil = event.start.getTime() + config.graceMinutes * 60_000;

  if (t < openFrom) {
    return { kind: "skip", title: event.title, reason: "not-due-yet" };
  }
  if (t > openUntil) {
    return { kind: "skip", title: event.title, reason: "already-started" };
  }
  return {
    kind: "open",
    key,
    url: meeting.url,
    provider: meeting.provider,
    title: event.title,
    start: event.start,
  };
}
