import { describe, it, expect } from "vitest";
import { parseCalendar } from "./calendar";

const now = new Date(2026, 5, 18, 12, 0); // 時刻のみ表記の日付補完用の基準

// icalBuddy 実出力を模した生テキスト（-b ">>>EVENT>>>", 日付付き＝複数日範囲時）。
const rawWithDate = `>>>EVENT>>>朝会
    2026-06-18 at 10:00 - 10:30
    notes: Google Meet に参加: https://meet.google.com/yrj-bvng-sfa
    uid: aaa@google.com
>>>EVENT>>>お昼
    2026-06-18 at 12:00 - 13:00
    uid: bbb@google.com
>>>EVENT>>>明日の会議
    2026-06-19 at 09:00 - 09:30
    notes: https://meet.google.com/zzz-zzzz-zzz
    uid: ccc@google.com
`;

describe("parseCalendar", () => {
  it("マーカーで分割して各予定をパースする", () => {
    const events = parseCalendar(rawWithDate, now);
    expect(events).toHaveLength(3);
  });

  it("日付付き表記から開始時刻を正しく作る", () => {
    const [asagao] = parseCalendar(rawWithDate, now);
    expect(asagao?.title).toBe("朝会");
    expect(asagao?.start.getTime()).toBe(new Date(2026, 5, 18, 10, 0).getTime());
    expect(asagao?.uid).toBe("aaa@google.com");
  });

  it("翌日の予定は基準日(now)ではなく出力の日付で作る", () => {
    const events = parseCalendar(rawWithDate, now);
    const tomorrow = events.find((e) => e.title === "明日の会議");
    expect(tomorrow?.start.getTime()).toBe(new Date(2026, 5, 19, 9, 0).getTime());
  });

  it("時刻のみ表記(日付なし)は基準日(now)を補う", () => {
    const raw = `>>>EVENT>>>今日だけ範囲の会議
    14:00 - 14:30
    uid: ddd@google.com`;
    const [e] = parseCalendar(raw, now);
    expect(e?.start.getTime()).toBe(new Date(2026, 5, 18, 14, 0).getTime());
  });

  it("開始時刻が読めない予定(終日など)は除外する", () => {
    const raw = `>>>EVENT>>>終日の予定
    notes: 何か
    uid: eee@google.com`;
    expect(parseCalendar(raw, now)).toHaveLength(0);
  });
});
