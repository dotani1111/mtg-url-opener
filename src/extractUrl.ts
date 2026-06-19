import { urlRules, type UrlRule } from "./config";

export type MeetingUrl = { readonly url: string; readonly provider: string };

// notes は HTML 断片を含むため、最低限のエンティティを戻す。
function decodeEntities(text: string): string {
  return text
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'");
}

// Google カレンダーは外部 URL を https://www.google.com/url?q=<元URL>&... でラップすることがある。
// q パラメータを取り出して元 URL に戻す。多重ラップに備えて安定するまで繰り返す
// （上限を設けて無限ループを防ぐ）。ラップされていなければそのまま返す。
function unwrapGoogleRedirect(url: string): string {
  let current = url;
  for (let i = 0; i < 5; i++) {
    const m = current.match(/^https?:\/\/www\.google\.com\/url\?(?:[^#]*&)?q=([^&]+)/);
    if (!m) break;
    try {
      const decoded = decodeURIComponent(m[1]);
      if (decoded === current) break;
      current = decoded;
    } catch {
      break;
    }
  }
  return current;
}

// テキスト中の URL 候補を抽出する。末尾に紛れた句読点・閉じ括弧は落とす。
function findUrls(text: string): string[] {
  const decoded = decodeEntities(text);
  const matches = decoded.match(/https?:\/\/[^\s"'<>]+/g) ?? [];
  const cleaned = matches.map((u) => u.replace(/[.,;)\]]+$/, ""));
  // ラップ URL は「展開版」と「元の文字列」の両方を候補に含める。
  return cleaned.flatMap((u) => {
    const unwrapped = unwrapGoogleRedirect(u);
    return unwrapped === u ? [u] : [unwrapped, u];
  });
}

// urlRules を優先順に適用し、最初にマッチした会議 URL を返す。無ければ null。
export function extractMeetingUrl(
  text: string,
  rules: readonly UrlRule[] = urlRules
): MeetingUrl | null {
  const urls = findUrls(text);
  for (const rule of rules) {
    for (const url of urls) {
      if (rule.test.test(url)) {
        return { url, provider: rule.provider };
      }
    }
  }
  return null;
}
