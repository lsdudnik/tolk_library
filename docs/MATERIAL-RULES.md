# Правила нового материала

Это единая инструкция для любой новой страницы материала. Она заменяет устные объяснения: если страница расходится с правилами, сначала исправьте страницу, потом добавляйте запись в каталог.

Готовый каркас страницы: [`docs/templates/material.html`](templates/material.html).

## 1. Куда класть файл

Обычный материал:

```text
shelves/<subject-id>/<format-id>/<page>.html
```

- `subject-id`, `section-id` и `format-id` берите из `data/catalog.json`, а не придумывайте новые написания.
- Все шкалы перевода баллов — общий формат `score-scale`. Они лежат в одной папке `shelves/score-scales/`.
- Стили и скрипты страницы держите рядом с её HTML или внутри файла. Не подключайте сторонние библиотеки, CDN и внешние шрифты.

## 2. Обязательная шапка страницы

Скопируйте каркас из `docs/templates/material.html`. В `<head>` должны быть:

```html
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#F5F5F5">
<meta name="description" content="Короткое описание: что делает материал и для кого.">
<title>Название материала — ТОЛКовая методичка</title>
<link rel="canonical" href="https://tolk.ldudnik.ru/путь/к/странице.html">
<meta property="og:type" content="article">
<meta property="og:site_name" content="ТОЛКовая методичка">
<meta property="og:locale" content="ru_RU">
<meta property="og:title" content="Название материала — ТОЛКовая методичка">
<meta property="og:description" content="Короткое описание: что делает материал и для кого.">
<meta property="og:url" content="https://tolk.ldudnik.ru/путь/к/странице.html">
<meta property="og:image" content="https://tolk.ldudnik.ru/assets/images/icon_tolk.png">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="2250">
<meta property="og:image:height" content="2250">
<meta property="og:image:alt" content="ТОЛКовая методичка">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="Название материала — ТОЛКовая методичка">
<meta name="twitter:description" content="Короткое описание: что делает материал и для кого.">
<meta name="twitter:image" content="https://tolk.ldudnik.ru/assets/images/icon_tolk.png">
<link rel="icon" type="image/svg+xml" href="/assets/images/favicon.svg">
<link rel="icon" type="image/png" sizes="180x180" href="/assets/images/apple-touch-icon.png">
<link rel="apple-touch-icon" sizes="180x180" href="/assets/images/apple-touch-icon.png">
<link rel="preload" as="image" href="/assets/images/favicon.svg" type="image/svg+xml">
<link rel="preload" as="font" type="font/woff2" href="/assets/fonts/unbounded-cyrillic-variable.woff2" crossorigin>
<link rel="preload" as="font" type="font/woff2" href="/assets/fonts/zen-maru-gothic-cyrillic-400.woff2" crossorigin>
<link rel="stylesheet" href="/assets/css/fonts.css">
<link rel="stylesheet" href="/assets/css/site-chrome.css">
<script src="/assets/js/site-chrome.js" defer></script>
<script src="/assets/js/metrika.js" defer></script>
```

Правила:

- `lang` у `<html>` соответствует языку содержания: `ru` для русского, `es` для испанского и т.д.
- `canonical` указывает на абсолютный адрес этой же страницы на `https://tolk.ldudnik.ru/`. Для страниц-каталогов с `index.html` используйте адрес с косой чертой на конце.
- Для карточек в соцсетях обязательны `og:title`, `og:description`, `og:url` и `og:image`. В качестве картинки материала используется значок проекта `https://tolk.ldudnik.ru/assets/images/icon_tolk.png`.
- Заголовок страницы всегда заканчивается на `— ТОЛКовая методичка`.
- `apple-touch-icon` и PNG-иконка нужны, чтобы сайт сохранялся в Safari «Избранное» и на домашний экран с картинкой, а не только с текстом.
- `site-chrome.js` и `metrika.js` подключаются ровно один раз.
- `site-chrome.css` подключается в `<head>` до `site-chrome.js`. Иначе общая шапка успевает появиться без стилей и логотип на миг растягивается.
- В шапке используется маленький `/assets/images/favicon.svg` с атрибутами `width` и `height`. Не вставляйте туда большой `icon_tolk.png`.
- `favicon.svg` предварительно загружается через `<link rel="preload" as="image" ...>`: он же служит логотипом в шапке и не должен появляться с задержкой.
- Критические шрифты (`Unbounded` для заголовков и `Zen Maru Gothic` 400 для текста) предзагружаются с `crossorigin`. Без `crossorigin` браузер скачает шрифт повторно.
- Шрифты хранятся только в `.woff2`. Не добавляйте TTF, OTF или WOFF: `check_site.py` считает это ошибкой.
- Если страница использует `catalog.js`, добавьте в `<head>` `<link rel="preload" as="fetch" href="/data/catalog.json" type="application/json" crossorigin>`, чтобы карточки не ждали лишний запрос.
- Пути к общим ресурсам начинаются с `/assets/`: страница может лежать на любой глубине.
- Если странице нужен общий `styles.css`, подключайте его после `fonts.css`.
- Если рядом со страницей лежит собственный `styles.css`, подключите его после общих стилей: `<link rel="stylesheet" href="styles.css">`. `check_site.py` сообщает о локальном CSS, который не подключён ни одной страницей.
- Счётчик и баннер cookie уже подключены через общие скрипты. Не добавляйте их повторно.

