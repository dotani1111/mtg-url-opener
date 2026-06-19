// 会議 URL の判定ルール（元リポジトリ crx-gcal-url-opener の src/config.ts から移植）。
// 「どのドメインを会議 URL とみなすか」はロジックではなくデータとして外に出しておく。
export type UrlRule = { readonly test: RegExp; readonly provider: string };

// 上から順に判定し、最初にマッチした URL を採用する（=優先順）。
export const urlRules: readonly UrlRule[] = [
  // j = join, w = webinar
  { test: /^https:\/\/(?:[^.]+\.)?zoom\.us\/[jw]\//, provider: "Zoom Meetings" },
  { test: /^https:\/\/teams\.microsoft\.com\/l\/meetup-join\//, provider: "Microsoft Teams" },
  { test: /^https:\/\/\d+\.webex\.com\/\d+\/j\.php/, provider: "WebEx" },
  { test: /^https:\/\/\w+\.my\.webex\.com\/\w+\.my\/j\.php/, provider: "WebEx" },
  { test: /^https:\/\/chime\.aws\//, provider: "Amazon Chime" },
  { test: /^https:\/\/vc-jp\.larksuite\.com\/j\//, provider: "Lark" },
  { test: /^https:\/\/app\.slack\.com\/huddle\//, provider: "Slack Huddle" },
  { test: /^https:\/\/meet\.google\.com\//, provider: "Google Meet" },
];

export const config = {
  // 開始の何分前に開くか
  leadMinutes: 2,
  // 開始時刻を過ぎても、この分数までは開く（スリープ復帰などの取りこぼし救済）
  graceMinutes: 0,
  // icalBuddy に渡す対象期間（today = 今日 0:00〜24:00 の予定）
  calendarSpec: "eventsToday",
} as const;
