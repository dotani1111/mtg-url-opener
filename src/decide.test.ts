import { describe, it, expect } from "vitest";
import { decide, eventKey } from "./decide";
import { config } from "./config";
import type { CalendarEvent } from "./calendar";

// テスト用の予定を作る。text には Meet URL を入れておく。
function event(start: Date, overrides: Partial<CalendarEvent> = {}): CalendarEvent {
  return {
    uid: "uid-1@google.com",
    title: "MTG",
    start,
    text: "Google Meet に参加: https://meet.google.com/aaa-bbb-ccc",
    ...overrides,
  };
}

const start = new Date(2026, 5, 18, 14, 0); // 2026-06-18 14:00 local
const min = (n: number) => new Date(start.getTime() + n * 60_000);

describe("decide", () => {
  it("リード時間より前なら not-due-yet", () => {
    const d = decide(event(start), min(-config.leadMinutes - 1), new Set());
    expect(d).toMatchObject({ kind: "skip", reason: "not-due-yet" });
  });

  it("開始 leadMinutes 前ちょうどなら open", () => {
    const d = decide(event(start), min(-config.leadMinutes), new Set());
    expect(d.kind).toBe("open");
    if (d.kind === "open") {
      expect(d.url).toBe("https://meet.google.com/aaa-bbb-ccc");
      expect(d.provider).toBe("Google Meet");
    }
  });

  it("graceMinutes 以内の遅れなら open（取りこぼし救済）", () => {
    const d = decide(event(start), min(config.graceMinutes), new Set());
    expect(d.kind).toBe("open");
  });

  it("graceMinutes を超えて過ぎていたら already-started", () => {
    const d = decide(event(start), min(config.graceMinutes + 1), new Set());
    expect(d).toMatchObject({ kind: "skip", reason: "already-started" });
  });

  it("既に開いた key なら already-opened", () => {
    const e = event(start);
    const d = decide(e, min(-1), new Set([eventKey(e)]));
    expect(d).toMatchObject({ kind: "skip", reason: "already-opened" });
  });

  it("会議 URL が無ければ no-meeting-url", () => {
    const d = decide(event(start, { text: "ランチ" }), min(-1), new Set());
    expect(d).toMatchObject({ kind: "skip", reason: "no-meeting-url" });
  });

  it("eventKey は uid と開始時刻で決まる（定期予定の別インスタンスを区別）", () => {
    const a = event(new Date(2026, 5, 18, 10, 0));
    const b = event(new Date(2026, 5, 19, 10, 0));
    expect(eventKey(a)).not.toBe(eventKey(b));
  });
});
