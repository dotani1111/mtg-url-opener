// 会議 URL の判定ルール。crx-gcal-url-opener (by Leko) を参考にしている（謝辞は LICENSE / README）。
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
  // 開始時刻を過ぎても、この分数までは開く。launchd の tick は best-effort で
  // スリープ復帰や高負荷で間引かれるため、窓を 0 にすると 1 回の取りこぼしで恒久的に開かなくなる。
  graceMinutes: 5,
  // icalBuddy に渡す対象期間。複数日にまたがる範囲を指定すると icalBuddy が
  // 常に「日付付き」で出力するため、深夜 0 時台の予定の日付推定が不要になり、
  // 日付境界をまたぐリード時間でも翌日分を先に拾える。
  calendarSpec: "eventsToday+1",
} as const;
