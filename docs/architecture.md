# Архитектура GlobalHealthVault

## Микросервисы и роли
- **API-Gateway** — единая точка входа, валидация JWT, rate limiting, маршрутизация к внутренним сервисам.
- **Auth-Service** — выдача/валидация JWT, управление сессиями/refresh, интеграция с IdP при необходимости.
- **User-Profile-Service** — хранение профиля пользователя, страны, разрешённых зон хранения и уровня чувствительности.
- **Policy-Service** — источник правовых политик: матрица (страна пользователя -> разрешённые страны хранения), правила экспорта/импорта данных, уровни чувствительности.
- **Security-Orchestrator** — реализация паттерна Jurisdiction Enforcement Pattern: определяет юрисдикции источника/приёмника, запрашивает правила у Policy-Service, решает allow/deny/redirect, формирует маршрут для Document-Service, регистрирует аудит.
- **Document-Service** — CRUD метаданных документов (имя, тип, ссылка на Storage), вызывает нужный Storage-* сервис по решению Orchestrator, не хранит файлы локально.
- **Storage-EU / Storage-RU / Storage-US** — физическое хранение файлов (объектное S3-совместимое или блоб-хранилище), шифрование at-rest и TLS.
- **Audit-Service** — централизованный журнал действий (успешные/запрещённые/подозрительные), экспорт в SIEM.
- **Monitoring (Prometheus/Grafana)** — сбор метрик из сервисов и кластера.
- **Tracing (Jaeger)** — трейсинг запросов через Gateway->Services.

## Jurisdiction Enforcement Pattern (поток)
1. Пользователь загружает JWT и запрос на загрузку документа через API-Gateway.
2. Gateway валидирует JWT и передаёт запрос в Security-Orchestrator.
3. Orchestrator:
   - определяет юрисдикцию пользователя (User-Profile-Service);
   - определяет целевую зону хранения (по параметрам запроса/профиля);
   - получает применимые правила (Policy-Service);
   - принимает решение: allow/deny/redirect к безопасному Storage;
   - пишет событие в Audit-Service.
4. При allow/redirect Orchestrator сообщает Document-Service куда писать.
5. Document-Service вызывает соответствующий Storage-* сервис для загрузки и сохраняет метаданные (без файла) в своей БД.
6. Audit-Service фиксирует факт завершения операции и результат.

## Данные и хранилища
- Реляционные БД (Postgres StatefulSet) для Auth, User-Profile, Policy, Document, Audit.
- Объектные стореджи на стороне Storage-* (например, MinIO/S3-совместимые) с ключами в Secrets.
- Конфигурации юрисдикций и политик обновляются атомарно через Policy-Service; кешируются в Orchestrator с коротким TTL.

## Безопасность и соответствие
- JWT с коротким TTL и refresh токенами, обязательный TLS между всеми сервисами.
- Шифрование трафика (mTLS внутри кластера), шифрование данных в Storage и в БД (TDE/PGP на приложении).
- Audit обязательный для всех решений allow/deny/redirect; подозрительные события маркируются для SIEM.
- Least privilege: каждый Deployment использует отдельный ServiceAccount с ограниченными RBAC, Secrets подмонтированы только по требованию.

## Наблюдаемость
- Prometheus scrapes с endpoint `/metrics` на всех сервисах, Grafana дашборды: задержки Orchestrator, частота deny, распределение по странам.
- Jaeger с автоматической трассировкой запросов через Gateway; бэгги решения Orchestrator быстро локализуются.

## Масштабирование и отказоустойчивость
- Stateless сервисы (Auth, Orchestrator, Gateway, Document, Policy, Audit API) масштабируются горизонтально.
- Storage-* масштабируется как StatefulSet/Deployment с доступом к объектному стореджу.
- Postgres как StatefulSet с PV; бэкапы по расписанию (CronJob не включён в этот набор манифестов, но предусмотрен).
