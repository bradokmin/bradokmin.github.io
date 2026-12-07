import json
import os
import re
import time
import threading
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import chess
import chess.polyglot

TARGET = 20
TMP = os.environ["TEMP"]

BOOK_PATHS = [
    os.path.join(TMP, "komodo.bin"),
    os.path.join(TMP, "ck", "codekiddy.bin"),
    os.path.join(TMP, "gm2001.bin"),
    os.path.join(TMP, "perf", "Performance.bin"),
    os.path.join(TMP, "rodent.bin"),
    os.path.join(TMP, "DCbook_large", "DCbook_large.bin"),
    os.path.join(TMP, "Bookck", "Book-ck.bin"),
    os.path.join(TMP, "KomodoVariety", "KomodoVariety.bin"),
    os.path.join(TMP, "Elo2400", "Elo2400.bin"),
    os.path.join(TMP, "finalbook", "final-book.bin"),
    os.path.join(TMP, "baron30", "baron30.bin"),
    os.path.join(TMP, "varied", "varied.bin"),
]

readers = []
for path in BOOK_PATHS:
    try:
        readers.append(chess.polyglot.open_reader(path))
    except Exception as exc:
        print("skip book", path, exc)

print("books:", len(readers))


def book_move(board):
    for reader in readers:
        best = None
        for entry in reader.find_all(board):
            if best is None or entry.weight > best.weight:
                best = entry
        if best is not None:
            return best.move
    return None


def extend_with_books(moves):
    board = chess.Board()
    for san in moves:
        board.push_san(san)
    line = list(moves)
    while len(line) < TARGET and not board.is_game_over():
        move = book_move(board)
        if move is None:
            break
        line.append(board.san(move))
        board.push(move)
    return line


CACHE_PATH = os.path.join(TMP, "_cloud_cache.json")
try:
    with open(CACHE_PATH, encoding="utf-8") as f:
        cloud_cache = json.load(f)
except Exception:
    cloud_cache = {}

cache_lock = threading.Lock()
cache_dirty = 0


def save_cache():
    global cache_dirty
    with cache_lock:
        with open(CACHE_PATH, "w", encoding="utf-8") as f:
            json.dump(cloud_cache, f)


def fetch_pv(fen):
    key = fen
    with cache_lock:
        if key in cloud_cache:
            return cloud_cache[key]
    url = (
        "https://lichess.org/api/cloud-eval?fen="
        + urllib.parse.quote(fen)
        + "&multiPv=1"
    )
    req = urllib.request.Request(url, headers={"User-Agent": "opening-lab/1.0"})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=15) as response:
                data = json.load(response)
            pv = data["pvs"][0]["moves"].split()
            with cache_lock:
                cloud_cache[key] = pv
            time.sleep(0.5)
            return pv
        except urllib.error.HTTPError as exc:
            if exc.code == 404:
                with cache_lock:
                    cloud_cache[key] = []
                time.sleep(0.5)
                return []
            time.sleep(2.0 * (attempt + 1))
        except Exception:
            time.sleep(1.5 * (attempt + 1))
    return []


def extend_with_cloud(moves):
    board = chess.Board()
    for san in moves:
        board.push_san(san)
    line = list(moves)
    requests = 0
    while len(line) < TARGET and not board.is_game_over() and requests < 2:
        pv = fetch_pv(board.fen())
        requests += 1
        if not pv:
            break
        progressed = False
        for uci in pv:
            if len(line) >= TARGET or board.is_game_over():
                break
            try:
                move = chess.Move.from_uci(uci)
            except ValueError:
                break
            if move not in board.legal_moves:
                break
            line.append(board.san(move))
            board.push(move)
            progressed = True
        if not progressed:
            break
    return line


with open("openings.json", encoding="utf-8") as f:
    data = json.load(f)

openings = data["openings"]
prepared = []
need_cloud = []
for index, op in enumerate(openings):
    line = extend_with_books(op["moves"])
    prepared.append(line)
    if len(line) < TARGET:
        need_cloud.append(index)

print("after books: need cloud", len(need_cloud), "of", len(openings), flush=True)
t0 = time.time()
done = 0


def worker(index):
    global done
    line = extend_with_cloud(prepared[index])
    prepared[index] = line
    done += 1
    if done % 25 == 0:
        print("  cloud", done, "/", len(need_cloud), "elapsed", round(time.time() - t0, 1), flush=True)
        save_cache()
    return index


with ThreadPoolExecutor(max_workers=1) as pool:
    list(pool.map(worker, need_cloud))

save_cache()

lengths = [len(line) for line in prepared]
print(
    "final: min", min(lengths),
    "max", max(lengths),
    "avg", round(sum(lengths) / len(lengths), 1),
    ">=20:", sum(1 for n in lengths if n >= TARGET),
    "<=7:", sum(1 for n in lengths if n <= 7),
    "sec", round(time.time() - t0, 1),
)


def plural_plies(n):
    mod10 = n % 10
    mod100 = n % 100
    if mod10 == 1 and mod100 != 11:
        return f"{n} полуход"
    if 2 <= mod10 <= 4 and not 12 <= mod100 <= 14:
        return f"{n} полухода"
    return f"{n} полуходов"


def to_pgn(moves):
    parts = []
    for i, san in enumerate(moves):
        if i % 2 == 0:
            parts.append(f"{i // 2 + 1}. {san}")
        else:
            parts.append(san)
    return " ".join(parts)


changed = 0
for op, line in zip(openings, prepared):
    if line != op["moves"]:
        changed += 1
        op["moves"] = line
        op["pgn"] = to_pgn(line)
        op["idea"] = re.sub(
            r"В базе \d+ полуход(?:а|ов)?\.",
            "В базе " + plural_plies(len(line)) + ".",
            op["idea"],
        )

print("changed lines:", changed)

with open("openings.json", "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))

with open("openings-data.js", "w", encoding="utf-8") as f:
    f.write("/* Fallback data for opening index.html directly from disk (file://). */\n")
    f.write("globalThis.OPENINGS_DATA = ")
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    f.write(";\n")

print("written")
