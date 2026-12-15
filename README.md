# LIFE QUEST

30歳に向けた、スマートフォン用の習慣・スキル記録アプリ。静的な `index.html` で動き、アカウントやバックエンドは不要です。

- 初期値、クエスト、体重、テスト結果は現在のブラウザに保存されます。別端末には自動同期しません。
- iPhoneのSafariとホーム画面版で記録が引き継がれない場合は、LOGからJSONを出力して復元してください。
- 履歴の入ったJSONは個人データです。公開リポジトリには置かないでください。

## ローカル確認

`python3 -m http.server 8000` を実行し、`http://localhost:8000/` を開きます。保存先はURLのオリジンごとに分かれます。

## ブラウザテスト

Node.js 20以上とPlaywrightを使います。テスト自体に本番データは不要です。

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium webkit
node tests/mobile-smoke.cjs
LIFEQUEST_BROWSER=webkit node tests/mobile-smoke.cjs
```

狭い画面でのレイアウト、クエスト記録、保存継続、日付の切り替わり、壊れたデータの保護、バックアップの出力と復元を確認します。公開後には、iPhoneのSafariとホーム画面版でも試してください。
