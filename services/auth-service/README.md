# Auth-Service
- Назначение: регистрация/логин, выдача access/refresh JWT, revoke по jti, MFA (опционально).
- API (пример): `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`.
- Данные: users, credentials (argon2/bcrypt hash), token_denylist, login_audit.
- Env: `JWT_SECRET`, `JWT_TTL`, `REFRESH_TTL`, `DB_URL`, `RATE_LIMIT`, `MFA_ISSUER`.
- Интеграции: Audit-Service (события входа), API-Gateway (валидация), User-Profile-Service (создание профиля).
- Тесты: ≥80% покрытие; юнит (auth flow), интеграция (JWT валидация, revoke), нагрузочные (rate limit).

