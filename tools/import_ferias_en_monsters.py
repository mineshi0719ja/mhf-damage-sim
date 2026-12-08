#!/usr/bin/env python3
"""Import Ferias English hitzones and quest defense rates into monsters.json."""

from __future__ import annotations

import argparse
import concurrent.futures
from collections import Counter
import html
import json
import re
import sys
import unicodedata
from html.parser import HTMLParser
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import unquote, urljoin, urlparse
from urllib.request import Request, urlopen


BASE_URL = "https://xl3lackout.github.io/MHFZ-Ferias-English-Project/"
INDEX_URL = urljoin(BASE_URL, "mons/mons_n.htm")
DEFAULT_OUTPUT = Path(__file__).resolve().parents[1] / "data" / "monsters.json"
PAGE_LINK = re.compile(r"^[\w-]+_(?:n|nh|ng|ni|nt)\.htm$", re.IGNORECASE)
PAGE_SUFFIX = re.compile(r"^(?P<slug>.+)_(?P<kind>nh|ng|ni|nt|n)$", re.IGNORECASE)
NUMBER = re.compile(r"^\s*(-?\d+(?:\.\d+)?)\s*(?:x|%)?\s*$", re.IGNORECASE)

MONSTER_TRANSLATIONS = {
    "abiorugu": "アビオルグ",
    "akamu": "アカムトルム",
    "akantor": "アカムトルム",
    "amatsu": "アマツマガツチ",
    "anorupatisu": "アノルパティス",
    "aruganosu": "アルガノス",
    "baruragaru": "バルラガル",
    "barioth": "ベリオロス",
    "basarios": "バサルモス",
    "berukyurosu": "ベルキュロス",
    "bogabadorumu": "ボガバドルム",
    "brachydios": "ブラキディオス",
    "chameleos": "オオナズチ",
    "cephadrome": "ドスガレオス",
    "congalala": "ババコンガ",
    "daimyo hermitaur": "ダイミョウザザミ",
    "deviljho": "イビルジョー",
    "diablos": "ディアブロス",
    "diorex": "ディオレックス",
    "disufiroa": "ディスフィロア",
    "doragyurosu": "ドラギュロス",
    "duremudira": "ドゥレムディラ",
    "dyuragaua": "デュラガウア",
    "elzelion": "エルゼリオン",
    "espinas": "エスピナス",
    "farunokku": "ファルノック",
    "fatalis": "ミラボレアス",
    "forokururu": "フォロクルル",
    "gasurabazura": "ガスラバズラ",
    "gendrome": "ドスゲネポス",
    "gogomoa": "ゴゴモア",
    "garuba daora": "ガルバダオラ",
    "giaorugu": "ギアオルグ",
    "goruganosu": "ゴルガノス",
    "gore magala": "ゴア・マガラ",
    "gravios": "グラビモス",
    "green plesioth": "ガノトトス",
    "great thunderbug": "大雷光虫",
    "gureadomosu": "グレアドモス",
    "gurenzeburu": "グレンゼブル",
    "guanzorumu": "グァンゾルム",
    "gypceros": "ゲリョス",
    "harudomerugu": "ハルドメルグ",
    "herbivore": "草食種",
    "hermitaur": "ヤオザミ",
    "hypnoc": "ヒプノック",
    "hornetaur": "カンタロス",
    "hyujikiki": "ヒュジキキ",
    "inagami": "イナガミ",
    "iodrome": "ドスイーオス",
    "kamu": "カム・オルガロン",
    "keoaruboru": "ケオアルボル",
    "kelbi": "ケルビ",
    "khezu": "フルフル",
    "kirin": "キリン",
    "kuarusepusu": "クアルセプス",
    "kushala daora": "クシャルダオラ",
    "lao-shan lung": "ラオシャンロン",
    "lunastra": "ナナ・テスカトリ",
    "melynx": "メラルー",
    "meraginasu": "メラギナス",
    "midogaron": "ミドガロン",
    "mi ru": "ミ・ル",
    "monoblos": "モノブロス",
    "mosswine": "モス",
    "nargacuga": "ナルガクルガ",
    "nono": "ノノ・オルガロン",
    "odibatorasu": "オディバトラス",
    "orugaron": "オルガロン",
    "pariapuria": "パリアプリア",
    "plesioth": "ガノトトス",
    "poborubarumu": "ポボルバルム",
    "pokaradon": "ポカラドン",
    "rajang": "ラージャン",
    "rathalos": "リオレウス",
    "rathian": "リオレイア",
    "raviente": "ラヴィエンテ",
    "rebidiora": "レビディオラ",
    "rukodiora": "ルコディオラ",
    "seregios": "セルレギオス",
    "shagaru magala": "シャガルマガラ",
    "shantien": "シャンティエン",
    "shen gaoren": "シェンガオレン",
    "shogun ceanataur": "ショウグンギザミ",
    "taikun zamuza": "タイクンザムザ",
    "teostra": "テオ・テスカトル",
    "tigrex": "ティガレックス",
    "toatesukatora": "トア・テスカトラ",
    "toa tesukatora": "トア・テスカトラ",
    "toridcless": "トリドクレス",
    "toa tesukatora": "トア・テスカトラ",
    "unknown": "アンノウン",
    "uragaan": "ウラガンキン",
    "varusaburosu": "ヴァルサブロス",
    "volganos": "ヴォルガノス",
    "voljang": "ヴォージャン",
    "yama kurai": "ヤマクライ",
    "yama tsukami": "ヤマツカミ",
    "yian garuga": "イャンガルルガ",
    "yian kut-ku": "イャンクック",
    "zenas erisu": "ゼナセリス",
    "zenaserisu": "ゼナセリス",
    "zerureusu": "ゼルレウス",
    "zinogre": "ジンオウガ",
    "abceros": "アプケロス",
    "apceros": "アプケロス",
    "aptonoth": "アプトノス",
    "anteka": "アンテカ",
    "blango": "ブランゴ",
    "blangonga": "ドドブランゴ",
    "brook": "ブルック",
    "bullfango": "ファンゴ",
    "bulldrome": "ドスファンゴ",
    "burukku": "ブルック",
    "cephalos": "ガレオス",
    "ceanataur": "ガミザミ",
    "conga": "コンガ",
    "egyurasu": "エギュラス",
    "erupe": "エルペ",
    "felyne": "アイルー",
    "genprey": "ゲネポス",
    "giaprey": "ギアノス",
    "ioprey": "イーオス",
    "kokomoa": "ココモア",
    "king shakalaka": "キングチャチャブー",
    "popo": "ポポ",
    "rappy": "ラッピー",
    "remobra": "ガブラス",
    "shakalaka": "チャチャブー",
    "velocidrome": "ドスランポス",
    "velociprey": "ランポス",
    "vespoid": "ランゴスタ",
    "volganos": "ヴォルガノス",
    "uruki": "ウルキー",
    "cactus": "サボテン",
    "rock": "岩",
    "kusubami": "クスバミ",
    "pokara": "ポカラ",
    "goglf l": "ゴウガルフ・レイ",
    "goglf r": "ゴウガルフ・ロロ",
    "lolo": "ゴウガルフ・ロロ",
    "ray": "ゴウガルフ・レイ",
    "akurai": "アクラ・ジェビア",
    "akura jebia": "アクラ・ジェビア",
    "akura vashimu": "アクラ・ヴァシム",
    "voljang": "ヴォージャン",
    "gosharag": "ゴシャハギ",
    "farunokku": "ファルノック",
    "duremudira（area 1）": "ドゥレムディラ",
    "duremudira（area 2）": "ドゥレムディラ",
    "duremudira (area 1)": "ドゥレムディラ",
    "duremudira (area 2)": "ドゥレムディラ",
}

