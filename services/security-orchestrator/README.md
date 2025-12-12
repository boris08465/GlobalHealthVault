# Security-Orchestrator
- Назначение: реализация Jurisdiction Enforcement Pattern — принимает решения allow/deny/redirect.
- API: `POST /decision` (вход: userId, target_zone?, doc_type, sensitivity, storage_preference), `GET /health`.
- Шаги: определяет юрисдикцию (User-Profile-Service), запрашивает правила (Policy-Service), сравнивает правила с target, принимает решение, записывает Audit, возвращает Document-Service маршрут.
- Кеш: кратковременный кеш правил и профилей с TTL; при недоступности Policy-Service — безопасный deny.
- Env: `POLICY_URL`, `PROFILE_URL`, `AUDIT_URL`, `DECISION_CACHE_TTL`, `DEFAULT_REDIRECT_ZONE`.
- Тесты: решения allow/deny/redirect, поведение при недоступности Policy, кеширование, детерминизм решений.

