# Document-Service
- Назначение: управляет метаданными документов, вызывает Storage-* для физического хранения; сам файлы не хранит.
- API: `POST /documents` (создать + маршрут в Storage), `GET /documents`, `GET /documents/{id}`, `DELETE /documents/{id}`.
- Поток: получает разрешение/маршрут от Security-Orchestrator -> вызывает соответствующий Storage -> сохраняет метаданные (id, owner, storage_zone, hash, size, type, signed_url_expire_at).
- Env: `DB_URL`, `ORCHESTRATOR_URL`, `AUDIT_URL`, `MAX_FILE_SIZE_MB`.
- Интеграции: Security-Orchestrator (решение), Storage-* (файлы), Audit-Service (операции).
- Тесты: интеграция Orchestrator->Storage, проверка метаданных и подписей, откат при ошибках Storage.

