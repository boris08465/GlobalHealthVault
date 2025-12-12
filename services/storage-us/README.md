# Storage-US
- Назначение: физическое хранение файлов в зоне US, соответствие HIPAA.
- API: `PUT /objects`, `GET /objects/{id}`, `DELETE /objects/{id}`.
- Env: `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `REGION=us`.
- Интеграции: Document-Service, Audit-Service; поддержка signed URL с коротким TTL.
- Тесты: HIPAA hardening (TLS, шифрование, аудиты), контроль типов файлов, лимиты размера.

