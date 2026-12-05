# Шрифты сайта

Полный чек-лист для новой страницы: [`MATERIAL-RULES.md`](MATERIAL-RULES.md).

В `assets/fonts/` лежат только три используемых семейства:

| Семейство | Начертания | Файлы |
| --- | --- | --- |
| Anonymous Pro | 400, 700 | `anonymous-pro-*.woff2` |
| Unbounded | 400–600 (variable) | `unbounded-*-variable.woff2` |
| Zen Maru Gothic | 400, 500, 700 | `zen-maru-gothic-*.woff2` |

Подмножества: `cyrillic`, `latin`, `latin-ext`.

Все файлы шрифтов хранятся в `.woff2`. TTF, OTF и WOFF в `assets/fonts/` не держим: браузеры их не требуют, а весят они больше. `scripts/check_site.py` проверяет формат файлов и ссылок.

Все страницы подключают `/assets/css/fonts.css`. В этой таблице стилей пути к файлам указаны относительно CSS-файла: `../fonts/...`.

Страницы, которые подключают `fonts.css`, заранее загружают два критических подмножества:

```html
<link rel="preload" as="font" type="font/woff2" href="/assets/fonts/unbounded-cyrillic-variable.woff2" crossorigin>
<link rel="preload" as="font" type="font/woff2" href="/assets/fonts/zen-maru-gothic-cyrillic-400.woff2" crossorigin>
```

`Unbounded` отвечает за заголовки и логотип, `Zen Maru Gothic` 400 — за основной текст. Атрибут `crossorigin` для шрифтов обязателен, даже когда файл лежит на том же домене. Без него браузер загрузит шрифт повторно.

Подмножество `latin-ext` у `Unbounded` не используется: в заголовках, кнопках и логотипе нет таких символов. Его файл удалён. `latin-ext` у `Anonymous Pro` нужен для турецких примеров, у `Zen Maru Gothic` оставлен как запасной. Если в заголовке появится символ из `latin-ext`, верните соответствующий файл и `@font-face`.

Тексты лицензий SIL Open Font License 1.1 находятся в `licenses/fonts/`. Сохраняйте их при замене или добавлении файлов шрифтов.
