# Audit-Service
- Назначение: централизованный журнал операций (allow/deny/redirect, входы, ошибки).
- API: `POST /audit` (batch), `GET /audit` (фильтры: userId, decision, service), `GET /audit/{id}`.
- Данные: append-only таблица (id, timestamp, actor, service, decision, policy_version, trace_id, payload_hash).
- Env: `DB_URL`, `RETENTION_DAYS`, `SIEM_WEBHOOK`, `HASH_SALT`.
- Интеграции: все сервисы отправляют события; экспорт в SIEM через webhook/stream.
- Тесты: вставка/чтение, неизменяемость записей (hash-chain), нагрузка на batch insert.

