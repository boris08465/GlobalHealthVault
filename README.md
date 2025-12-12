GlobalHealthVault — безопасная платформа для хранения и обмена медицинскими документами с автоматическим соблюдением юрисдикционных требований (GDPR, HIPAA, локальные законы РФ и др.). Проект реализован как набор микросервисов, управляемых паттерном безопасности Jurisdiction Enforcement Pattern.

## Структура
- `docs/` — архитектура, UML, модель угроз, тест-кейсы.
- `services/` — каталоги микросервисов с кратким описанием и Dockerfile-заготовками (добавлен простой фронт `web-frontend`).
- `k8s/` — манифесты Kubernetes (Deployments, Services, ConfigMaps, Secrets, StatefulSet Postgres, Ingress/NodePort, мониторинг, трейсинг).

## Ключевые идеи
- Jurisdiction Enforcement Pattern через `Security-Orchestrator`: определяет юрисдикцию пользователя и целевого хранилища, запрашивает правила у `Policy-Service`, выдаёт решение allow/deny/redirect и пишет аудит.
- Разделение хранения по регионам (`storage-eu`, `storage-ru`, `storage-us`) и управления документами (`document-service` не хранит файлы, только метаданные и маршрутизацию).
- Полное журналирование в `audit-service`; доступ ко всем API только по JWT (`auth-service`).
- Обязательный мониторинг (Prometheus/Grafana) и трейсинг (Jaeger).

## Быстрый старт (контуры)
1) Собрать образы: `docker build -t ghv/<service>:dev services/<service>`.  
2) Запустить локально (пример): `docker compose -f docker-compose.dev.yml up -d` (файл может быть добавлен позднее).  
3) В Kubernetes: применить манифесты из `k8s/` (`kubectl apply -f k8s/configs -f k8s/deployments -f k8s/monitoring -f k8s/tracing`).

## Тестирование
- Для ключевых сервисов целимся в покрытие ≥80%. В `docs/test-cases.md` перечислены сценарии allow/deny, проверки политик, интеграции Document->Storage, Security-Orchestrator и аудита. Для языка реализации предполагается юнит + контрактные тесты (например, Jest + Pact для Node/TypeScript или PyTest + schemathesis для Python — выбирается на этапе реализации).

## Следующие шаги
- Заполнить бизнес-логику сервисов согласно интерфейсам в README каждого сервиса.
- Подключить CI для сборки образов, прогона тестов и проверки политики IaC (kube-linter, kube-score).
- Настроить секреты/токены в vault/SealedSecrets перед деплоем в продуктив.

## Быстрый запуск локально (docker-compose)
1) Собрать и поднять: `docker-compose up --build` (поднимет Postgres, все сервисы и фронт `http://localhost:3000`, API-Gateway `http://localhost:8090`).  
2) Проверка: `curl http://localhost:8090/health` -> `{"status":"ok","service":"api-gateway"}`.  
3) Открыть UI: `http://localhost:3000` -> можно логиниться, дергать решения/загрузки (всё stub).  
4) Базы создаются автоматически из `db/init.sql` (по пользователям/БД auth, profile, policy, document, audit, пароль changeme). Бизнес-логика сейчас in-memory, так что сервисы работают без обязательного подключения к БД.
