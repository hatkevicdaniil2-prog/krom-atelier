# KROM / ATELIER

React, Vite, TypeScript, Tailwind CSS, Three.js / R3F, Drei, Lenis и GSAP ScrollTrigger.

```powershell
npm ci
npm run dev
npm run build
npm run preview
```

Размещайте `dist/` со SPA fallback на `index.html`. Клиент показывает фирменный экран 404 для неизвестных путей. Шрифты входят в клиентскую сборку через Fontsource. Студийное окружение `public/studio_small_03_1k.hdr` соответствует пресету Drei Studio Small 03 (Poly Haven, CC0) и загружается с того же сервера.

## Cloudflare Pages

Импортируйте репозиторий в **Workers & Pages → Pages**. Ветка — `main`, preset — **Vite** (или **React (Vite)**), команда сборки — `npm run build`, каталог — `dist`. Корневая папка — корень репозитория.

В настройках проекта **Variables and Secrets** добавьте в **Production** два секрета — `TELEGRAM_BOT_TOKEN` и `TELEGRAM_CHAT_ID`, затем запустите повторный деплой. У бота должен быть доступ на отправку в указанный чат. Обработчик `POST /api/order` проверяет позиции по каталогу на сервере и подтверждает заявку только после ответа Telegram.

Корзина хранится в localStorage. При `npm run dev` форма готовит скачиваемую заявку. Для локального запуска серверного обработчика используйте `npx wrangler pages dev dist` после сборки и поместите тестовые секреты в локальный `.dev.vars`. `VITE_RESERVATION_ENDPOINT` позволяет задать другой адрес обработчика при сборке. Секреты Telegram используются только в Pages Functions.

`lead-parser/` — автономный Python CLI со своими зависимостями и инструкцией запуска.