NAME_ALIASES = {
    "rathalos[azure]": ("rathalos", "亜種"),
    "rathalos[silver]": ("rathalos", "希少種"),
    "rathian[pink]": ("rathian", "亜種"),
    "rathian[gold]": ("rathian", "希少種"),
    "fatalis[black]": ("fatalis", "黒龍"),
    "fatalis[crimson]": ("fatalis", "紅龍"),
    "fatalis[white]": ("fatalis", "祖龍"),
    "gypceros[purple]": ("gypceros", "亜種"),
    "hypnoc[bright]": ("hypnoc", "繁殖期"),
    "hypnoc[silver]": ("hypnoc", "希少種"),
    "espinas[orange]": ("espinas", "亜種"),
    "espinas[white]": ("espinas", "希少種"),
    "azure rathalos": ("rathalos", "亜種"),
    "blue yian kut-ku": ("yian kut-ku", "亜種"),
    "black diablos": ("diablos", "亜種"),
    "black gravios": ("gravios", "亜種"),
    "bright hypnoc": ("hypnoc", "繁殖期"),
    "crimson fatalis": ("fatalis", "紅龍"),
    "gold rathian": ("rathian", "希少種"),
    "green plesioth": ("plesioth", "亜種"),
    "orange espinas": ("espinas", "亜種"),
    "pink rathian": ("rathian", "亜種"),
    "purple gypceros": ("gypceros", "亜種"),
    "red khezu": ("khezu", "亜種"),
    "red volganos": ("volganos", "亜種"),
    "rusted kushala daora": ("kushala daora", "錆びた個体"),
    "silver hypnoc": ("hypnoc", "希少種"),
    "silver rathalos": ("rathalos", "希少種"),
    "stygian zinogre": ("zinogre", "亜種"),
    "white espinas": ("espinas", "希少種"),
    "white fatalis": ("fatalis", "祖龍"),
    "white monoblos": ("monoblos", "亜種"),
    "ashen lao-shan lung": ("lao-shan lung", "亜種"),
    "berserk raviente": ("raviente", "猛狂期"),
    "unknown (ra-ro)": ("unknown", "ラ・ロ"),
}
PAGE_NAME_OVERRIDES = {
    "bogak_ni": "極み襲うボガバドルム",
    "dolem_nt": "極み傲るドゥレムディラ",
    "joek_ng": "極み喰らうイビルジョー",
    "nalgak_ng": "極み駆けるナルガクルガ",
    "zeruk_ng": "極み耀くゼルレウス",
}
MUSOU_NAME_OVERRIDES = {
    "bogabadorumu": "極み襲うボガバドルム",
    "deviljho": "極み喰らうイビルジョー",
    "duremudira": "極み傲るドゥレムディラ",
    "elzelion": "極み灼き凍るエルゼリオン",
    "guanzorumu": "極み統べるグァンゾルム",
    "nargacuga": "極み駆けるナルガクルガ",
    "zerureusu": "極み耀くゼルレウス",
    "zinogre": "極み吼えるジンオウガ",
}
HR5_ZENITH_PAGE_IDS = {
    "amatsu_nh",
    "berio_nh",
    "buraki_nh",
    "goa_nh",
    "joe_nh",
    "nalga_nh",
    "shagal_nh",
    "ura_nh",
    "zin_nh",
    "zingoku_nh",
}

