# User-Profile-Service
- Назначение: хранение профиля пользователя, страны, разрешённых зон хранения, согласий.
- API: `GET/PUT /profiles/{userId}`, `GET /profiles/{userId}/jurisdiction`, `PUT /profiles/{userId}/consents`.
- Данные: country_code, allowed_storage_zones, sensitivity_level, consents, updated_at.
- Env: `DB_URL`, `AUDIT_URL`, `SERVICE_JWT_PUBLIC_KEY`.
- Интеграции: Security-Orchestrator (определение юрисдикции), Audit-Service (изменения профиля), Auth-Service (создание профиля после регистрации).
- Тесты: ≥80% покрытие; юнит (валидация полей), контракт с Orchestrator, миграции БД.

