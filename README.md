# gcal-mac-opener

macOS の「カレンダー」に同期した Google カレンダーの予定を読み、**会議（Meet / Zoom / Teams 等）の URL を開始数分前に自動で既定ブラウザのタブとして開く**ローカルツール。

会社の Workspace 管理者が拡張機能の OAuth をブロックしている環境向け。Google API（OAuth）も iCal フィードも使わず、**OS が同期済みのカレンダーを `icalBuddy` 経由で読む**ため、管理者のアプリブロックの外側で動く。

## 仕組み

```
macOS カレンダー（CalendarAgent がバックグラウンド同期）
   ↓ icalBuddy で今日の予定を読む
parseCalendar → extractMeetingUrl（urlRules で会議 URL だけ抽出）
   ↓ decide（開始 2 分前〜開始まで & 未オープンなら open）
open <url>（既定ブラウザで開く）
   ↑ launchd が 60 秒ごとに実行
```

- ブラウザもカレンダー.app も開いている必要はない（Mac にログインして起きていればよい）。
- 設定値は `src/config.ts`（`leadMinutes` など）。会議サービスの判定は同ファイルの `urlRules`。

## セットアップ

### 1. 依存をインストール

```sh
brew install ical-buddy      # 未インストールなら
cd ~/dev/gcal-mac-opener
npm install
```

### 2. カレンダーアクセス権限（TCC）を通す

`icalBuddy` が macOS カレンダーを読むには「カレンダー」アクセス許可が要る。一度ターミナルで動かして許可ダイアログを通す:

```sh
npm run debug
```

「"ターミナル"がカレンダーへのアクセスを求めています」が出たら**許可**。
予定一覧と判定結果（OPEN / skip）が表示されれば OK。
※ `debug` は DRY_RUN なので実際にタブは開かない。

### 3. 動作確認（実際に開くか）

直近 2 分以内に始まる会議があるタイミングで:

```sh
npm start
```

タブが開けば成功。無くても `npm run debug` で `not-due-yet` などの理由が見えればロジックは動いている。

### 4. launchd に登録（60 秒ごとに自動実行）

```sh
chmod +x run.sh
cp jp.ec-cube.gcal-opener.plist ~/Library/LaunchAgents/
launchctl load ~/Library/LaunchAgents/jp.ec-cube.gcal-opener.plist
```

- ログ: `opener.log`（アプリ側）, `launchd.out.log` / `launchd.err.log`（launchd 側）
- 停止: `launchctl unload ~/Library/LaunchAgents/jp.ec-cube.gcal-opener.plist`
- コード変更後は unload → load で反映。

> launchd 経由でカレンダーが読めない（`opener.log` が空 or 権限エラー）の場合は、
> システム設定 → プライバシーとセキュリティ → カレンダー で関連プロセスを許可する。

### 5. カレンダーの同期間隔（任意）

新規予定の取りこぼしを減らすため、カレンダー.app → 設定 → アカウント →「カレンダーを更新」を **5 分ごと**程度にしておくと安心。

## 設定

`src/config.ts`:

| 項目 | 既定 | 意味 |
| --- | --- | --- |
| `leadMinutes` | 2 | 開始の何分前に開くか |
| `graceMinutes` | 0 | 開始を過ぎても開く猶予（スリープ復帰の救済） |
| `calendarSpec` | `eventsToday` | icalBuddy の対象期間 |
| `urlRules` | — | 会議 URL とみなすドメインの判定（上から優先） |
