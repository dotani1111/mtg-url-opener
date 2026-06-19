# mtg-url-opener

macOS の「カレンダー」に同期した Google カレンダーの予定を読み、**会議（Meet / Zoom / Teams 等）の URL を開始数分前に自動で既定ブラウザのタブとして開く**ローカルツール。

Google カレンダーの公式拡張の OAuth が会社の Workspace 管理者にブロックされている、といった環境向け。Google API（OAuth）も iCal フィードも使わず、**OS が同期済みのカレンダーを `icalBuddy` 経由で読む**方式。macOS 純正のカレンダー連携は拡張の OAuth とは別枠で許可されていることが多く、その場合に有効（純正連携ごと禁止されている環境では使えない）。

## 仕組み

```
macOS カレンダー（CalendarAgent がバックグラウンド同期）
   ↓ icalBuddy で予定を読む
parseCalendar → extractMeetingUrl（urlRules で会議 URL だけ抽出）
   ↓ decide（開始 2 分前〜開始まで & 未オープンなら open）
open <url>（既定ブラウザで開く）
   ↑ launchd が 60 秒ごとに実行
```

- ブラウザもカレンダー.app も開いている必要はない（Mac にログインして起きていればよい）。
- 設定値は `src/config.ts`（`leadMinutes` など）。会議サービスの判定は同ファイルの `urlRules`。

## データの扱い

- 予定は **ローカルの macOS カレンダーから読むだけ**で、外部へ送信は一切しない。
- 「すでに開いた予定」の記録だけを `~/Library/Application Support/mtg-url-opener/opened.json` にローカル保存する（同じ会議を二度開かないため。24 時間より古い記録は自動削除）。
- リセットしたいときはこのファイルを削除すればよい。

## 動作環境

- macOS（Apple Silicon 想定。Intel の場合 Homebrew のパスが `/usr/local` になるので `run.sh` の `PATH` を調整）
- Node.js / npm、Homebrew

## セットアップ

### 0. clone

```sh
git clone <このリポジトリのURL> mtg-url-opener
cd mtg-url-opener
```

### 1. macOS カレンダーに Google アカウントを接続

このツールは「macOS のカレンダーに同期済みの予定」を読む。まず対象の Google アカウントを接続する。

1. **システム設定 → インターネットアカウント → アカウントを追加 → Google**
2. 対象アカウントでサインインし、**「カレンダー」を有効**にして追加
3. **カレンダー.app** を開き、左サイドバーにそのアカウントのカレンダーが出たら**チェックを入れる**（オフだと予定が読めない）
4. 予定が出てこない場合は `https://calendar.google.com/calendar/syncselect` で同期対象カレンダーにチェックを入れて保存 → カレンダー.app で `Cmd + R`

> 拡張の OAuth がブロックされていても、この Apple 純正のカレンダー連携は別枠で許可されていることが多い。逆に純正連携ごと管理者が禁止している場合は、この方式も使えない。

### 2. 依存をインストール

```sh
brew install ical-buddy
npm install
```

### 3. カレンダーアクセス権限（TCC）を通す

`icalBuddy` が macOS カレンダーを読むには「カレンダー」アクセス許可が要る。一度ターミナルで動かして許可ダイアログを通す:

```sh
npm run debug
```

「"ターミナル"がカレンダーへのアクセスを求めています」が出たら**許可**。予定一覧と判定結果（OPEN / skip）が表示されれば OK（`debug` は DRY_RUN なので実際にはタブを開かない）。

> この許可はターミナルに対して出る。後で launchd 経由（別プロセス）でも読めるかは §5 のログで別途確認する。

### 4. 動作確認（実際に開くか）

直近 2 分以内に始まる会議があるタイミングで:

```sh
npm start
```

タブが開けば成功。無くても `npm run debug` で `not-due-yet` などの理由が見えればロジックは動いている。

### 5. launchd に登録（60 秒ごとに自動実行）

plist は実行パスを絶対パスで持つ必要がある。テンプレートの `__INSTALL_DIR__` を**現在の clone 先（`$PWD`）に置換**して `~/Library/LaunchAgents/` へ配置する:

```sh
chmod +x run.sh
sed "s|__INSTALL_DIR__|$PWD|g" jp.ec-cube.mtg-url-opener.plist > ~/Library/LaunchAgents/jp.ec-cube.mtg-url-opener.plist
launchctl load ~/Library/LaunchAgents/jp.ec-cube.mtg-url-opener.plist
```

- **動作ログ: `opener.log`**（`run.sh` が全出力をここに流す。毎分 `checked N events …` が追記される）。
  `launchd.out.log` / `launchd.err.log` は通常ほぼ空で、launchd 自体が `run.sh` の起動に失敗したときだけ手掛かりが入る。
- 停止: `launchctl unload ~/Library/LaunchAgents/jp.ec-cube.mtg-url-opener.plist`
- コード変更後は unload → load で反映（設定値の変更は次回 tick から自動反映）。

> `opener.log` が `checked 0 events` ばかり、または権限エラーが出る場合は、launchd 経由（ターミナルとは別プロセス）でカレンダーを読めていない。
> システム設定 → プライバシーとセキュリティ → カレンダー で関連プロセスを許可する。

### 6. カレンダーの同期間隔（任意）

新規予定の取りこぼしを減らすため、カレンダー.app → 設定 → アカウント →「カレンダーを更新」を **5 分ごと**程度にしておくと安心。

## 設定

`src/config.ts`:

| 項目 | 既定 | 意味 |
| --- | --- | --- |
| `leadMinutes` | 2 | 開始の何分前に開くか |
| `graceMinutes` | 5 | 開始を過ぎても開く猶予（スリープ復帰などで tick を逃した時の救済） |
| `calendarSpec` | `eventsToday+1` | icalBuddy の対象期間（複数日範囲で日付付き出力にし、日付境界の取りこぼしを防ぐ） |
| `urlRules` | — | 会議 URL とみなすドメインの判定（上から優先） |

## 開発

```sh
npm test        # vitest（純粋関数の単体テスト）
npm run typecheck
```

## ライセンス / 謝辞

[MIT License](./LICENSE)。

このツールは [crx-gcal-url-opener](https://github.com/Leko/crx-gcal-url-opener)（by Leko）をアイデア元にしています。ありがとうございます。
