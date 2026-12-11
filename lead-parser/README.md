# Telegram lead parser

Автономный Python 3.10+ CLI. Ищет публичные сообщения с выраженным намерением купить изделие, например «ищу серебряный браслет». Выгружает ссылку на сообщение, дату и совпавшие слова. SQLite устраняет дубли при повторных запусках. Участники, телефоны и полные тексты сообщений не сохраняются.

В PowerShell из папки `lead-parser`:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
$env:TELEGRAM_API_ID = '123456'
$env:TELEGRAM_API_HASH = '<ваш api_hash>'
.\.venv\Scripts\python.exe lead_parser.py --chat '@public_group' --limit 300
```

Используйте собственные реквизиты с https://my.telegram.org. При первом запуске Telethon запросит вход в Telegram. Файл `telegram.session` хранит сессию аккаунта. Добавьте второй `--chat` для другой группы. С помощью `--keyword` можно заменить стандартный словарь. Если Telegram ограничит частоту запросов, CLI выведет время ожидания. При частичном сбое CSV сохраняет результаты успешно завершённых групп, а команда возвращает ненулевой код.

Офлайн-режим `python lead_parser.py --jsonl messages.jsonl` использует тот же фильтр. Каждая строка имеет вид:

```json
{"chat":"public_group","id":123,"date":"2026-12-11T12:00:00+03:00","text":"Ищу серебряный браслет в подарок"}
```
