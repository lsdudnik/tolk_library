# Общая шапка и футер

Полный чек-лист для новой страницы: [`MATERIAL-RULES.md`](MATERIAL-RULES.md).

На страницах материалов общие шапка и футер создаются из одного шаблона: `assets/js/site-chrome.js`. Их оформление и адаптивные правила находятся в `assets/css/site-chrome.css`.

Стили шапки и футера подключайте в `<head>` статически, до скрипта. Если подключить CSS только из JavaScript, шапка на мгновение появляется без стилей, а логотип растягивается на всю ширину.

Каждая HTML-страница сайта, включая главную и каталоги, подключает счётчик Яндекс Метрики в `<head>` и резервный пиксель сразу после открывающего `<body>`:

```html
<script src="/assets/js/metrika.js" defer></script>
</head>
<body>
  <noscript><div><img src="https://mc.yandex.ru/watch/114836613" style="position:absolute; left:-9999px;" alt=""></div></noscript>
```

Общие ресурсы подключайте от корня сайта. Новые страницы материалов также подключают один раз:

```html
<link rel="preload" as="image" href="/assets/images/favicon.svg" type="image/svg+xml">
<link rel="preload" as="font" type="font/woff2" href="/assets/fonts/unbounded-cyrillic-variable.woff2" crossorigin>
<link rel="preload" as="font" type="font/woff2" href="/assets/fonts/zen-maru-gothic-cyrillic-400.woff2" crossorigin>
<link rel="stylesheet" href="/assets/css/site-chrome.css">
<script src="/assets/js/site-chrome.js" defer></script>
```

В шапке используется маленькая векторная иконка `/assets/images/favicon.svg` с явными `width` и `height`, а не большой `icon_tolk.png`. Она же предварительно загружается через `preload`, поэтому логотип не «выпрыгивает» во время загрузки.

Не копируйте разметку шапки и футера внутрь отдельных страниц. Страница может сохранять собственные панели управления и навигацию; общий футер добавляется после основного содержимого.

Футер занимает ширину общего контейнера: приветствие выровнено по его левому краю, ссылки и знак проекта — по правому. На узких экранах элементы переносятся, а при высокой странице футер остаётся после содержимого.
