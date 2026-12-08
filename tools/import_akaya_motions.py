#!/usr/bin/env python3
"""Import motion values from the Akaya MHF-ZZ motion pages."""

from __future__ import annotations

import html
import json
import re
import sys
import time
import unicodedata
from html.parser import HTMLParser
from pathlib import Path
from urllib.error import URLError
from urllib.parse import urljoin
from urllib.request import Request, urlopen


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "data" / "motions.json"
INDEX_URL = (
    "https://mhwiki.axibug.com/MHFZCN/"
    "%E8%B5%A4%C3%97%E5%B1%8B/bake2sa.blog.fc2.com/blog-entry-5.html"
)

STYLES = [
    ("earth", "地ノ型"),
    ("heaven", "天ノ型"),
    ("storm", "嵐ノ型"),
    ("extreme", "極ノ型"),
]

WEAPON_SPECS = [
    ("katate", "sns", "片手剣", [("default", "通常", "Motion")]),
    (
        "souken",
        "ds",
        "双剣",
        [
            ("normal", "通常", "Motion_Normal"),
            ("kijin", "鬼人", "Motion_Kijin"),
            ("true-kijin", "真鬼人", "Motion_SinKijin"),
            ("true-kijin-max", "真鬼人（強化）", "Motion_SinKijin_Max"),
            ("extreme-kijin", "極鬼人", "Motion_GokuKijin"),
            ("extreme-kijin-max", "極鬼人（強化）", "Motion_GokuKijin_Max"),
        ],
    ),
    ("taiken", "gs", "大剣", [("default", "通常", "Motion")]),
    ("tachi", "ls", "太刀", [("default", "通常", "Motion")]),
    ("hammer", "hammer", "ハンマー", [("default", "通常", "Motion")]),
    ("horn", "hh", "狩猟笛", [("default", "通常", "Motion")]),
    ("lance", "lance", "ランス", [("default", "通常", "Motion")]),
    ("glance", "gl", "ガンランス", [("default", "通常", "Motion")]),
    (
        "tonfa",
        "tonfa",
        "穿龍棍",
        [
            ("long-reach", "長リーチ", "Motion_LongReach"),
            ("short-reach", "短リーチ", "Motion_ShortReach"),
        ],
    ),
    (
        "saxef",
        "saf",
        "スラッシュアックスF",
        [
            ("axe", "斧モード", "Motion_Axe"),
            ("sword", "剣モード", "Motion_Sword"),
            ("light-sword", "光剣モード", "Motion_LightSword"),
        ],
    ),
    (
        "magspk",
        "ms",
        "マグネットスパイク",
        [
            ("slash", "斬モード", "Motion_Slash"),
            ("blow", "打モード", "Motion_Blow"),
        ],
    ),
    ("light", "lbg", "ライトボウガン", [("default", "弾", "Motion")]),
    ("heavy", "hbg", "ヘビィボウガン", [("default", "弾", "Bullet")]),
    (
        "yumi",
        "bow",
        "弓",
        [
            ("close", "近接", "Motion_Infight"),
            ("shoot", "射撃", "Motion_Shoot"),
            ("high-angle", "曲射", "Motion_HighAngle"),
        ],
    ),
]

RANGED_WEAPONS = {"light", "heavy"}
STYLE_FIELD_INDEX = {key: index for index, (key, _label) in enumerate(STYLES)}
ARRAY_ASSIGNMENT = re.compile(
    r"INFO\[weapons\.(\w+)\]\.(\w+)\s*=\s*\[", re.MULTILINE
)
SCRIPT_SOURCE = re.compile(
    r"<script\b[^>]*\bsrc\s*=\s*['\"]([^'\"]*motion\.js(?:\?[^'\"]*)?)['\"]",
    re.IGNORECASE,
)
FIELD_VALUE = re.compile(
    r"""([A-Za-z_$][\w$]*)\s*:\s*("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|"""
    r"""true|false|null|-?\d+(?:\.\d+)?)"""
)
NUMBER_TOKEN = re.compile(r"(\d+(?:\.\d+)?)\s*(?:\*\s*(\d+))?")


class AnchorParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.links: list[tuple[str, str]] = []
        self._href: str | None = None
        self._text: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag.lower() == "a":
            self._href = dict(attrs).get("href")
            self._text = []

    def handle_data(self, data: str) -> None:
        if self._href is not None:
            self._text.append(data)

    def handle_endtag(self, tag: str) -> None:
        if tag.lower() == "a" and self._href is not None:
            self.links.append((self._href, "".join(self._text)))
            self._href = None
            self._text = []


def fetch_text(url: str) -> str:
    request = Request(url, headers={"User-Agent": "MHF-Damage-Sim motion importer"})
    try:
        with urlopen(request, timeout=30) as response:
            charset = response.headers.get_content_charset() or "utf-8"
            return response.read().decode(charset, errors="replace")
    except (OSError, URLError) as exc:
        raise RuntimeError(f"Could not fetch {url}: {exc}") from exc


def normalize_name(value: str) -> str:
    return unicodedata.normalize("NFKC", html.unescape(value)).strip()


def extract_catalog_pages(index_html: str) -> dict[str, str]:
    parser = AnchorParser()
    parser.feed(index_html)
    links: dict[str, str] = {}
    for href, label in parser.links:
        normalized_label = normalize_name(label)
        if normalized_label and re.search(r"blog-entry-\d+\.html", href):
            links.setdefault(normalized_label, urljoin(INDEX_URL, href))

    pages: dict[str, str] = {}
    for _source_id, _key, label, _modes in WEAPON_SPECS:
        page_url = links.get(normalize_name(label))
        if not page_url and label == "狩猟笛":
            page_url = links.get("笛")
        if not page_url:
            raise RuntimeError(f"Motion page for {label} was not found in the index.")
        pages[label] = page_url
    return pages


def extract_array(source: str, start: int) -> str:
    quote: str | None = None
    escaped = False
    line_comment = False
    block_comment = False
    depth = 0

    for index in range(start, len(source)):
        char = source[index]
        next_char = source[index + 1] if index + 1 < len(source) else ""

        if line_comment:
            if char == "\n":
                line_comment = False
            continue
        if block_comment:
            if char == "*" and next_char == "/":
                block_comment = False
            continue
        if quote:
            if escaped:
                escaped = False
            elif char == "\\":
                escaped = True
            elif char == quote:
                quote = None
            continue
        if char == "/" and next_char == "/":
            line_comment = True
            continue
        if char == "/" and next_char == "*":
            block_comment = True
            continue
        if char in ("'", '"', "`"):
            quote = char
        elif char == "[":
            depth += 1
        elif char == "]":
            depth -= 1
            if depth == 0:
                return source[start : index + 1]

    raise RuntimeError("Unterminated motion array in source JavaScript.")


def extract_object(raw: str, start: int) -> tuple[str, int]:
    quote: str | None = None
    escaped = False
    depth = 0

    for index in range(start, len(raw)):
        char = raw[index]
        if quote:
            if escaped:
                escaped = False
            elif char == "\\":
                escaped = True
            elif char == quote:
                quote = None
            continue
        if char in ("'", '"', "`"):
            quote = char
        elif char == "{":
            depth += 1
        elif char == "}":
            depth -= 1
            if depth == 0:
                return raw[start : index + 1], index + 1

    raise RuntimeError("Unterminated motion object in source JavaScript.")


def parse_scalar(value: str):
    if value.startswith('"'):
        return json.loads(value)
    if value.startswith("'"):
        return value[1:-1].replace("\\'", "'").replace("\\\\", "\\")
    if value == "true":
        return True
    if value == "false":
        return False
    if value == "null":
        return None
    try:
        return float(value) if "." in value else int(value)
    except ValueError:
        return value


def parse_motion_objects(array_source: str) -> list[dict]:
    objects: list[dict] = []
    index = 1
    while index < len(array_source) - 1:
        if array_source[index] != "{":
            index += 1
            continue
        raw_object, index = extract_object(array_source, index)
        objects.append(
            {key: parse_scalar(value) for key, value in FIELD_VALUE.findall(raw_object)}
        )
    return objects


def parse_motion_arrays(source: str) -> dict[tuple[str, str], list[dict]]:
    arrays: dict[tuple[str, str], list[dict]] = {}
    for match in ARRAY_ASSIGNMENT.finditer(source):
        weapon_id, property_name = match.groups()
        if not property_name.startswith("Motion") and property_name != "Bullet":
            continue
        array_source = extract_array(source, match.end() - 1)
        arrays[(weapon_id, property_name)] = parse_motion_objects(array_source)
    return arrays


