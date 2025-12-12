# Policy-Service
- Назначение: источник нормативных политик (страна → разрешённые зоны хранения, ограничения экспорта, чувствительность).
- API: `GET /policies/{country}`, `PUT /policies/{country}`, `GET /policies/version`, `POST /policies/validate`.
- Данные: policy_matrix, sensitivity_levels, policy_version, updated_by.
- Env: `DB_URL`, `AUDIT_URL`, `SCHEMA_PATH`, `ADMIN_TOKEN`.
- Интеграции: Security-Orchestrator (загрузка правил), Audit-Service (изменения политик), Admin UI.
- Тесты: ≥80% покрытие; валидация схемы, версионирование, конкурентные обновления.

