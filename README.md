# 薄荷飴 サイトプラグイン（Siki）

Siki で [薄荷飴](http://ame.hacca.jp/)（ame.hacca.jp）の「スレ立て履歴」を開くためのサイトプラグインです。5ch の BE 基礎番号ごとに、その人が立てたスレッドの一覧を板として表示します。閲覧専用です。

> **注意**: サイトプラグインは Siki 本体と同じ権限で動作します。このプラグインが行うのは、ame.hacca.jp のスレ立て履歴（テキスト版）と、5ch の BE のプロフィールページ（板名に使う名前）の取得だけです。ファイル操作や子プロセスの起動はしません。

## 導入

Siki の「設定 › プラグイン › サイトプラグイン」の「登録一覧」から「薄荷飴」を導入します。

以前の Siki に内蔵されていた薄荷飴の対応は、このプラグインに置き換わりました。

## 対応する URL

| URL | 開くもの |
| --- | --- |
| `http(s)://ame.hacca.jp/sasss/log-be2.cgi?i=<BE 基礎番号>` | その BE のスレ立て履歴（スレッド一覧） |

## 動作

- スレ立て履歴のテキスト版（`&mode=text`、Shift_JIS）を読みます。全件を一覧にします。
- 一覧の各行は 5ch のスレッドを指します。行を開くと、Siki の 5ch の対応でスレッドが開きます。このプラグイン自身はスレッドを持ちません。
- スレッドのタイトルの末尾に `@<板>` を付けます（板名の列は既定で表示されないため）。板名の列にも板を入れます。
- 板名は、5ch の BE のプロフィールの名前を使って `<名前>/be:<番号>` にします。名前が「名無しさん」のときや取れないときは `be:<番号>` です。
- 記録がない BE 基礎番号は「見つからない」として表示します。
- 5ch のドメインが変わったら、BE のプロフィールの取得先（`src/index.ts` の `BE_ORIGIN`）を更新します。

## 開発

Node.js 20 以降が必要です。

| コマンド | 内容 |
| --- | --- |
| `npm test` | `test/` の試験を実行します。手で書いた小さなデータを使い、ネットワークには接続しません。 |
| `npm run typecheck` | TypeScript の型を検査します。 |
| `npm run build` | `dist/index.js` を作ります。 |
| `npm run validate` | ビルドしたうえで、package.json と `dist/index.js` を Siki と同じ規則で検査します。 |
| `npm run pack` | 配布用の `release/hacca-<version>.siki-site.zip` を作り、SHA-256 を表示します。 |

`v1.0.0` のようなタグを push すると、GitHub Actions（`release.yml`）が zip を作って Release に添付します。新しい版は、登録一覧（[sikiapp/siki-site-plugins](https://github.com/sikiapp/siki-site-plugins)）の `index.json` の `versions` に追加します。

SDK は npm の [`@romtenma/siki-site-plugin-sdk`](https://www.npmjs.com/package/@romtenma/siki-site-plugin-sdk) を使います。プラグインが SDK から使うのは型だけで、`dist/index.js` には `src/index.ts` のコードだけが入ります。

## ライセンス

MIT