def split_power_lines(raw_power: str) -> list[str]:
    return [html.unescape(line).strip() for line in raw_power.split("<br>") if line.strip()]


def parse_power_tokens(line: str) -> list[tuple[float, int, str]]:
    tokens: list[tuple[float, int, str]] = []
    for segment in re.split(r"[・･]", line):
        match = NUMBER_TOKEN.search(segment)
        if not match:
            continue
        value = float(match.group(1))
        repeat = int(match.group(2) or 1)
        tokens.append((value, repeat, segment.strip()))
    return tokens


def infer_attack_type(
    weapon_id: str, mode_id: str, name: str, note: str, token: str = ""
) -> str:
    evidence = f"{name} {note} {token}"
    if re.search(r"肉質無視|固定ダメージ", note) or re.match(
        r"\s*(?:爆発|砲撃|属性砲|竜撃砲|爆竜轟砲|極竜滅砲)", token
    ):
        return "ignore"
    if "砲撃威力" in note and not NUMBER_TOKEN.search(token):
        return "ignore"
    if "打撃弾" in evidence or (
        "打属性" in evidence and "一段目は打属性" not in note
    ):
        return "impact"
    if "弾属性" in evidence or "弾肉質" in evidence or "切断属性" not in evidence:
        if weapon_id in RANGED_WEAPONS or mode_id in {"shoot", "high-angle"}:
            return "shot"
    if "切断属性" in evidence:
        return "cut"
    if weapon_id in RANGED_WEAPONS or mode_id in {"shoot", "high-angle"}:
        return "shot"
    if weapon_id in {"hammer", "horn"}:
        return "impact"
    return "cut"


def parse_hits(motion: dict, weapon_id: str, mode_id: str) -> tuple[list[dict], bool]:
    name = str(motion.get("N", "")).strip()
    note = str(motion.get("C", "")).strip()
    raw_power = str(motion.get("P", "")).strip()
    lines = split_power_lines(raw_power)
    base_line = lines[0] if lines else ""
    base_tokens = parse_power_tokens(base_line)
    sigil_line = next((line for line in lines[1:] if "シジル" in line), "")
    sigil_tokens = parse_power_tokens(sigil_line)
    sigil_values = [
        value
        for value, repeat, _token in sigil_tokens
        for _ in range(repeat)
    ]
    unsupported = "固定ダメージ" in note or (not base_tokens and bool(raw_power))
    hits: list[dict] = []

    def add_hit(value: float | None, token: str, index: int, hit_type: str) -> None:
        hit: dict = {
            "part": f"{index}段目",
            "mv": value,
            "attackType": hit_type,
        }
        if value is None:
            hit["unsupported"] = True
        hits.append(hit)

    if not base_tokens:
        hit_type = infer_attack_type(weapon_id, mode_id, name, note, raw_power)
        add_hit(None, raw_power, 1, "ignore" if hit_type == "ignore" else hit_type)
        unsupported = True
    else:
        hit_index = 1
        for value, repeat, token in base_tokens:
            token_type = infer_attack_type(weapon_id, mode_id, name, note, token)
            for _ in range(repeat):
                add_hit(value, token, hit_index, token_type)
                if hit_index <= len(sigil_values):
                    hits[-1]["sigilBonus"] = sigil_values[hit_index - 1]
                hit_index += 1
            if "+" in token and re.search(r"\d\s*\+\s*[^\d\s]", token):
                add_hit(None, token.split("+", 1)[1], hit_index, "ignore")
                unsupported = True
                hit_index += 1

    if "一段目は打属性" in note and hits:
        hits[0]["attackType"] = "impact"
    if "白ゲージ相当" in note:
        for hit in hits:
            if hit["attackType"] == "impact":
                hit["sharpness"] = "白"
    if "曲射：爆裂型" in name:
        for hit in hits:
            if hit["part"] != "1段目":
                hit["attackType"] = "ignore"

    # Bowgun hit counts and bow arrow spread counts are part of each attack.
    hit_count = str(motion.get("H", "")).strip()
    if len(hits) == 1 and hit_count:
        count_match = re.fullmatch(r"(\d+)(?:\+\S+)?", hit_count)
        if count_match and int(count_match.group(1)) > 1:
            first = hits[0]
            hits = [
                {**first, "part": f"{index}段目"}
                for index in range(1, int(count_match.group(1)) + 1)
            ]

    for hit in hits:
        if hit["mv"] is None:
            unsupported = True
        elif "固定ダメージ" in note:
            hit["mv"] = None
            hit["unsupported"] = True
            unsupported = True

    return hits, unsupported


