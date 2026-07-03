# 訪問看護スケジュール入力アプリ

Renderで公開して、スマホから入力できるアプリです。

## Render設定

```text
Build Command
pip install -r requirements.txt
```

```text
Start Command
python server.py
```

## 公開後のURL

RenderのURLが `https://example.onrender.com` の場合:

```text
スタッフ入力用
https://example.onrender.com/staff/zELc-FUCqp9_uw3tvZqmSlBN/
```

```text
管理者用
https://example.onrender.com/admin/2VSHrcLUK8TVwdKpGWrkZ00S/
```

スタッフ入力用では、スタッフ入力と利用者入力だけ使えます。
管理者用では、管理者ビューとチーム設定も使えます。
