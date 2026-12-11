"""Find explicit buying requests in Telegram public groups and export message links."""
import argparse
import asyncio
import csv
import json
import os
import re
import sqlite3
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse

DEFAULT_TOPICS = (
    r"серебр\w*", r"перст\w*", r"печатк\w*", r"кольц\w*", "кольцо",
    r"цепоч\w*", r"цеп[ьиеяю]", r"браслет\w*", r"кафф\w*", r"подвес\w*",
)
DEFAULT_INTENT = re.compile(
    r"\b(?:куплю|ищу|хочу купить|хочу заказать|где купить|где заказать|"
    r"где найти|посоветуйте|подскажите где)\b", re.IGNORECASE,
)
SELLER = re.compile(r"\b(?:продам|прода[её]тся|в наличии|принимаю заказы)\b", re.IGNORECASE)
COLUMNS = ("chat", "message_id", "published_at", "url", "topic", "intent")


def public_name(value):
    value = value.strip()
    if "://" in value:
        parsed = urlparse(value)
        if parsed.scheme != "https" or parsed.netloc.lower() != "t.me" or parsed.query or parsed.fragment:
            raise argparse.ArgumentTypeError("Укажите @username или https://t.me/username.")
        value = parsed.path.strip("/")
    name = value.removeprefix("@").lower()
    if name in {"joinchat", "addlist", "share", "proxy", "socks"} or not re.fullmatch(r"[a-z][a-z0-9_]{3,31}", name):
        raise argparse.ArgumentTypeError("Ожидается публичное имя группы.")
    return name


def positive(value):
    result = int(value)
    if result < 1:
        raise argparse.ArgumentTypeError("Укажите положительное число.")
    return result


def detect(message, topic_pattern):
    if SELLER.search(message):
        return None
    intent = DEFAULT_INTENT.search(message)
    topic = topic_pattern.search(message)
    if intent and topic:
        return topic.group().lower(), intent.group().lower()
    return None


def record(db, chat, message_id, date, message, topics):
    result = detect(message, topics)
    if result:
        topic, intent = result
        db.execute(
            """INSERT OR REPLACE INTO leads VALUES (?, ?, ?, ?, ?, ?)""",
            (chat, message_id, date, f"https://t.me/{chat}/{message_id}", topic, intent),
        )
    else:
        db.execute("DELETE FROM leads WHERE chat = ? AND message_id = ?", (chat, message_id))


async def scan(args, db, topics):
    from telethon import TelegramClient, errors
    from telethon.tl.types import Channel

    api_id = os.getenv("TELEGRAM_API_ID", "")
    api_hash = os.getenv("TELEGRAM_API_HASH", "")
    if not api_id.isdecimal() or int(api_id) == 0 or not api_hash:
        raise ValueError("Задайте TELEGRAM_API_ID и TELEGRAM_API_HASH.")
    failed = []
    client = TelegramClient(str(args.session), int(api_id), api_hash, flood_sleep_threshold=15)
    try:
        await client.start()
        for name in dict.fromkeys(args.chat):
            try:
                # A rolled back group scan can be rerun without leaving a partial batch.
                with db:
                    chat = await client.get_entity(name)
                    if not isinstance(chat, Channel) or not (chat.megagroup or chat.gigagroup) or not chat.username:
                        raise ValueError("Требуется открытая группа Telegram.")
                    async for msg in client.iter_messages(chat, limit=args.limit):
                        if msg.fwd_from or msg.via_bot_id:
                            continue
                        text = msg.raw_text or ""
                        record(db, name, msg.id, msg.date.astimezone(timezone.utc).isoformat(), text, topics)
            except (errors.RPCError, ValueError) as err:
                failed.append(name)
                print(f"@{name}: {err}", file=sys.stderr)
                if isinstance(err, errors.FloodWaitError):
                    print(f"Повторите через {err.seconds} с.", file=sys.stderr)
                    break
    except errors.RPCError as err:
        raise ValueError(f"Ошибка входа Telegram: {err}") from err
    finally:
        await client.disconnect()
    return failed


def export(db, path):
    with tempfile.NamedTemporaryFile(
        mode="w", encoding="utf-8-sig", newline="", dir=path.parent, delete=False,
    ) as temp:
        temp_path = Path(temp.name)
        try:
            writer = csv.writer(temp)
            writer.writerow(COLUMNS)
            writer.writerows(db.execute("SELECT * FROM leads ORDER BY published_at DESC, chat, message_id DESC"))
            temp.close()
            temp_path.replace(path)
        finally:
            temp_path.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--chat", type=public_name, action="append", help="Публичная группа, опцию можно повторять.")
    source.add_argument("--jsonl", type=Path, help="Офлайн-вход для проверки правил.")
    parser.add_argument("--keyword", action="append", help="Искать заданное слово или фразу (можно повторять).")
    parser.add_argument("--limit", type=positive, default=300, help="Глубина истории каждой группы.")
    parser.add_argument("--session", type=Path, default=Path("telegram.session"))
    parser.add_argument("--db", type=Path, default=Path("leads.sqlite3"))
    parser.add_argument("--output", type=Path, default=Path("leads.csv"))
    args = parser.parse_args()
    keywords = [word.strip() for word in args.keyword or []]
    if any(not word for word in keywords):
        parser.error("--keyword требует непустое значение")
    paths = [args.db.resolve(), args.output.resolve()]
    if args.jsonl:
        paths.append(args.jsonl.resolve())
    else:
        session_file = args.session if args.session.suffix == ".session" else Path(f"{args.session}.session")
        paths.append(session_file.resolve())
    if len(set(paths)) != len(paths):
        parser.error("Вход, база и выход должны быть разными файлами.")
    topics = re.compile(r"\b(?:" + "|".join(map(re.escape, keywords) if keywords else DEFAULT_TOPICS) + r")\b", re.IGNORECASE)
    db = None
    try:
        db = sqlite3.connect(args.db)
        db.execute("""CREATE TABLE IF NOT EXISTS leads (
            chat TEXT, message_id INTEGER, published_at TEXT, url TEXT, topic TEXT, intent TEXT,
            PRIMARY KEY (chat, message_id)
        )""")
        if args.jsonl:
            with args.jsonl.open(encoding="utf-8") as rows, db:
                for line_number, line in enumerate(rows, 1):
                    if not line.strip():
                        continue
                    try:
                        item = json.loads(line)
                        when = datetime.fromisoformat(item["date"])
                        if when.tzinfo is None:
                            raise ValueError("Дата должна содержать часовой пояс.")
                        message_id = item["id"]
                        if type(message_id) is not int or message_id < 1:
                            raise ValueError("id должен быть положительным целым.")
                        record(db, public_name(item["chat"]), message_id, when.astimezone(timezone.utc).isoformat(), item["text"], topics)
                    except (ValueError, KeyError, TypeError, AttributeError, argparse.ArgumentTypeError) as err:
                        raise ValueError(f"Строка {line_number}: {err}") from err
            failed = []
        else:
            failed = asyncio.run(scan(args, db, topics))
        export(db, args.output)
        count = db.execute("SELECT COUNT(*) FROM leads").fetchone()[0]
        print(f"Запросов в базе: {count}. CSV: {args.output}")
        return int(bool(failed))
    except ModuleNotFoundError as err:
        if err.name != "telethon":
            raise
        print("Установите зависимости: python -m pip install -r requirements.txt", file=sys.stderr)
        return 2
    except (OSError, sqlite3.Error, ValueError) as err:
        print(err, file=sys.stderr)
        return 2
    finally:
        if db is not None:
            db.close()


if __name__ == "__main__":
    sys.exit(main())