PART_TRANSLATIONS = {
    "head": "頭",
    "neck": "首",
    "back": "背中",
    "belly": "腹",
    "stomach": "腹",
    "chest": "胸",
    "torso": "胴",
    "body": "胴",
    "tail": "尻尾",
    "tail tip": "尾先",
    "tail end": "尾先",
    "wing": "翼",
    "left wing": "左翼",
    "right wing": "右翼",
    "wing tip": "翼先",
    "leg": "脚",
    "legs": "脚",
    "foreleg": "前脚",
    "front leg": "前脚",
    "hind leg": "後脚",
    "hindleg": "後脚",
    "left leg": "左脚",
    "right leg": "右脚",
    "arm": "腕",
    "left arm": "左腕",
    "right arm": "右腕",
    "front": "前面",
    "rear": "後面",
    "back leg": "後脚",
    "claw": "爪",
    "horn": "角",
    "shell": "甲殻",
    "carapace": "甲殻",
    "weak point": "弱点",
    "fin": "ヒレ",
    "abdomen": "腹部",
    "jaw": "顎",
    "mouth": "口",
    "neck base": "首元",
    "head (broken)": "頭（破壊後）",
    "head (hard)": "頭（硬化時）",
    "head (soft)": "頭（軟化時）",
    "left claw": "左爪",
    "right claw": "右爪",
    "whole body": "全身",
    "crystal": "結晶",
    "pincer": "ハサミ",
    "hand": "手",
    "throat": "喉",
    "subtail": "尻尾下部",
    "left subtail": "左尻尾下部",
    "right subtail": "右尻尾下部",
    "tail cut": "尻尾切断",
    "talon": "鉤爪",
    "fang": "牙",
    "back/tail": "背中／尻尾",
    "back spines": "背中の棘",
    "left foreleg": "左前脚",
    "right foreleg": "右前脚",
    "tongue": "舌",
    "belly/leg": "腹／脚",
    "face": "顔",
    "eye": "目",
    "feeler": "触角",
    "mouth inside": "口内",
    "tentacle": "触手",
    "ice tail": "氷尾",
    "left hind leg": "左後脚",
    "right hind leg": "右後脚",
    "left leg/belly": "左脚／腹",
    "head/neck": "頭／首",
    "wing tip/tail tip": "翼先／尾先",
    "tail armr": "尻尾（甲殻）",
    "wings": "翼",
    "wingleg": "翼脚",
    "tail midsection": "尻尾中部",
    "shoulder": "肩",
    "weak point/body inside": "弱点／体内",
    "weak point/shell inside": "弱点／殻内部",
    "webbing": "翼膜",
    "??": "不明",
    "?": "不明",
    "？？": "不明",
    "-": "不明",
}

HEADER_ALIASES = {
    "part": "part",
    "cutting": "cut",
    "cut": "cut",
    "impact": "impact",
    "shot": "shot",
    "fire": "fire",
    "water": "water",
    "thndr": "thunder",
    "thunder": "thunder",
    "dragon": "dragon",
    "ice": "ice",
}
HITZONE_FIELDS = ("cut", "impact", "shot", "fire", "water", "thunder", "dragon", "ice")
STATE_QUALIFIERS = {
    "normal": "通常時",
    "rage": "怒り時",
    "c&r": "特殊状態（C&R）",
    "gr": "G級",
    "g-rank": "G級",
    "g rank": "G級",
    "gou": "剛種",
    "goushu": "剛種",
    "剛種": "剛種",
    "supremacy": "覇種",
    "覇種": "覇種",
    "burst": "烈種",
    "resshu": "烈種",
    "烈種": "烈種",
    "origin": "始種",
    "始種": "始種",
    "hc": "HC",
    "henshu": "変種",
    "musou": "無双襲撃戦",
    "zenith": "辿異種",
}
RANK_TRANSLATIONS = {
    "lr": "下位",
    "low rank": "下位",
    "hr": "上位",
    "high rank": "上位",
    "hr elite": "上位",
    "hrelite": "上位",
    "hr5": "上位",
    "gr": "G級",
    "gou": "剛種",
    "goushu": "剛種",
    "supremacy": "覇種",
    "burst": "烈種",
    "resshu": "烈種",
    "origin": "始種",
    "剛種": "剛種",
    "覇種": "覇種",
    "烈種": "烈種",
    "始種": "始種",
    "hc": "HC",
    "henshu": "変種",
    "zenith": "辿異種",
    "musou": "無双襲撃戦",
    "extreme": "極み個体",
    "arena": "闘技場",
    "interception": "迎撃戦",
    "逆襲": "逆襲",
}
RANK_STATE_ALIASES = {
    "剛種": {"gou", "goushu"},
    "覇種": {"supremacy"},
    "烈種": {"burst", "resshu"},
    "始種": {"origin"},
    "HC": {"hc"},
    "変種": {"henshu"},
    "G級": {"gr", "g-rank", "g rank"},
    "辿異種": {"zenith"},
    "無双襲撃戦": {"musou"},
}
DEFAULT_DEFENSE_BY_KIND = {
    "n": (1.0, "rank default: LR median"),
    "nh": (0.75, "rank default: HR/変種 median"),
    "ng": (0.75, "rank default: GR median"),
    "ni": (0.17, "rank default: Zenith median"),
    "nt": (1.0, "neutral default: no rank data"),
}
SUFFIX_STATES = {
    "n": "通常種",
    "nh": "変種",
    "ng": "G級",
    "ni": "辿異種",
    "nt": "特殊状態",
}
PAGE_KIND_PATTERN = re.compile(r"^[\w-]+_(?:n|nh|ng|ni|nt)\.htm$", re.IGNORECASE)
JAPANESE_TEXT = re.compile(r"[ぁ-んァ-ン一-龯]")


class FeriasParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.title_parts: list[str] = []
        self.monster_name_parts: list[str] = []
        self.links: list[tuple[str, str]] = []
        self.tables: dict[str, list[list[str]]] = {
            "niku": [],
            "hp": [],
            "izyo": [],
            "down": [],
        }
        self.meta_refresh: str | None = None
        self._in_title = False
        self._in_monster_name = False
        self._anchor_href: str | None = None
        self._anchor_text: list[str] = []
        self._active_table: str | None = None
        self._table_depth = 0
        self._row: list[str] | None = None
        self._cell: list[str] | None = None

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        attr = {key.lower(): value or "" for key, value in attrs}
        if tag == "title":
            self._in_title = True
        elif tag == "div" and attr.get("id", "").lower() == "monsname":
            self._in_monster_name = True
        elif tag == "a":
            self._anchor_href = attr.get("href")
            self._anchor_text = []
        elif tag == "meta" and attr.get("http-equiv", "").lower() == "refresh":
            match = re.search(r"url\s*=\s*['\"]?([^;'\"\s]+)", attr.get("content", ""), re.I)
            if match:
                self.meta_refresh = html.unescape(match.group(1))

        if tag == "table":
            table_id = attr.get("id", "").lower()
            if self._active_table is None and table_id in self.tables:
                self._active_table = table_id
                self._table_depth = 1
            elif self._active_table is not None:
                self._table_depth += 1
        elif self._active_table is not None and self._table_depth == 1:
            if tag == "tr":
                self._row = []
            elif tag in {"td", "th"} and self._row is not None:
                self._cell = []
            elif tag == "br" and self._cell is not None:
                self._cell.append(" ")

    def handle_endtag(self, tag: str) -> None:
        if tag == "title":
            self._in_title = False
        elif tag == "div" and self._in_monster_name:
            self._in_monster_name = False
        elif tag == "a" and self._anchor_href is not None:
            self.links.append((self._anchor_href, "".join(self._anchor_text).strip()))
            self._anchor_href = None
            self._anchor_text = []

        if self._active_table is not None:
            if tag in {"td", "th"} and self._cell is not None and self._row is not None:
                self._row.append(" ".join("".join(self._cell).split()))
                self._cell = None
            elif tag == "tr" and self._row is not None:
                if self._row:
                    self.tables[self._active_table].append(self._row)
                self._row = None
                self._cell = None
            elif tag == "table":
                self._table_depth -= 1
                if self._table_depth == 0:
                    self._active_table = None
                    self._row = None
                    self._cell = None

    def handle_data(self, data: str) -> None:
        if self._in_title:
            self.title_parts.append(data)
        if self._in_monster_name:
            self.monster_name_parts.append(data)
        if self._anchor_href is not None:
            self._anchor_text.append(data)
        if self._cell is not None:
            self._cell.append(data)


