# Graph Report - tolk_library  (2026-12-25)

## Corpus Check
- 59 files · ~511,438 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 104 file(s) not represented in the graph (top: (none) 79, .woff2 23, .apng 1)
- WARNING: 104 of 279 files seen (37%) have no supported extractor and are missing from this graph entirely. It may look complete while representing only part of the codebase.

## Summary
- 492 nodes · 872 edges · 35 communities (25 shown, 10 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 27 edges (avg confidence: 0.84)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `02423264`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- mathematics/trainer/zauchka/script.js
- check_site.py
- foreign-languages/trainer/zauchka/script.js
- Правила для агентов
- app.js
- history/trainer/zauchka/script.js
- zauchka-world/script.js
- steps
- catalog.js
- Правила нового материала
- timeline.js
- Толковая методичка
- home-likes.js
- vite.config.ts
- cookie-consent.js
- Как предлагать изменения
- План готовности к открытому развитию
- js/script.js
- metrika.js
- Каталог материалов
- Сторонние лицензии
- images/README.md
- SECURITY.md
- Стиль математических справочников
- Кубик. Тексты мини-приложения
- MATERIAL-RULES.md
- Материалы
- Правила оформления шкал экзаменов
- Журнал проверок Толковой методички
- Структура проекта
- Оливковая схема оформления практикума

## God Nodes (most connected - your core abstractions)
1. `main()` - 19 edges
2. `PageParser` - 18 edges
3. `byId()` - 18 edges
4. `nextRound()` - 14 edges
5. `byId()` - 13 edges
6. `byId()` - 13 edges
7. `nextExercise()` - 12 edges
8. `pairs()` - 11 edges
9. `nextRound()` - 11 edges
10. `nextRound()` - 11 edges

## Surprising Connections (you probably didn't know these)
- `BuroFX` --indirect_call--> `sync()`  [INFERRED]
  shelves/tolkovoe-buro/3112/fx.js → assets/js/catalog.js
- `affected_pages()` --calls--> `PageParser`  [EXTRACTED]
  scripts/check_typography.py → scripts/check_site.py
- `affected_pages()` --calls--> `material_stylesheets()`  [EXTRACTED]
  scripts/check_typography.py → scripts/check_site.py
- `affected_pages()` --calls--> `resolve_target()`  [EXTRACTED]
  scripts/check_typography.py → scripts/check_site.py
- `serve()` --calls--> `resolve_target()`  [EXTRACTED]
  scripts/check_typography.py → scripts/check_site.py

## Import Cycles
- None detected.

## Communities (35 total, 10 thin omitted)

### Community 0 - "mathematics/trainer/zauchka/script.js"
Cohesion: 0.10
Nodes (47): addShortcut(), addStickerEvent(), allFacts, button(), byId(), expression(), fact(), factors (+39 more)

### Community 1 - "check_site.py"
Cohesion: 0.07
Nodes (32): check_bookmark_icons(), check_canonicals(), check_catalog_descriptions(), check_critical_preloads(), check_font_formats(), check_material_typography(), check_metadata_files(), check_og_images() (+24 more)

### Community 2 - "foreign-languages/trainer/zauchka/script.js"
Cohesion: 0.09
Nodes (45): activeMode(), addRow(), checkPair(), cleanEntry(), countLabel(), decodeEntities(), differsClearly(), exitStudy() (+37 more)

### Community 3 - "Правила для агентов"
Cohesion: 0.18
Nodes (11): 10. Стоп-сигналы, 1. Главное, 2. Утверждённый дизайн страниц сайта, 3. Что считается функциональной правкой, 4. Допустимые отличия от базовой точки, 5. Порядок работы, 6. Проверки, 7. Материалы и каталог (+3 more)

### Community 4 - "app.js"
Cohesion: 0.10
Nodes (32): allSounds, begin(), closeSelect(), deck, errors, finish(), flagTag(), G (+24 more)

### Community 5 - "history/trainer/zauchka/script.js"
Cohesion: 0.14
Nodes (32): addShortcut(), button(), byId(), flash(), showFace(), focusAfterChoice(), hint(), load() (+24 more)

### Community 6 - "zauchka-world/script.js"
Cohesion: 0.14
Nodes (31): addShortcut(), button(), byId(), flash(), showFace(), focusAfterChoice(), hint(), load() (+23 more)

### Community 7 - "steps"
Cohesion: 0.10
Nodes (19): BASE, jobs, local-links, name, runs-on, steps, name, on (+11 more)

### Community 8 - "catalog.js"
Cohesion: 0.16
Nodes (14): appendArrivalText(), createArrivalBook(), createArrivalCard(), createBookCard(), initLibrarySearch(), createResult(), render(), resultsUrl() (+6 more)

### Community 9 - "Правила нового материала"
Cohesion: 0.14
Nodes (14): 1. Куда класть файл, 2. Каркас страницы, 3. Общие шапка и футер, 4. Композиция, типографика и цвет, 5. Адаптивность, 6. Доступность и взаимодействие, 7.1. OG-превью, 7.2. Карта сайта (+6 more)

### Community 10 - "timeline.js"
Cohesion: 0.38
Nodes (11): button(), change(), contemporaries(), currentPeriod(), dateQuery(), element(), item(), mapLocation() (+3 more)

### Community 11 - "Толковая методичка"
Cohesion: 0.18
Nodes (9): Лицензия на авторские учебные материалы, Условия использования, Что не входит в эту лицензию, Изменения и публикация, Права и лицензии, Проверки, Просмотр локально, Структура (+1 more)

### Community 12 - "home-likes.js"
Cohesion: 0.39
Nodes (7): getVisitorId(), refreshCount(), request(), restoreCount(), restoreLike(), showCount(), showLiked()

### Community 14 - "cookie-consent.js"
Cohesion: 0.46
Nodes (7): clearMetrikaCookies(), closeBanner(), ensureStyles(), loadMetrika(), readConsent(), showBanner(), writeConsent()

### Community 15 - "Как предлагать изменения"
Cohesion: 0.40
Nodes (4): Pull request, Как предлагать изменения, Новая полка или материал, Перед началом

### Community 16 - "План готовности к открытому развитию"
Cohesion: 0.40
Nodes (4): P0 — решить до объявления проекта готовым к переиспользованию, P1 — перед активным приёмом вкладов, P2 — по мере роста каталога, План готовности к открытому развитию

### Community 17 - "js/script.js"
Cohesion: 0.83
Nodes (3): closeItem(), resetPreview(), sync()

### Community 18 - "metrika.js"
Cohesion: 0.70
Nodes (4): hasConsent(), loadMetrika(), trackActivity(), onActivity()

### Community 26 - "Стиль математических справочников"
Cohesion: 0.29
Nodes (6): Оформление темы, Переходы между темами, Реализация и проверка, Содержание и начало страницы, Стиль математических справочников, Текст

### Community 27 - "Кубик. Тексты мини-приложения"
Cohesion: 0.10
Nodes (19): 0. Как говорит Кубик, 10. Администрирование, 11. Атрибуты (aria-label, title, placeholder, data-tip), 12. Сообщения об ошибках, 13. Прочие состояния (JS), 1. Заставка и шапка, 2. Карточка профиля на главной, 3. Привязка аккаунта (+11 more)

### Community 30 - "Материалы"
Cohesion: 0.25
Nodes (8): Заголовок тренажёра «Заучка», Материалы, Мобильный и компактный режимы материалов, Правила применения, Страницы сайта, Типографика проекта, Шкала `--fs-*`, Шрифты

### Community 31 - "Правила оформления шкал экзаменов"
Cohesion: 0.29
Nodes (6): Адаптивная проверка перед добавлением, Основа оформления, Переключатели и состояния, Поддержка общего стиля, Правила оформления шкал экзаменов, Сетка заданий

### Community 32 - "Журнал проверок Толковой методички"
Cohesion: 0.29
Nodes (7): Журнал проверок Толковой методички, История, Как обновлять, Описания книг от 14 декабря 2026 года, Редактура от 14 декабря 2026 года, Текущее состояние, Что записывать

### Community 33 - "Структура проекта"
Cohesion: 0.33
Nodes (5): Общие форматы, Папки полок, Ресурсы проекта, Структура проекта, Что остаётся в корне

### Community 34 - "Оливковая схема оформления практикума"
Cohesion: 0.50
Nodes (4): Где применена, Как расставить акценты, Оливковая схема оформления практикума, Палитра и назначение цветов

## Knowledge Gaps
- **10 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Правила нового материала` connect `Правила нового материала` to `MATERIAL-RULES.md`?**
  _High betweenness centrality (0.007) - this node is a cross-community bridge._
- **Should `mathematics/trainer/zauchka/script.js` be split into smaller, more focused modules?**
  _Cohesion score 0.10204081632653061 - nodes in this community are weakly interconnected._
- **Should `check_site.py` be split into smaller, more focused modules?**
  _Cohesion score 0.06692242114236999 - nodes in this community are weakly interconnected._
- **Should `foreign-languages/trainer/zauchka/script.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09438775510204081 - nodes in this community are weakly interconnected._
- **Should `app.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09841269841269841 - nodes in this community are weakly interconnected._
- **Should `history/trainer/zauchka/script.js` be split into smaller, more focused modules?**
  _Cohesion score 0.13949579831932774 - nodes in this community are weakly interconnected._
- **Should `zauchka-world/script.js` be split into smaller, more focused modules?**
  _Cohesion score 0.1443850267379679 - nodes in this community are weakly interconnected._