def convert_motion(motion: dict, weapon_id: str, mode_id: str) -> dict:
    name = str(motion.get("N", "")).strip()
    note = html.unescape(str(motion.get("C", "")).replace("<br>", " / ")).strip()
    hits, unsupported = parse_hits(motion, weapon_id, mode_id)

    style_flags = str(motion.get("S", "1111"))
    if len(style_flags) < 4:
        style_flags = style_flags.ljust(4, "0")
    styles = [
        style_key
        for style_key, style_index in STYLE_FIELD_INDEX.items()
        if style_flags[style_index] == "1"
    ]

    converted: dict = {
        "name": name,
        "styles": styles,
        "hits": hits,
        "eleMod": 0.0 if all(hit["attackType"] == "ignore" for hit in hits) else 1.0,
        "sourcePower": str(motion.get("P", "")),
    }
    if note and note != "-":
        converted["note"] = note
    if unsupported:
        converted["hasUnsupportedHits"] = True
    if "会心乗らない" in note or "会心無効" in note:
        converted["critEligible"] = False
    if "属性" in note:
        element_match = re.search(r"属性\s*([0-9.]+)\s*倍", note)
        if element_match:
            converted["eleMod"] = float(element_match.group(1))

    return converted


def build_dataset(source: str, pages: dict[str, str]) -> tuple[dict, dict[str, int]]:
    arrays = parse_motion_arrays(source)
    weapons: dict = {}
    totals: dict[str, int] = {}

    for source_id, weapon_key, label, mode_specs in WEAPON_SPECS:
        modes = []
        source_url = pages[label]
        for mode_id, mode_label, property_name in mode_specs:
            source_motions = arrays.get((source_id, property_name))
            if source_motions is None:
                raise RuntimeError(
                    f"Missing {source_id}.{property_name} in downloaded motion.js"
                )

            converted_motions = [
                convert_motion(motion, source_id, mode_id)
                for motion in source_motions
            ]
            count = len(converted_motions)
            if count == 0:
                raise RuntimeError(f"No styled motions found for {label} ({mode_label}).")
            for motion in converted_motions:
                if not motion["name"] or not motion["styles"]:
                    raise RuntimeError(
                        f"Invalid motion entry in {label} ({mode_label}): {motion!r}"
                    )
            totals[weapon_key] = totals.get(weapon_key, 0) + len(source_motions)
            modes.append(
                {
                    "id": mode_id,
                    "label": mode_label,
                    "motions": converted_motions,
                }
            )

        weapons[weapon_key] = {
            "name": label,
            "source": source_url,
            "modes": modes,
        }

    return {
        "_source": {
            "index": INDEX_URL,
            "motionScript": "Discovered from each weapon page",
        },
        "weapons": weapons,
    }, totals


def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    index_html = fetch_text(INDEX_URL)
    pages = extract_catalog_pages(index_html)

    motion_script_urls: set[str] = set()
    for index, (label, page_url) in enumerate(pages.items()):
        page_html = fetch_text(page_url)
        if "モーション値" not in page_html:
            raise RuntimeError(f"Page did not contain motion data: {page_url}")
        script_matches = SCRIPT_SOURCE.findall(page_html)
        if not script_matches:
            raise RuntimeError(f"Motion script link was not found on {page_url}")
        motion_script_urls.add(urljoin(page_url, script_matches[0]))
        print(f"Fetched {label}: {page_url}")
        if index < len(pages) - 1:
            time.sleep(0.1)

    if len(motion_script_urls) != 1:
        raise RuntimeError(f"Expected one shared motion script, got {len(motion_script_urls)}.")

    motion_script_url = next(iter(motion_script_urls))
    source = fetch_text(motion_script_url)
    dataset, totals = build_dataset(source, pages)
    dataset["_source"]["motionScript"] = motion_script_url
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(
        json.dumps(dataset, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    print(f"\nWrote {OUTPUT}")
    print(f"Motion entries per weapon: {totals}")
    print(f"Total source motion entries: {sum(totals.values())}")


if __name__ == "__main__":
    main()
