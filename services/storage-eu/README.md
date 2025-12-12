# Storage-EU
- Назначение: физическое хранение файлов в зоне EU (S3/MinIO совместимое API).
- API: `PUT /objects`, `GET /objects/{id}`, `DELETE /objects/{id}` (защита по service token).
- Данные: объектное хранилище, ключи доступа в Secrets; возможна интеграция с внешним S3.
- Env: `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `REGION=eu`.
- Интеграции: Document-Service (единственный клиент), Audit-Service (операции сохранения/удаления).
- Тесты: upload/download/delete, TTL ссылок, размер/тип файла, шифрование at-rest.

