# Шрифты сайта

В папке лежат только три семейства, которые используются на сайте:

| Семейство | Начертания | Файлы |
| --- | --- | --- |
| Anonymous Pro | 400, 700 | `anonymous-pro-*.woff2` |
| Unbounded | 400–600 (variable) | `unbounded-*-variable.woff2` |
| Zen Maru Gothic | 400, 500, 700 | `zen-maru-gothic-*.woff2` |

Подмножества: `cyrillic`, `latin`, `latin-ext`. Этого достаточно для русского и европейских языков сайта.

## Подключение

Все страницы подключают общий файл `fonts.css` из корня репозитория:

```html
<link rel="stylesheet" href="fonts.css">
```

Со вложенных страниц путь относительный, например `../../fonts.css`. В самом `fonts.css` пути к `.woff2` указаны относительно корня (`fonts/...`), поэтому менять их при переносе страниц не нужно.

## Лицензия

Шрифты распространяются по лицензии SIL Open Font License 1.1. Тексты лицензий:

- `OFL-AnonymousPro.txt`
- `OFL-Unbounded.txt`
- `OFL-ZenMaruGothic.txt`

Исходные файлы получены из Google Fonts. Другие семейства в проект не добавляются.
