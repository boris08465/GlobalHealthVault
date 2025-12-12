# API-Gateway
- Назначение: единая точка входа, валидация JWT, rate limiting, маршрутизация к внутренним сервисам.
- Поддержка CORS, ограничение размеров загрузок, добавление trace-id, метрики `/metrics`.
- Маршруты: `/auth/*` -> Auth-Service; `/profiles/*` -> User-Profile; `/documents/*` -> Security-Orchestrator->Document; `/audit/*` -> Audit (admin).
- Безопасность: валидация подписи JWT, проверка ролей, mTLS к внутренним сервисам, защита от upload abuse.
- Env: `AUTH_PUBLIC_KEY`, `RATE_LIMIT`, `MAX_BODY_SIZE_MB`, `ALLOWED_ORIGINS`, `UPSTREAM_TIMEOUT`.
- Тесты: rate limit, JWT валидация, корректная маршрутизация, метрики/health.

