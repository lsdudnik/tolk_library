# Шрифты сайта

Полный чек-лист для новой страницы: [`MATERIAL-RULES.md`](MATERIAL-RULES.md).

В `assets/fonts/` лежат только три используемых семейства:

| Семейство | Начертания | Файлы |
| --- | --- | --- |
| Anonymous Pro | 400, 700 | `anonymous-pro-*.woff2` |
| Unbounded | 400–600 (variable) | `unbounded-*-variable.woff2` |
| Zen Maru Gothic | 400, 500, 700 | `zen-maru-gothic-*.woff2` |

Подмножества: `cyrillic`, `latin`, `latin-ext`.

Все страницы подключают `/assets/css/fonts.css`. В этой таблице стилей пути к файлам указаны относительно CSS-файла: `../fonts/...`.

Тексты лицензий SIL Open Font License 1.1 находятся в `licenses/fonts/`. Сохраняйте их при замене или добавлении файлов шрифтов.