## 3. Общие шапка и футер

Общую шапку и футер создаёт `assets/js/site-chrome.js`. Не копируйте их разметку в страницу. Стили шапки и футера лежат в `assets/css/site-chrome.css` и подключаются статически в `<head>` до скрипта.

- Не добавляйте `<header class="site-header">` и `<footer class="site-footer">` вручную.
- Не дублируйте ссылки «На главную», «Скопировать ссылку» и подвал.
- Скрипт сам определяет полку по пути страницы. Для нового предмета при необходимости добавьте его в `assets/js/site-chrome.js` рядом с остальными.
- Ссылка `?embed=1` отключает общую шапку и футер. Отдельный режим встраивания в странице делать не нужно.

## 4. Шрифты, цвета и типографика

Используются только три семейства из `assets/css/fonts.css`:

| Роль | Семейство |
| --- | --- |
| Заголовки | Unbounded |
| Основной текст | Zen Maru Gothic |
| Код, числа, служебные подписи | Anonymous Pro |

Основные цвета проекта:

```css
--paper-warm: #D8D6C9;
--paper: #F5F5F5;
--ink: #303236;
--ink-soft: #52555A;
--muted: #6F7378;
--orange: #E85416;
--orange-light: #F68352;
--orange-ink: #A14214;
```

Размеры текста выбирайте по роли, а не по странице. Базовые значения:

- основной текст — `16px`;
- мелкий текст и подписи — `14px`;
- метаданные — `13px`;
- подписи — `12px`;
- ввод и ключевые числа — `22px`;
- заголовки — через `clamp()` в диапазонах из [`docs/TYPOGRAPHY.md`](TYPOGRAPHY.md).

Не задавайте заголовкам фиксированный размер на всех экранах. Для длинных заголовков используйте `clamp()` и `overflow-wrap: anywhere`, чтобы они не выходили за карточку.

## 5. Адаптивность

Перед сдачей проверьте страницу на ширинах:

- `1440px`;
- `1024px`;
- `768px`;
- `480px`;
- `390px`;
- `320px`.

Обязательные правила:

- Нет горизонтальной прокрутки на `320px`.
- Основной контейнер: `width: min(100%, 1440px)` плюс адаптивные отступы через `clamp()`.
- В grid и flex используйте `minmax(0, 1fr)` и `min-width: 0`, иначе длинные подписи растягивают колонку.
- Картинки, схемы и таблицы: `max-width: 100%`. Широкие таблицы кладите в контейнер с `overflow-x: auto`.
- Кнопки и интерактивные элементы — не меньше `44px` по высоте.
- Длинные слова, формулы и числа не должны перекрывать соседние элементы.
- Диалоги и панели не должны быть шире экрана: `width: min(..., calc(100vw - 32px))`.
- Проверьте страницу при увеличении масштаба до `200%`.

## 6. Доступность и взаимодействие

- Все интерактивные элементы доступны с клавиатуры и имеют заметный `:focus-visible`.
- У кнопок-иконок есть `aria-label`, у полей — связанные `<label>`.
- Результаты и сообщения об ошибках объявляются через `aria-live` или `role="status"`.
- Состояние не передаётся только цветом: добавляйте текст, иконку или подпись.
- Уважайте `prefers-reduced-motion`.
- Не используйте пустые ссылки и кнопки без действия.

## 7. Запись в каталоге

После страницы добавьте материал в `data/catalog.json`:

```json
{
  "id": "stable-material-id",
  "title": "Название материала",
  "description": "Короткое описание для карточки.",
  "subjectId": "informatics",
  "sectionId": "informatics",
  "formatId": "trainer",
  "keywords": ["ключевое слово"],
  "url": "shelves/informatics/trainer/material.html",
  "status": "published",
  "showOnHome": true,
  "order": 1,
  "homeOrder": 1
}
```

- `id` — стабильный, латиницей, без пробелов.
- `url` — фактический путь от корня сайта.
- `order` — порядок внутри раздела, `homeOrder` — порядок на главной.
- `showOnHome: true` ставьте только для материалов, которые действительно должны быть на главной.
- Для шкал дополнительно указывайте `scaleLabel` — короткую подпись на главной.
- Не дублируйте название, описание и ссылки в JavaScript или HTML каталога.

## 8. Проверки перед коммитом

Автоматическая проверка:

```sh
python3 scripts/check_site.py
```

Она проверяет локальные ссылки, ресурсы CSS, каталог, папки форматов, обязательные общие подключения, иконку для избранного и отсутствие скопированных шапки/футера.

Ручная проверка:

- [ ] Страница открывается на всех ширинах из раздела 5.
- [ ] Нет горизонтальной прокрутки и перекрытий.
- [ ] Шапка и футер общие, не скопированы в страницу.
- [ ] Шрифты только из `fonts.css`.
- [ ] Работает клавиатура, видны фокусы, есть подписи у полей.
- [ ] Проверен режим `?embed=1`.
- [ ] Материал добавлен в `data/catalog.json` и виден на своей полке.
- [ ] Для интерактивных элементов проверены пустой и некорректный ввод, повторный запуск и сброс.

Если материал — шкала перевода баллов, дополнительно сверьтесь с [`docs/exams/DESIGN-GUIDELINES.md`](exams/DESIGN-GUIDELINES.md).
