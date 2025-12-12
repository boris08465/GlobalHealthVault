# Спецификация (выдержки из ТЗ)

## 4.1 Auth-Service
- Назначение: аутентификация пользователей и выдача JWT/refresh. Поддержка внешних IdP при необходимости.
- API (пример): `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`. Все ответы содержат `access_token`, `refresh_token`, `expires_in`.
- Требования: хранение паролей только в виде хэша (argon2/bcrypt), защита от brute-force (rate limit/капча), revoke по jti, короткий TTL access (15 мин) и длинный TTL refresh (до 24 ч).
- Данные: таблицы users, credentials, token_blacklist/denylist, audit входов.
- Безопасность: MFA опционально, обязательный TLS, секреты подписи в Kubernetes Secret.

## 4.2 User-Profile-Service
- Назначение: хранение профиля пользователя, юрисдикции и допустимых зон хранения.
- API (пример): `GET/PUT /profiles/{userId}`, `GET /profiles/{userId}/jurisdiction`.
- Данные: country_code (ISO), allowed_storage_zones, sensitivity_level, согласия на обработку данных.
- Безопасность: доступ только с валидным JWT, роли `user`, `doctor`, `admin` влияют на видимость полей.
- Интеграции: Security-Orchestrator (определение юрисдикции), Audit-Service (изменения профиля).

## 5.1 Функциональные требования
- Загрузка медицинских документов (PDF/JPG/текст) через Document-Service с маршрутизацией в Storage-*.
- Автоматический выбор допустимого хранилища по политике страны пользователя и типу данных.
- Проверка политики безопасности в Security-Orchestrator, возможность redirect в разрешённую зону.
- Прозрачное информирование пользователя о причине отказа (policy id, статья).
- Журналирование всех операций (успех, deny, redirect, ошибки).
- Доступ к API только по JWT (Gateway + Auth-Service).

## 5.2 Нефункциональные требования
- Архитектура микросервисная, с изоляцией по сервисам и БД.
- Контейнеризация (Docker) и оркестрация (Kubernetes); манифесты Deployment, Service, ConfigMap, Secret, StatefulSet (Postgres), Ingress/NodePort.
- Наблюдаемость: Prometheus + Grafana; трейсинг: Jaeger.
- Тестирование: покрытие ключевых сервисов ≥80%, включающие разрешения/запреты, интеграции Document->Storage, Security-Orchestrator, аудит.
- Безопасность: TLS/mTLS, секреты в K8s Secrets/Vault, шифрование данных at-rest, минимальные привилегии, аудит обязательный.
