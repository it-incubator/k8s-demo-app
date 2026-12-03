# k8s-demo-app

Маленькое приложение для видео «Kubernetes с нуля на двух VPS». Нужно только затем, чтобы было что запускать в кластере.

| Папка | Что это | Образ |
|---|---|---|
| `front/` | Vite + React + TypeScript, одна страница | `ghcr.io/it-incubator/k8s-demo-front` |
| `back/` | NestJS: `GET /api/hello`, `GET /api/pods`, `GET /api/health` | `ghcr.io/it-incubator/k8s-demo-back` |

Страница рисует кластер: сервера и Pod'ы на них (синие — фронтенд, зелёные — бэкенд). Раз в 1,5 секунды она отправляет запрос бэкенду, и по диаграмме летит точка: Браузер → Ingress → Pod; Pod, который ответил, вспыхивает, на карточке растёт счётчик. Рядом лог запросов и ответ бэкенда (Pod, сервер, `APP_MODE` из ConfigMap и замаскированный `API_KEY` из Secret). Так видно балансировку между репликами, масштабирование, удаление Pod'ов и обновление версии.

## Как страница узнаёт о Pod'ах

`GET /api/pods` бэкенд отвечает данными из **Kubernetes API**: с токеном своего ServiceAccount он запрашивает `GET /api/v1/namespaces/<ns>/pods` и оставляет семь полей:

```json
{ "inCluster": true, "pods": [ { "name": "back-d59cc5dcd-4pm26", "app": "back", "node": "k8s-worker", "phase": "Running", "ready": true, "terminating": false, "version": "v1.0.0" } ] }
```

Для этого бэкенду нужны права `get` и `list` на Pod'ы (`ServiceAccount`, `Role`, `RoleBinding` лежат в манифесте бэкенда). Вне Kubernetes токена нет, бэкенд отвечает `inCluster: false`, и страница рисует только те Pod'ы, что уже ответили.

## Переменные бэкенда

| Переменная | Откуда в Kubernetes | Зачем |
|---|---|---|
| `APP_VERSION` | зашита в образ при сборке | версия на странице |
| `APP_MODE` | ConfigMap | пример обычной настройки |
| `API_KEY` | Secret | пример секрета (на странице показывается маскированным) |
| `NODE_NAME` | downward API (`spec.nodeName`) | на каком сервере запущен Pod |
| `PORT` | — | порт, по умолчанию `3000` |

## Локальный запуск

```bash
cd back && pnpm install && pnpm build && pnpm start      # http://localhost:3000/api/hello
cd front && pnpm install && pnpm dev                     # http://localhost:5173, /api проксируется на :3000
cd back && pnpm test                                     # smoke-тест бэкенда
```

## Образы и CI

Workflow `.github/workflows/build.yml` собирает оба образа и публикует их в GHCR:

- пуш в `main` → теги `latest` и `sha-<коммит>`;
- git-тег `v1.0.0` → тег образа `v1.0.0` (версию видно на странице).

```bash
git tag v1.0.0 && git push origin v1.0.0
```
