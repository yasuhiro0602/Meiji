# 明治生のミカタ — ネイティブ土台（初回 TestFlight 用）

2026-12-24、MIKATA flight checklist に沿って生成コマンドから新規構築した。
他大学のファイルのコピーではなく、生成→値監査（audit_native_vs_sophia.py）で
上智の確定値に合わせた土台。監査の hard な食い違いは残り1件だけ（下記）。

## 確定値
- Bundle ID: `com.meiji.mikata` / アプリ名: 明治生のミカタ / バージョン 1.0
- Team: 58RP7QNSTN（HYUTA MIWA）
- プロビジョニングプロファイル名（想定）: `Meiji Mikata App Store`
  （ポータルでこの名前で作ること。違う名前で作ったら pbxproj と
  .github/workflows/ios-release.yml の PROFILE_NAME をその名前に直す）
- Firebase: 上智と共有プロジェクト `yotuya-b7aa2`（Web と同じ）
- スプラッシュ背景 / WebView 背景: #472F6D（明治スプラッシュの地色）
- skipNativeAuth: true、CapacitorHttp は無効のまま（有効化はログイン破壊）
- launchShowDuration は未設定（0 にするとスプラッシュ保持が無効化される）

## 残っている前提（康裕／チーム側の作業）
1. GitHub リポジトリ作成（このフォルダ一式がルートになる）
2. Firebase コンソール（プロジェクト yotuya-b7aa2）で iOS アプリを登録
   （Bundle ID: com.meiji.mikata）→ GoogleService-Info.plist をダウンロードし
   `native/ios/App/App/GoogleService-Info.plist` に配置する。
   ※配置されたら、plist の REVERSED_CLIENT_ID を Info.plist の
   CFBundleURLTypes へ追加する作業が別途必要（ジュリアン側）。
   仮ファイルの push は check-native-prereqs.sh が CI で弾く。
3. Apple Developer ポータルで App ID（com.meiji.mikata、Sign in with Apple
   有効）と App Store プロビジョニングプロファイル
   （名前: Meiji Mikata App Store）を作成する。
4. App Store Connect でアプリを作成（名前は短く「明治生のミカタ」）。
5. リポジトリ Secrets の登録（他大学と同じ7点）:
   BUILD_CERTIFICATE_BASE64 / P12_PASSWORD / BUILD_PROVISION_PROFILE_BASE64 /
   KEYCHAIN_PASSWORD / ASC_KEY_ID / ASC_ISSUER_ID / ASC_API_KEY_BASE64

## Web 側の既知の残件（ネイティブとは別）
- Web 版ログインは未通過のまま: 共有キーの許可リストに
  meiji-no-mikata.sophianlife.workers.dev が無く（実測 403）、Auth の
  承認ドメインにも未追加。ネイティブ側の Capacitor オリジンは実測 200
  （許可済み）なので、アプリ内ログインの前提はそちらは揃っている。

## ビルド
GitHub Actions の「iOS release (signed IPA)」を手動実行（workflow_dispatch）。
ビルド番号は実行番号がそのまま入る。Re-run は旧ファイルを使うので、
修正後は必ず新規 Run を使うこと。
