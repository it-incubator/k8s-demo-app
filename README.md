# k8s-demo-app

Маленькое приложение для видео «Kubernetes с нуля на двух VPS». Нужно только затем, чтобы было что запускать в кластере.

| Папка | Что это | Образ |
|---|---|---|
| `front/` | Vite + React + TypeScript, одна страница | `ghcr.io/it-incubator/k8s-demo-front` |
| `back/` | NestJS, `GET /api/hello` и `GET /api/health` | `ghcr.io/it-incubator/k8s-demo-back` |

Страница раз в 1,5 секунды спрашивает бэкенд и показывает: имя Pod'а, сервер (node), версию, значение из ConfigMap (`APP_MODE`) и замаскированное значение из Secret (`API_KEY`). Так наглядно видно балансировку между репликами и то, как настройки попадают в приложение.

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