def fetch_html(url: str, retries: int = 2) -> str | None:
    request = Request(url, headers={"User-Agent": "MHF-Damage-Sim monster data importer"})
    last_error: Exception | None = None
    for attempt in range(retries + 1):
        try:
            with urlopen(request, timeout=30) as response:
                charset = response.headers.get_content_charset() or "utf-8"
                return response.read().decode(charset, errors="replace")
        except HTTPError as error:
            if error.code == 404:
                return None
            last_error = error
        except (TimeoutError, URLError, OSError) as error:
            last_error = error
        if attempt < retries:
            continue
    raise RuntimeError(f"Failed to fetch {url}: {last_error}") from last_error


def normalize_page_url(href: str, parent_url: str) -> str | None:
    url = urljoin(parent_url, html.unescape(href.strip()))
    parsed = urlparse(url)
    if parsed.scheme != "https" or parsed.netloc.lower() != urlparse(BASE_URL).netloc.lower():
        return None
    prefix = urlparse(BASE_URL).path
    if not parsed.path.startswith(prefix + "mons/"):
        return None
    if not PAGE_LINK.fullmatch(Path(unquote(parsed.path)).name):
        return None
    return url


def parse_number(value: str) -> int | float | None:
    match = NUMBER.fullmatch(value.replace(",", "").strip())
    if not match:
        return None
    number = float(match.group(1))
    return int(number) if number.is_integer() else number


def normalized_key(value: str) -> str:
    return " ".join(value.strip().casefold().split())


def slug_base(url: str) -> tuple[str, str]:
    stem = Path(unquote(urlparse(url).path)).stem
    match = PAGE_SUFFIX.fullmatch(stem)
    if match:
        return match.group("slug"), match.group("kind").lower()
    return stem, "n"


def parse_index_names(index_url: str, parser: FeriasParser) -> dict[str, str]:
    names: dict[str, str] = {}
    for href, label in parser.links:
        url = normalize_page_url(href, index_url)
        if not url or not label:
            continue
        slug, _ = slug_base(url)
        names.setdefault(slug.casefold(), label)
    return names


def get_header_map(row: list[str]) -> dict[str, int] | None:
    mapped: dict[str, int] = {}
    for column_index, label in enumerate(row):
        key = re.sub(r"[^a-z]", "", label.casefold())
        field = HEADER_ALIASES.get(key)
        if field:
            mapped[field] = column_index
    if "part" in mapped and all(field in mapped for field in HITZONE_FIELDS):
        return mapped
    return None


def resolve_hitzone_phase(heading: str) -> str:
    match = re.search(
        r"hitzones?\s*(?:\((.*?)\)|\[([^\]]+)\]|【(.*?)】)?",
        heading,
        re.IGNORECASE,
    )
    label = next((part.strip() for part in match.groups() if part and part.strip()), "") if match else ""
    if not label:
        return "通常時"

    lowered = label.casefold()
    translated_labels = {
        "normal": "通常時",
        "normal state": "通常時",
        "counter: dmg x4": "カウンター時（4倍）",
        "counter: dmg x4 aura": "オーラカウンター時（4倍）",
        "thunder clad": "雷纏い",
        "chest puffed": "胸膨張時",
        "roaring state": "咆哮状態",
        "??": "不明状態",
        "???": "不明状態",
        "？？": "不明状態",
        "？？？": "不明状態",
        "gou": "剛種",
        "goushu": "剛種",
        "supremacy": "覇種",
        "burst": "烈種",
        "resshu": "烈種",
        "origin": "始種",
        "gr": "G級",
        "g-rank": "G級",
        "g rank": "G級",
        "剛種": "剛種",
        "覇種": "覇種",
        "烈種": "烈種",
        "始種": "始種",
        "hc": "HC",
        "henshu": "変種",
        "zenith": "辿異種",
    }
    label_key = re.sub(r"\s+", " ", lowered.replace("：", ":")).strip()
    if label_key in translated_labels:
        return translated_labels[label_key]
    if "1段破壊" in label or re.search(r"\b1(?:st)?\s*(?:part\s*)?break", lowered):
        return "1段破壊後"
    if "2段破壊" in label or re.search(r"\b2(?:nd)?\s*(?:part\s*)?break", lowered):
        return "2段破壊後"
    if "破壊した部位単位" in label:
        return "部位破壊後"
    if "覇種" in label and "復活後" in label:
        return "覇種復活後（怒り）" if "怒" in label else "覇種復活後"
    phase_level = re.search(r"状態\s*(\d+)\s*[(（]?\s*覇種", label)
    if phase_level:
        return f"覇種・状態{phase_level.group(1)}"
    if "怒り" in label or any(word in lowered for word in ("enrag", "rage", "anger")):
        return "怒り時"
    if "転倒" in label or any(word in lowered for word in ("down", "fallen", "flipped")):
        return "転倒中"
    if "結晶" in label or "crystal" in lowered:
        return "結晶状態"
    if "blue" in lowered or "蒼" in label:
        return "蒼状態"
    if "red" in lowered or "紅" in label:
        return "紅状態"
    if "yellow" in lowered or "黄" in label:
        return "黄状態"
    if any(word in lowered for word in ("break", "broken", "destroyed")):
        return "部位破壊後"

    if JAPANESE_TEXT.search(label):
        cleaned = re.sub(r"\s*[（(]?\s*※[^）)]*[）)]?\s*", "", label)
        cleaned = re.sub(r"\s*[\[［].*$", "", cleaned)
        cleaned = cleaned.rstrip(" ([（")
        return cleaned.strip(" ()（）[]") or "通常時"
    return "特殊状態"


