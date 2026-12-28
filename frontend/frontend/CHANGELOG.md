# Changelog

## [1.2.0](https://github.com/dimbuch/ai-for-developers-project-387/compare/calendar-frontend-v1.1.0...calendar-frontend-v1.2.0) (2026-12-28)


### Features

* тема разговора при записи на звонок ([#5](https://github.com/dimbuch/ai-for-developers-project-387/issues/5)) ([#10](https://github.com/dimbuch/ai-for-developers-project-387/issues/10)) ([8438584](https://github.com/dimbuch/ai-for-developers-project-387/commit/8438584ed8eb1b0bc3fa0fa0e9cf18f53956b975))

## [1.1.0](https://github.com/dimbuch/ai-for-developers-project-387/compare/calendar-frontend-v1.0.0...calendar-frontend-v1.1.0) (2026-12-26)


### Features

* add project skeleton with backend, frontend, tests, and linting ([77610f1](https://github.com/dimbuch/ai-for-developers-project-387/commit/77610f13f4405f7a0b1835058a4529d504325459))
* API свободных слотов и Страница записи ([#9](https://github.com/dimbuch/ai-for-developers-project-387/issues/9)) ([0f7cc89](https://github.com/dimbuch/ai-for-developers-project-387/commit/0f7cc8990dfd941409be64e3429c8dd00ee5d901))
* CRUD Типов встречи и админка ([#8](https://github.com/dimbuch/ai-for-developers-project-387/issues/8)) ([acb4120](https://github.com/dimbuch/ai-for-developers-project-387/commit/acb4120bd078d4e826186ae0dbc07e673f764ccb))
* главная страница и заглушка страницы записи ([de0995a](https://github.com/dimbuch/ai-for-developers-project-387/commit/de0995a482b9861e0a8fb9d44b5c67e9f5a8f75e))
* отмена Бронирования и список встреч Владельца ([#11](https://github.com/dimbuch/ai-for-developers-project-387/issues/11)) ([d9cc389](https://github.com/dimbuch/ai-for-developers-project-387/commit/d9cc389a2b89e92fd80507d6181215bf6e57ee94))
* подключение Docker и мелкие правки ([#20](https://github.com/dimbuch/ai-for-developers-project-387/issues/20)) ([16d2099](https://github.com/dimbuch/ai-for-developers-project-387/commit/16d209975d2a97fc6ae1c35215ae2249f384e014))
* создание Бронирования Гостем ([#10](https://github.com/dimbuch/ai-for-developers-project-387/issues/10)) ([933cb7e](https://github.com/dimbuch/ai-for-developers-project-387/commit/933cb7e7c0723014c0eaef1060b571f9d07e8657))
* цепочка TypeSpec → OpenAPI → SDK → сервер → UI для GET /api/event-types ([a431d21](https://github.com/dimbuch/ai-for-developers-project-387/commit/a431d212869726fb927ee60c920cc3e58e5da400))


### Bug Fixes

* baseURL API из VITE_API_URL вместо localhost:3000 ([#20](https://github.com/dimbuch/ai-for-developers-project-387/issues/20)) ([057a6de](https://github.com/dimbuch/ai-for-developers-project-387/commit/057a6de07a20457d4ec36a5aa341c4ce3592de44))
* глобальная занятость Слотов между Типами встречи ([#10](https://github.com/dimbuch/ai-for-developers-project-387/issues/10)) ([d1df0f1](https://github.com/dimbuch/ai-for-developers-project-387/commit/d1df0f1a6bfd3d35463a91a6c8e15bc217aff0e7))
* игнорировать CRLF/LF при сравнении SDK в check-sdk-gen ([d0339bf](https://github.com/dimbuch/ai-for-developers-project-387/commit/d0339bf5a4fc9a6efe4af484cad938fa00558f44))
* исключить client.gen.ts из проверки SDK ([#20](https://github.com/dimbuch/ai-for-developers-project-387/issues/20)) ([61a5e94](https://github.com/dimbuch/ai-for-developers-project-387/commit/61a5e94361de1eac5b933cc80a0eedfa7bd8a11a))
* исправь род в тексте о записи ([7162327](https://github.com/dimbuch/ai-for-developers-project-387/commit/7162327ecb7b251ac341117b941dce3412f654c2))
* перезагрузка слотов после бронирования и отмены ([#18](https://github.com/dimbuch/ai-for-developers-project-387/issues/18), [#19](https://github.com/dimbuch/ai-for-developers-project-387/issues/19)) ([e27db81](https://github.com/dimbuch/ai-for-developers-project-387/commit/e27db81db029bf366471937bfe402c6b9e0f9fd0))
