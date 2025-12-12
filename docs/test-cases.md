# Тест-кейсы GlobalHealthVault

## Jurisdiction Enforcement (allow/deny/redirect)
- **EU user uploads to EU storage** -> allow, audit success, storage=EU.
- **EU user uploads to US storage** -> deny, причина GDPR export block, файл не сохраняется.
- **US user uploads to CN storage (запрещено политикой)** -> deny, audit со статусом blocked.
- **US user uploads без явной зоны, разрешён redirect -> EU** -> redirect в EU, audit содержит redirect.
- **RU user разрешён только RU storage** -> попытка US/EU даёт deny с ссылкой на политику.

## Policy-Service
- CRUD политик: создание/обновление матрицы страна -> разрешённые зоны, валидация схемы.
- Версионирование: при смене версии Orchestrator получает новую политику и обновляет кеш.
- Ошибочные политики: некорректная зона -> 400 и не сохраняется.

## Security-Orchestrator
- Решение при недоступном Policy-Service -> fallback deny, audit reason=policy_unavailable.
- Кеширование: запросы с одинаковыми параметрами используют кеш, TTL истекает -> новый запрос.
- Трейсинг: presence trace-id в логах Orchestrator и Audit.

## Document-Service to Storage
- Успешная загрузка: метаданные сохранены в БД, файл доступен по signed URL, аудит записан.
- Ошибка Storage: возврат 503, Orchestrator фиксирует fail и не сохраняет метаданные.
- Запрет прямого доступа: попытка миновать Orchestrator -> 401/403 на Storage.

## Auth + Gateway
- JWT истёкший -> 401 на Gateway, нет обращений к внутренним сервисам.
- JWT без нужной роли (например, doctor-only endpoint) -> 403.
- Refresh flow: обновление токена сохраняет jti; старый jti заносится в denylist.

## Audit
- События allow/deny/redirect должны содержать: user-id, country, target storage, decision, policy-version, trace-id.
- Невозможность записи аудита -> операция помечается как failed и откатывается.

## Нагрузочные/надёжность
- Rate limiting: >N запросов/минуту с одного IP -> 429 на Gateway.
- Chaos: отключение Storage-EU приводит к redirect (если разрешено) или deny.
- Бэкап/restore: восстановление Postgres возвращает метаданные и политики; сверка хэшей аудита.
