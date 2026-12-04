# ShifoYo'l Telegram Mini App (`apps/webapp`)

Vite + React SPA that mirrors the patient mobile booking experience inside Telegram.

## Local

```bash
cp .env.example .env
# VITE_API_URL=http://localhost:8080
pnpm dev
```

Telegram requires **HTTPS** for production Mini Apps. Point BotFather Web App URL / `WEBAPP_URL` at the deployed `dist/` host.

## Auth flow

1. User completes phone (+ profile) in `apps/telegram-bot`
2. Bot upserts Patient via `POST /v1/patients/auth/telegram-bot`
3. Mini App opens → sends `initData` to `POST /v1/patients/auth/telegram-webapp` → patient JWT
