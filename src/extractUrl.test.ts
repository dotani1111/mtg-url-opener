import { describe, it, expect } from "vitest";
import { extractMeetingUrl } from "./extractUrl";

// 実データ(icalBuddy の notes)を模した断片。会議 URL は平文で notes 内に現れる。
const meetNotes = `notes: <b>朝会</b><br>
   Google Meet に参加: https://meet.google.com/yrj-bvng-sfa
   電話で参加: (JP) +81 3-4545-0450 PIN: 8897335938004#
   その他の電話番号: https://tel.meet/yrj-bvng-sfa?pin=8897335938004&hs=7
   Meet の詳細: https://support.google.com/a/users/answer/9282720`;

const teamsNotes = `notes: ・議題<br><a href="https://docs.google.com/spreadsheets/d/abc/edit">資料</a>
   参加 Microsoft Teams Meeting
   https://teams.microsoft.com/l/meetup-join/19%3ameeting_xxx%40thread.v2/0?context=%7b%22Tid%22%3a%22yyy%22%7d`;

describe("extractMeetingUrl", () => {
  it("Meet の本物の URL を選ぶ（tel.meet や support は選ばない）", () => {
    const r = extractMeetingUrl(meetNotes);
    expect(r).toEqual({ url: "https://meet.google.com/yrj-bvng-sfa", provider: "Google Meet" });
  });

  it("Teams の meetup-join URL を選ぶ（docs リンクは選ばない）", () => {
    const r = extractMeetingUrl(teamsNotes);
    expect(r?.provider).toBe("Microsoft Teams");
    expect(r?.url.startsWith("https://teams.microsoft.com/l/meetup-join/")).toBe(true);
  });

  it("会議 URL が無ければ null", () => {
    expect(extractMeetingUrl("notes: ランチ。資料 https://docs.google.com/document/d/x")).toBeNull();
  });

  it("会議 URL を一切含まないなら null", () => {
    expect(extractMeetingUrl("お昼")).toBeNull();
  });

  it("Google リダイレクトでラップされた Teams URL も展開して拾う", () => {
    // ラップ版しか無いケース。q= の中に元 URL が percent-encode されている。
    const wrapped =
      "notes: <a href=\"https://www.google.com/url?q=https%3A%2F%2Fteams.microsoft.com%2Fl%2Fmeetup-join%2F19%3Ameeting_zzz&amp;sa=D\">join</a>";
    const r = extractMeetingUrl(wrapped);
    expect(r?.provider).toBe("Microsoft Teams");
  });

  it("ルールの優先順: Zoom と Meet が両方あれば Zoom を優先", () => {
    const text = "https://meet.google.com/aaa-bbb-ccc and https://zoom.us/j/123456789";
    expect(extractMeetingUrl(text)?.provider).toBe("Zoom Meetings");
  });
});
