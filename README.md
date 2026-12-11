# KROM / ATELIER

React, Vite, TypeScript, Tailwind CSS, Three.js / R3F, Drei, Lenis и GSAP ScrollTrigger.

```powershell
npm ci
npm run dev
npm run build
npm run preview
```

Размещайте `dist/` со SPA fallback на `index.html`. Клиент показывает фирменный экран 404 для неизвестных путей. Шрифты входят в клиентскую сборку через Fontsource. Студийное окружение `public/studio_small_03_1k.hdr` соответствует пресету Drei Studio Small 03 (Poly Haven, CC0) и загружается с того же сервера.

Корзина хранится в localStorage. Без настройки интеграции форма готовит скачиваемый запрос на бронирование. Чтобы принимать заявки, задайте `VITE_RESERVATION_ENDPOINT` при сборке. Форма отправляет POST JSON с полями `name`, `contact` и `items` (у каждой позиции `productId`, `size`, `finish` и `quantity`) и подтверждает отправку при успешном HTTP-ответе. На сервере проверяйте артикулы, варианты и количества по актуальному каталогу.

`lead-parser/` — автономный Python CLI со своими зависимостями и инструкцией запуска.