def parse_hitzones(rows: list[list[str]]) -> tuple[list[dict[str, object]], list[str]]:
    parts: list[dict[str, object]] = []
    missing_fields: set[str] = set()
    columns: dict[str, int] | None = None
    condition = "通常時"
    phase = "通常時"
    for row in rows:
        heading = " ".join(row)
        if "hitzone" in heading.casefold():
            phase = resolve_hitzone_phase(heading)
            condition = "怒り時" if phase == "怒り時" else "通常時"
            columns = None
            continue
        header = get_header_map(row)
        if header is not None:
            columns = header
            continue
        if columns is None:
            continue
        if len(row) <= columns["part"] or not row[columns["part"]].strip():
            continue
        source_part = row[columns["part"]].strip()
        if source_part.casefold() == "part":
            continue
        values: dict[str, object] = {}
        row_missing_fields: set[str] = set()
        for field in HITZONE_FIELDS:
            index = columns[field]
            value = parse_number(row[index]) if index < len(row) else None
            values[field] = value
            if value is None:
                row_missing_fields.add(field)
        if not any(values[field] is not None for field in ("cut", "impact", "shot")):
            continue
        missing_fields.update(row_missing_fields)
        localized_part = PART_TRANSLATIONS.get(normalized_key(source_part), source_part)
        parts.append(
            {
                "part": localized_part,
                "sourcePart": source_part,
                "condition": condition,
                "phase": phase,
                **values,
            }
        )
    return parts, sorted(missing_fields)


def parse_defense_rates(rows: list[list[str]]) -> list[dict[str, object]]:
    header_index = None
    columns: dict[str, int] = {}
    for row_index, row in enumerate(rows):
        for column_index, label in enumerate(row):
            normalized = re.sub(r"[^a-z]", "", label.casefold())
            if normalized == "defenserate":
                header_index = row_index
                columns["rate"] = column_index
                break
        if header_index is not None:
            break
    if header_index is None:
        return []
    for column_index, label in enumerate(rows[header_index]):
        normalized = re.sub(r"[^a-z]", "", label.casefold())
        if normalized in {"no", "quest", "questno"}:
            columns["quest"] = column_index

    rates: list[dict[str, object]] = []
    for row in rows[header_index + 1 :]:
        rate_index = columns["rate"]
        if rate_index >= len(row):
            continue
        rate = parse_number(row[rate_index])
        if rate is None:
            continue
        quest_index = columns.get("quest", 0)
        quest = row[quest_index].strip() if quest_index < len(row) else ""
        rank_index = quest_index + 1
        rank = row[rank_index].strip() if rank_index < len(row) else ""
        rank_key = normalized_key(rank).strip("[]() ")
        localized_rank = RANK_TRANSLATIONS.get(rank_key, rank)
        rates.append(
            {"quest": quest, "rank": rank, "rankLabel": localized_rank, "rate": rate}
        )
    return rates


def parse_quests(rows: list[list[str]]) -> list[dict[str, object]]:
    columns: dict[str, int] = {}
    header_index = None
    for row_index, row in enumerate(rows):
        labels = {
            re.sub(r"[^a-z]", "", label.casefold()): index
            for index, label in enumerate(row)
        }
        if "hp" in labels and "defenserate" in labels:
            columns = {
                key: labels[key]
                for key in ("no", "hp", "attackmult", "defenserate", "staggermult")
                if key in labels
            }
            header_index = row_index
            break
    if header_index is None or "no" not in columns:
        return []

    quests: list[dict[str, object]] = []
    hp_index = columns["hp"]
    quest_label_index = columns["no"] + 1
    for row in rows[header_index + 1 :]:
        quest_id_index = columns["no"]
        if quest_id_index >= len(row):
            continue
        quest_id = parse_number(row[quest_id_index])
        if quest_id is None:
            continue

        def value_for(field: str) -> int | float | None:
            index = columns.get(field)
            return parse_number(row[index]) if index is not None and index < len(row) else None

        source_label = (
            row[quest_label_index].strip()
            if quest_label_index < min(hp_index, len(row))
            else ""
        )
        rank_key = normalized_key(source_label).strip("[]() ")
        name = RANK_TRANSLATIONS.get(rank_key, source_label)
        if not name:
            name = f"クエスト {quest_id:g}"
        defense_rate = value_for("defenserate")
        hp = value_for("hp")
        if defense_rate is None or hp is None:
            continue
        quests.append(
            {
                "questId": int(quest_id) if float(quest_id).is_integer() else quest_id,
                "name": name,
                "sourceLabel": source_label,
                "rank": RANK_TRANSLATIONS.get(rank_key, source_label),
                "hp": hp,
                "attackMultiplier": value_for("attackmult"),
                "def": defense_rate,
                "staggerMultiplier": value_for("staggermult"),
            }
        )
    return quests


STATUS_TRANSLATIONS = {
    "poison": "毒",
    "paralysis": "麻痺",
    "sleep": "睡眠",
    "stun": "気絶",
    "tranq": "捕獲",
    "blast": "爆破",
}


def translate_status_recovery(value: str) -> str | None:
    if not value:
        return None
    match = re.search(r"(\d+)\s*every\s*(\d+)\s*s", value, re.IGNORECASE)
    if match:
        return f"{match.group(2)}秒ごとに{match.group(1)}減少"
    return value


