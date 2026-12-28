# Changelog

## [1.2.0](https://github.com/dimbuch/ai-for-developers-project-387/compare/calendar-backend-v1.1.0...calendar-backend-v1.2.0) (2026-12-28)


### Features

* тема разговора при записи на звонок ([#5](https://github.com/dimbuch/ai-for-developers-project-387/issues/5)) ([#10](https://github.com/dimbuch/ai-for-developers-project-387/issues/10)) ([8438584](https://github.com/dimbuch/ai-for-developers-project-387/commit/8438584ed8eb1b0bc3fa0fa0e9cf18f53956b975))

## [1.1.0](https://github.com/dimbuch/ai-for-developers-project-387/compare/calendar-backend-v1.0.0...calendar-backend-v1.1.0) (2026-12-26)


### Features

* add project skeleton with backend, frontend, tests, and linting ([77610f1](https://github.com/dimbuch/ai-for-developers-project-387/commit/77610f13f4405f7a0b1835058a4529d504325459))
* API свободных слотов и Страница записи ([#9](https://github.com/dimbuch/ai-for-developers-project-387/issues/9)) ([0f7cc89](https://github.com/dimbuch/ai-for-developers-project-387/commit/0f7cc8990dfd941409be64e3429c8dd00ee5d901))
* CRUD Типов встречи и админка ([#8](https://github.com/dimbuch/ai-for-developers-project-387/issues/8)) ([acb4120](https://github.com/dimbuch/ai-for-developers-project-387/commit/acb4120bd078d4e826186ae0dbc07e673f764ccb))
* TypeSpec-контракт в репозитории (backend/spec/calendar.tsp) ([b410f5d](https://github.com/dimbuch/ai-for-developers-project-387/commit/b410f5d81a52e3b59bffafebf849b9bf315347e8))
* доменная логика генерации слотов и проверки конфликтов ([#7](https://github.com/dimbuch/ai-for-developers-project-387/issues/7)) ([207ec72](https://github.com/dimbuch/ai-for-developers-project-387/commit/207ec72d088cb7f5c8ca242490a5bfd563ecd034))
* доменная логика генерации слотов и проверки конфликтов ([#7](https://github.com/dimbuch/ai-for-developers-project-387/issues/7)) ([92730b0](https://github.com/dimbuch/ai-for-developers-project-387/commit/92730b0eb1495aa2167c97a01cfc8040748a498f))
* отмена Бронирования и список встреч Владельца ([#11](https://github.com/dimbuch/ai-for-developers-project-387/issues/11)) ([d9cc389](https://github.com/dimbuch/ai-for-developers-project-387/commit/d9cc389a2b89e92fd80507d6181215bf6e57ee94))
* подключение Docker и мелкие правки ([#20](https://github.com/dimbuch/ai-for-developers-project-387/issues/20)) ([16d2099](https://github.com/dimbuch/ai-for-developers-project-387/commit/16d209975d2a97fc6ae1c35215ae2249f384e014))
* создание Бронирования Гостем ([#10](https://github.com/dimbuch/ai-for-developers-project-387/issues/10)) ([933cb7e](https://github.com/dimbuch/ai-for-developers-project-387/commit/933cb7e7c0723014c0eaef1060b571f9d07e8657))
* цепочка TypeSpec → OpenAPI → SDK → сервер → UI для GET /api/event-types ([a431d21](https://github.com/dimbuch/ai-for-developers-project-387/commit/a431d212869726fb927ee60c920cc3e58e5da400))


### Bug Fixes

* UTC-компоненты для проверки окна записи и фильтрации сегодняшних слотов ([#17](https://github.com/dimbuch/ai-for-developers-project-387/issues/17)) ([122dc6a](https://github.com/dimbuch/ai-for-developers-project-387/commit/122dc6adb36b28e22704cfb11fa84597941c5eef))
* глобальная занятость Слотов между Типами встречи ([#10](https://github.com/dimbuch/ai-for-developers-project-387/issues/10)) ([d1df0f1](https://github.com/dimbuch/ai-for-developers-project-387/commit/d1df0f1a6bfd3d35463a91a6c8e15bc217aff0e7))
* запрет бронирования на прошедшее время сегодня ([#15](https://github.com/dimbuch/ai-for-developers-project-387/issues/15)) ([4e46da8](https://github.com/dimbuch/ai-for-developers-project-387/commit/4e46da8a9920551e563a1e937e30fc8ed2720cd9))
* обновить версию @eslint/js с 10.0.1 на 9.0.0 для совместимости с ESLint 9 ([459ff96](https://github.com/dimbuch/ai-for-developers-project-387/commit/459ff96e75fc944a2863297d7a81e4991ef470db))
* рабочие часы в TZ сервера вместо UTC ([#17](https://github.com/dimbuch/ai-for-developers-project-387/issues/17)) ([53a0276](https://github.com/dimbuch/ai-for-developers-project-387/commit/53a02762763cafa365973c651eac4340027f61bc))
* фильтрация прошедших слотов на сегодняшний день ([#15](https://github.com/dimbuch/ai-for-developers-project-387/issues/15)) ([8cd72c7](https://github.com/dimbuch/ai-for-developers-project-387/commit/8cd72c72c72354c793e64bc4a40fedac11082028))
