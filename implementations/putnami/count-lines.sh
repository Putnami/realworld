#!/usr/bin/env bash
# Non-blank lines per area of the hand-written code. Run from conduit/: bash ../count-lines.sh
c() { cat "$@" 2>/dev/null | grep -cv '^\s*$'; }
echo "API (src/api)                  $(c $(find src/api -name '*.ts'))"
echo "Pages (src/app, src/ui, app.css) $(c $(find src/app src/ui -name '*.ts*') public/app.css)"
echo "Domain (services, queries, lib) $(c src/*/*.service.ts src/*/*.query.ts src/articles/editor.form.ts src/lib/*.ts)"
echo "Database (tables, migrations, seed) $(c src/*/*.table.ts src/seed/*.ts)"
echo "Auth (src/auth)                $(c src/auth/*.ts)"
echo "Config (main, serve, putnami.json, conf, playwright) $(c src/main.ts src/serve.ts putnami.json conf/.env.yaml ../playwright.config.ts)"
echo "Tests (test/)                  $(c test/*.ts)"
echo "Total                          $(c $(find src test -name '*.ts*') public/app.css putnami.json conf/.env.yaml ../playwright.config.ts)"