def translate_status_effect(value: str) -> tuple[int | None, str | None]:
    if not value:
        return None, None
    normalized = unicodedata.normalize("NFKC", value)
    duration_match = re.search(r"(\d+)\s*s\b", normalized, re.IGNORECASE)
    duration = int(duration_match.group(1)) if duration_match else None
    if duration is not None and re.fullmatch(r"\s*\d+\s*s\s*", normalized, re.IGNORECASE):
        return duration, None
    tick_match = re.search(
        r"(\d+)\s*s\s*(?:every|毎に)\s*(\d+)\s*dmg",
        normalized,
        re.IGNORECASE,
    )
    total_match = re.search(r"(?:total|合計)\s*(\d+)\s*dmg", normalized, re.IGNORECASE)
    if tick_match:
        effect = f"{tick_match.group(2)}ダメージを{tick_match.group(1)}秒ごと"
        if total_match:
            effect += f"（合計{total_match.group(1)}ダメージ）"
        return duration, effect
    damage_match = re.search(r"(\d+)\s*dmg", normalized, re.IGNORECASE)
    if damage_match:
        return duration, f"{damage_match.group(1)}ダメージ"
    return duration, value


def parse_status_res(rows: list[list[str]]) -> list[dict[str, object]]:
    header_index = None
    columns: dict[str, int] = {}
    for row_index, row in enumerate(rows):
        for column_index, label in enumerate(row):
            normalized = re.sub(r"[^a-z]", "", label.casefold())
            if normalized == "status":
                header_index = row_index
                columns["status"] = column_index
                break
        if header_index is not None:
            break
    if header_index is None:
        return []
    for column_index, label in enumerate(rows[header_index]):
        normalized = re.sub(r"[^a-z]", "", label.casefold())
        aliases = {
            "res": "initial",
            "restolerance": "tolerance",
            "statusrecovery": "recovery",
            "afflicttime": "effect",
        }
        field = aliases.get(normalized)
        if field:
            columns[field] = column_index

    statuses: list[dict[str, object]] = []
    for row in rows[header_index + 1 :]:
        status_index = columns["status"]
        if status_index >= len(row):
            continue
        source_status = row[status_index].strip()
        status = STATUS_TRANSLATIONS.get(source_status.casefold())
        if not status:
            continue
        row_text = " ".join(row)
        immune = any("immune" in value.casefold() for value in row)

        def cell(field: str) -> str:
            index = columns.get(field)
            return row[index].strip() if index is not None and index < len(row) else ""

        initial = parse_number(cell("initial"))
        tolerance = unicodedata.normalize("NFKC", cell("tolerance"))
        increase_match = re.search(
            r"(\d+(?:\.\d+)?)\s*[:：]\s*(\d+(?:\.\d+)?)\s*x?",
            tolerance,
            re.IGNORECASE,
        )
        increase = parse_number(increase_match.group(1)) if increase_match else None
        max_count = parse_number(increase_match.group(2)) if increase_match else None
        recovery = cell("recovery")
        effect = cell("effect")
        if not effect and re.search(r"\d+\s*dmg", recovery, re.IGNORECASE):
            effect, recovery = recovery, ""
        duration, effect_description = translate_status_effect(effect)
        statuses.append(
            {
                "status": status,
                "sourceStatus": source_status,
                "initial": initial,
                "increase": increase,
                "maxCount": int(max_count) if max_count is not None else None,
                "naturalDecrease": translate_status_recovery(recovery),
                "durationSeconds": duration,
                "effect": effect_description,
                "immune": immune or "immune" in row_text.casefold(),
                "sourceValues": row,
            }
        )
    return statuses


def translate_stagger_condition(value: str) -> str:
    if not value:
        return ""
    normalized = unicodedata.normalize("NFKC", value)
    if "required hp threshold" in normalized.casefold() and "cutting damage" in normalized.casefold():
        return "必要体力まで削り、切断系ダメージを蓄積"
    if "first partbreak stage" in normalized.casefold():
        numbers = re.findall(r"(\d+)\s*stagger", normalized, re.IGNORECASE)
        if len(numbers) >= 2:
            return f"{numbers[0]}回目の怯みで第1段階破壊、{numbers[1]}回目の怯みで第2段階破壊"
    if "only one break required for rewards" in normalized.casefold():
        match = re.search(r"(\d+)\s*stagger", normalized, re.IGNORECASE)
        count = match.group(1) if match else "1"
        return f"{count}回怯みで破壊（報酬は1段階破壊で獲得）"
    if "stagger" in normalized.casefold():
        counts = re.findall(r"(\d+)\s*stagger", normalized, re.IGNORECASE)
        if counts:
            if len(counts) > 1:
                return f"{counts[0]}回目の怯みで破壊、{counts[1]}回目の怯みで追加破壊"
            return "、".join(f"{count}回怯みで破壊" for count in counts)
    return value


def parse_stagger(rows: list[list[str]]) -> list[dict[str, object]]:
    header_index = None
    columns: dict[str, int] = {}
    for row_index, row in enumerate(rows):
        normalized = [re.sub(r"[^a-z]", "", label.casefold()) for label in row]
        if "part" in normalized and "tolerance" in normalized:
            header_index = row_index
            columns["part"] = normalized.index("part")
            columns["tolerance"] = normalized.index("tolerance")
            info_index = next(
                (index for index, label in enumerate(normalized) if "partbreak" in label),
                None,
            )
            if info_index is not None:
                columns["condition"] = info_index
            break
    if header_index is None:
        return []

    parts: list[dict[str, object]] = []
    for row in rows[header_index + 1 :]:
        part_index = columns["part"]
        tolerance_index = columns["tolerance"]
        if max(part_index, tolerance_index) >= len(row):
            continue
        source_part = row[part_index].strip()
        tolerance = parse_number(row[tolerance_index])
        if not source_part or tolerance is None:
            continue
        part_key = normalized_key(source_part).strip(" ?？")
        source_condition = (
            row[columns["condition"]].strip()
            if "condition" in columns and columns["condition"] < len(row)
            else ""
        )
        parts.append(
            {
                "part": PART_TRANSLATIONS.get(part_key, source_part),
                "sourcePart": source_part,
                "tolerance": tolerance,
                "condition": translate_stagger_condition(source_condition),
                "sourceCondition": source_condition,
            }
        )
    return parts


def extract_title_parts(title: str) -> tuple[str, list[str], str | None]:
    qualifiers = re.findall(r"\[([^\]]+)\]|【([^】]+)】", title)
    qualifier_text = [first or second for first, second in qualifiers]
    area_match = re.search(r"[\(（]\s*Area\s*(\d+)\s*[\)）]", title, re.I)
    area = f"第{area_match.group(1)}エリア" if area_match else None
    cleaned = re.sub(r"\[[^\]]+\]|【[^】]+】", "", title)
    cleaned = re.sub(r"[\(（]\s*Area\s*\d+\s*[\)）]", "", cleaned, flags=re.I)
    return " ".join(cleaned.split()).strip(), qualifier_text, area


def translated_name(title: str, index_name: str | None) -> tuple[str, str | None]:
    clean_title, _, _ = extract_title_parts(title)
    candidates = [clean_title, title, index_name or ""]
    for candidate in candidates:
        key = normalized_key(candidate)
        alias = NAME_ALIASES.get(key)
        if alias:
            base_key, variant_state = alias
            base_name = MONSTER_TRANSLATIONS.get(base_key, base_key)
            if variant_state in {"亜種", "希少種", "繁殖期", "猛狂期"}:
                return base_name + variant_state, None
            return f"{base_name}（{variant_state}）", None
    for candidate in candidates:
        key = normalized_key(candidate)
        translation = MONSTER_TRANSLATIONS.get(key)
        if translation:
            return translation, None
    return clean_title or index_name or title, None


def resolve_state(kind: str, qualifiers: list[str], variant_state: str | None, area: str | None) -> str:
    translated_states = []
    for qualifier in qualifiers:
        translated = STATE_QUALIFIERS.get(normalized_key(qualifier))
        if translated and translated not in translated_states:
            translated_states.append(translated)
    if translated_states:
        state = "・".join(translated_states)
        return f"{area}・{state}" if area else state
    if variant_state:
        return f"{area}・{variant_state}" if area else variant_state
    if area:
        return area
    return SUFFIX_STATES.get(kind, "状態不明")


def select_default_defense(
    rates: list[dict[str, object]], kind: str, state: str | None = None
) -> tuple[float, str]:
    if rates:
        for state_part in reversed((state or "").split("・")):
            expected_ranks = RANK_STATE_ALIASES.get(state_part, set()) | {
                normalized_key(state_part)
            }
            selected = next(
                (
                    item
                    for item in rates
                    if normalized_key(
                        str(item.get("rank", "")).strip("[]() ")
                    )
                    in expected_ranks
                ),
                None,
            )
            if selected:
                rank_text = str(selected.get("rankLabel") or selected.get("rank") or "")
                source = f"source ({rank_text or 'quest'} {selected['quest']})"
                return float(selected["rate"]), source
        preferred_ranks = {
            "n": {"lr", "hr"},
            "nh": {"hr", "変種", "henshu"},
            "ng": {"gr", "g"},
            "ni": {"[zenith]", "zenith"},
        }.get(kind, set())
        selected = next(
            (
                item
                for item in rates
                if normalized_key(str(item.get("rank", ""))) in preferred_ranks
            ),
            rates[0],
        )
        rank_text = str(selected.get("rankLabel") or selected.get("rank") or "")
        source = f"source ({rank_text or 'quest'} {selected['quest']})"
        return float(selected["rate"]), source
    return DEFAULT_DEFENSE_BY_KIND.get(
        kind, (1.0, "neutral default: no rank data")
    )


def add_page_defense_ranks(state: str, rates: list[dict[str, object]]) -> str:
    state_parts = state.split("・")
    if "G級" not in state_parts:
        return state

    rank_order = ("剛種", "覇種", "烈種", "始種")
    available_ranks = {
        RANK_TRANSLATIONS.get(
            normalized_key(str(item.get("rank", "")).strip("[]() ")),
            str(item.get("rank", "")).strip("[]() "),
        )
        for item in rates
        if item.get("rank")
    }
    additional_ranks = [
        rank
        for rank in rank_order
        if rank in available_ranks and rank not in state_parts
    ]
    return "・".join((*state_parts, *additional_ranks))


def parse_monster_page(
    url: str, parser: FeriasParser, index_names: dict[str, str]
) -> tuple[list[dict[str, object]], list[str], str | None]:
    stem, kind = slug_base(url)
    page_id = Path(unquote(urlparse(url).path)).stem
    title = " ".join(parser.title_parts).strip() or " ".join(parser.monster_name_parts).strip()
    name_source = " ".join(parser.monster_name_parts).strip() or title
    cleaned_title, qualifiers, area = extract_title_parts(title or name_source)
    index_name = index_names.get(stem.casefold())
    name = ""
    if any(normalized_key(qualifier) == "musou" for qualifier in qualifiers):
        name = MUSOU_NAME_OVERRIDES.get(normalized_key(cleaned_title), "")
    name = name or PAGE_NAME_OVERRIDES.get(page_id.casefold(), "")
    variant_state = None
    if not name:
        name, variant_state = translated_name(title or name_source, index_name)
    state = (
        "HR5・遷悠種"
        if page_id.casefold() in HR5_ZENITH_PAGE_IDS
        else resolve_state(kind, qualifiers, variant_state, area)
    )
    hitzones, missing_fields = parse_hitzones(parser.tables["niku"])
    defenses = parse_defense_rates(parser.tables["hp"])
    quests = parse_quests(parser.tables["hp"])
    status_res = parse_status_res(parser.tables["izyo"])
    stagger = parse_stagger(parser.tables["down"])
    state = add_page_defense_ranks(state, defenses)
    if not hitzones:
        return [], missing_fields, name
    if "無双襲撃戦" in state:
        default_def, defense_source = (
            0.05,
            "rank default: 無双襲撃戦・高難度",
        )
    else:
        default_def, defense_source = select_default_defense(defenses, kind, state)
    records: list[dict[str, object]] = []
    for index, hitzone in enumerate(hitzones):
        record = {
                "monsterId": page_id.casefold(),
                "name": name,
                "state": state,
                "condition": hitzone["condition"],
                "phase": hitzone["phase"],
                "part": hitzone["part"],
                **{field: hitzone[field] for field in HITZONE_FIELDS},
                "def": default_def,
                "defenseRateSource": defense_source,
                "sourcePart": hitzone["sourcePart"],
                "sourceName": cleaned_title or name_source,
                "sourcePage": page_id + ".htm",
                "sourceUrl": url,
            }
        if index == 0:
            record["defenseRates"] = defenses
            record["quests"] = quests
            record["statusRes"] = status_res
            record["stagger"] = stagger
        records.append(record)
    return records, missing_fields, name


def crawl_pages(max_workers: int) -> tuple[list[dict[str, object]], dict[str, object]]:
    index_html = fetch_html(INDEX_URL)
    if index_html is None:
        raise RuntimeError(f"Monster index not found: {INDEX_URL}")
    index_parser = FeriasParser()
    index_parser.feed(index_html)
    index_names = parse_index_names(INDEX_URL, index_parser)
    pending = {
        url
        for href, _ in index_parser.links
        if (url := normalize_page_url(href, INDEX_URL)) is not None
    }
    if not pending:
        raise RuntimeError(f"No monster links found at {INDEX_URL}")

    visited: set[str] = set()
    records: list[dict[str, object]] = []
    missing_pages: list[str] = []
    pages_without_hitzones: list[str] = []
    untranslated: set[str] = set()
    incomplete_hitzones: dict[str, list[str]] = {}
    while pending:
        batch = sorted(pending - visited)
        pending.clear()
        if not batch:
            break
        with concurrent.futures.ThreadPoolExecutor(max_workers=max_workers) as pool:
            futures = {pool.submit(fetch_html, url): url for url in batch}
            for future in concurrent.futures.as_completed(futures):
                requested_url = futures[future]
                visited.add(requested_url)
                page_html = future.result()
                if page_html is None:
                    missing_pages.append(requested_url)
                    continue
                parser = FeriasParser()
                parser.feed(page_html)
                if parser.meta_refresh:
                    redirect_url = normalize_page_url(parser.meta_refresh, requested_url)
                    if redirect_url and redirect_url not in visited:
                        pending.add(redirect_url)
                    continue

                page_records, missing_fields, name = parse_monster_page(
                    requested_url, parser, index_names
                )
                if page_records:
                    records.extend(page_records)
                    if not JAPANESE_TEXT.search(name):
                        untranslated.add(name)
                    if missing_fields:
                        incomplete_hitzones[requested_url] = missing_fields
                else:
                    pages_without_hitzones.append(requested_url)

                for href, _ in parser.links:
                    linked_url = normalize_page_url(href, requested_url)
                    if linked_url and linked_url not in visited:
                        pending.add(linked_url)

    labels_by_page: dict[tuple[str, str], list[str]] = {}
    for row in records:
        label_key = (str(row["name"]), str(row["state"]))
        page_id = str(row["monsterId"])
        pages = labels_by_page.setdefault(label_key, [])
        if page_id not in pages:
            pages.append(page_id)
    page_name_suffixes = {
        page_id: f"（別個体{index}）"
        for (name, state), page_ids in labels_by_page.items()
        if len(page_ids) > 1
        for index, page_id in enumerate(sorted(page_ids), start=1)
        if index > 1
    }
    for row in records:
        suffix = page_name_suffixes.get(str(row["monsterId"]))
        if suffix:
            row["name"] = str(row["name"]) + suffix

    records.sort(
        key=lambda row: (
            str(row["name"]),
            str(row["state"]),
            str(row["monsterId"]),
        )
    )
    metadata = {
        "indexPages": 1,
        "visitedPages": len(visited),
        "monsterPages": len({row["monsterId"] for row in records}),
        "partRows": len(records),
        "questRows": sum(len(row.get("quests", [])) for row in records if "quests" in row),
        "statusTables": sum(bool(row.get("statusRes")) for row in records if "statusRes" in row),
        "staggerTables": sum(bool(row.get("stagger")) for row in records if "stagger" in row),
        "missingPages": sorted(missing_pages),
        "pagesWithoutHitzones": sorted(pages_without_hitzones),
        "untranslatedNames": sorted(untranslated),
        "incompleteHitzones": incomplete_hitzones,
        "conditions": dict(Counter(str(row["condition"]) for row in records)),
        "phases": dict(Counter(str(row["phase"]) for row in records)),
    }
    return records, metadata


def main() -> int:
    argument_parser = argparse.ArgumentParser(description=__doc__)
    argument_parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    argument_parser.add_argument("--workers", type=int, default=4)
    args = argument_parser.parse_args()
    if not 1 <= args.workers <= 8:
        argument_parser.error("--workers must be between 1 and 8")

    try:
        records, report = crawl_pages(args.workers)
    except Exception as error:
        print(f"Import failed: {error}", file=sys.stderr)
        return 1
    if not records:
        print("Import failed: no hitzone rows were extracted.", file=sys.stderr)
        return 1

    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(
        json.dumps(records, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(
        f"Imported {report['partRows']} part rows from "
        f"{report['monsterPages']} monster pages "
        f"({report['visitedPages']} linked pages visited)."
    )
    print(
        f"Imported {report['questRows']} quest rows, "
        f"{report['statusTables']} status-resistance tables, and "
        f"{report['staggerTables']} stagger tables."
    )
    print(f"Wrote: {args.output}")
    print(f"Untranslated names: {len(report['untranslatedNames'])}")
    print(f"Pages without hitzone table: {len(report['pagesWithoutHitzones'])}")
    print(f"Pages with incomplete hitzone fields: {len(report['incompleteHitzones'])}")
    print(f"Hitzone conditions: {report['conditions']}")
    print(f"Hitzone phases: {report['phases']}")
    if report["untranslatedNames"]:
        print("Untranslated: " + ", ".join(report["untranslatedNames"]))
    if report["missingPages"]:
        print(f"Missing linked pages: {len(report['missingPages'])}")
    if report["pagesWithoutHitzones"]:
        print("No hitzone table: " + ", ".join(report["pagesWithoutHitzones"]))
    if report["incompleteHitzones"]:
        print(f"Incomplete fields: {report['incompleteHitzones']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
