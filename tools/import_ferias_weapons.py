import argparse
import concurrent.futures
import html
import json
import re
import shutil
import subprocess
import tempfile
from decimal import Decimal, ROUND_CEILING
from pathlib import Path


SOURCE_ROOT = "https://ferias.life.coocan.jp/buki"
TYPE_PAGES = {
    "sns": "katate",
    "ds": "souken",
    "gs": "taiken",
    "ls": "tachi",
    "hammer": "hammer",
    "hh": "horn",
    "lance": "lance",
    "gl": "gunlance",
    "saf": "slaxe",
    "tonfa": "tonfa",
    "ms": "magspike",
    "lbg": "right",
    "hbg": "heavy",
    "bow": "yumi",
}
TYPE_MULTIPLIERS = {
    "sns": Decimal("1.4"),
    "ds": Decimal("1.4"),
    "gs": Decimal("4.8"),
    "ls": Decimal("4.8"),
    "hammer": Decimal("5.2"),
    "hh": Decimal("5.2"),
    "lance": Decimal("2.3"),
    "gl": Decimal("2.3"),
    "saf": Decimal("5.4"),
    "tonfa": Decimal("1.8"),
    "ms": Decimal("5.4"),
    "lbg": Decimal("1.2"),
    "hbg": Decimal("1.2"),
    "bow": Decimal("1.2"),
}
CAT_WEAPON_PAGES = {"taiken", "tachi", "katate", "souken", "hammer", "horn", "lance", "gunlance", "yumi"}
STATUS_TYPES = {"毒", "麻痺", "睡眠", "爆破"}
GAUGE_COLORS = {
    "r": "red",
    "o": "orange",
    "y": "yellow",
    "g": "green",
    "b": "blue",
    "w": "white",
    "p": "purple",
    "s": "cyan",
}
ROW_PATTERN = re.compile(r"<tr\b[^>]*>.*?</tr>", re.IGNORECASE | re.DOTALL)
CELL_PATTERN = re.compile(r"<td\b([^>]*)>(.*?)</td>", re.IGNORECASE | re.DOTALL)
ID_PATTERN = re.compile(r"\bid\s*=\s*[\"']?([^\"'\s>]+)", re.IGNORECASE)


def source_pages():
    for weapon_type, stem in TYPE_PAGES.items():
        variants = ["", "_g", "_s"]
        if stem in CAT_WEAPON_PAGES:
            variants.append("_n")
        for variant in variants:
            yield weapon_type, f"{stem}{variant}.htm"


def fetch_page(curl_path, page_name):
    result = subprocess.run(
        [
            curl_path,
            "--fail",
            "--silent",
            "--show-error",
            "--location",
            "--max-time",
            "120",
            f"{SOURCE_ROOT}/{page_name}",
        ],
        check=True,
        capture_output=True,
    )
    return result.stdout.decode("cp932")


def clean_text(fragment):
    fragment = re.sub(r"<br\b[^>]*>", "\n", fragment, flags=re.IGNORECASE)
    fragment = re.sub(r"</(?:p|div|li)\s*>", "\n", fragment, flags=re.IGNORECASE)
    fragment = re.sub(r"<(?:p|div|li)\b[^>]*>", "\n", fragment, flags=re.IGNORECASE)
    fragment = re.sub(r"<[^>]*>", "", fragment)
    fragment = html.unescape(fragment).replace("\xa0", " ").replace("\u3000", " ")
    return "\n".join(re.sub(r"\s+", " ", line).strip() for line in fragment.splitlines() if line.strip())


def parse_gauge(fragment):
    lists = re.findall(r"<ul\b[^>]*>(.*?)</ul>", fragment, re.IGNORECASE | re.DOTALL)
    if len(lists) < 2:
        return None

    def parse_segments(content):
        segments = {}
        for class_name in re.findall(r"<li\b[^>]*\bclass\s*=\s*[\"']([^\"']+)", content, re.IGNORECASE):
            color_code = next((token for token in class_name.split() if token in GAUGE_COLORS), None)
            length = re.search(r"\bs(\d+)\b", class_name)
            if color_code and length:
                color = GAUGE_COLORS[color_code]
                segments[color] = segments.get(color, 0) + int(length.group(1))
        return segments

    normal = parse_segments(lists[0])
    plus1 = parse_segments(lists[1])
    return {"normal": normal, "plus1": plus1} if normal or plus1 else None


def parse_stats(fragment, weapon_type, source_page, source_id, name, level, detail_cells):
    lines = clean_text(fragment).splitlines()
    attack_match = re.match(r"\s*(\d+)", lines[0]) if lines else None
    affinity_match = re.search(r"(-?\d+)\s*%", lines[0]) if lines else None
    if not attack_match or not affinity_match:
        raise ValueError(f"Unrecognized attack stats in {source_page}#{source_id}: {lines!r}")

    display_attack = int(attack_match.group(1))
    multiplier = TYPE_MULTIPLIERS[weapon_type]
    raw = int((Decimal(display_attack) / multiplier).to_integral_value(rounding=ROUND_CEILING))
    elements = []
    statuses = []
    defense = None
    for line in lines[1:]:
        value_match = re.fullmatch(r"(.+?)\s+(-?\d+)", line)
        if not value_match:
            continue
        attribute_type, value = value_match.group(1).strip(), int(value_match.group(2))
        if attribute_type in STATUS_TYPES:
            statuses.append({"type": attribute_type, "value": value})
        elif attribute_type in {"防御", "防御力"}:
            defense = value
        else:
            elements.append({"type": attribute_type, "value": value})

    record = {
        "type": weapon_type,
        "name": name,
        "raw": raw,
        "displayAttack": display_attack,
        "affinity": int(affinity_match.group(1)),
        "ele": elements[0]["value"] if elements else 0,
        "elements": elements,
        "status": statuses[0]["value"] if statuses else 0,
        "sourcePage": source_page,
        "sourceId": source_id,
    }
    if elements:
        record["eleType"] = elements[0]["type"]
    if statuses:
        record["statusType"] = statuses[0]["type"]
    if len(elements) > 1:
        record["additionalElements"] = elements[1:]
    if len(statuses) > 1:
        record["additionalStatuses"] = statuses[1:]
    if defense is not None:
        record["defense"] = defense
    if level is not None:
        record["level"] = level

    gauge_cell = detail_cells[0]
    gauge = parse_gauge(gauge_cell)
    if gauge:
        record["gauge"] = gauge
        reach_match = re.search(r"リーチ\s*[:：]\s*(長|中|短)", clean_text(gauge_cell))
        if reach_match:
            record["reach"] = reach_match.group(1)
    if weapon_type in {"lbg", "hbg"}:
        record["weaponDetails"] = {
            "handling": clean_text(detail_cells[0]),
            "ammo": clean_text(detail_cells[1]),
        }
    elif weapon_type == "bow":
        record["weaponDetails"] = {
            "shotType": clean_text(detail_cells[0]),
            "coatings": clean_text(detail_cells[1]),
        }
    elif weapon_type in {"gl", "hh", "saf", "ms"} and len(detail_cells) > 1:
        type_specific = clean_text(detail_cells[0])
        if type_specific:
            record["weaponDetails"] = {"typeSpecific": type_specific}
    return record


def parse_page(source_html, weapon_type, source_page):
    records = []
    seen_ids = {}
    for row in ROW_PATTERN.findall(source_html):
        cells = CELL_PATTERN.findall(row)
        if not cells:
            continue
        id_match = ID_PATTERN.search(cells[0][0])
        if not id_match or not id_match.group(1).startswith("l"):
            continue

        source_id = id_match.group(1)
        seen_ids[source_id] = seen_ids.get(source_id, 0) + 1
        if seen_ids[source_id] > 1:
            source_id = f"{source_id}-{seen_ids[source_id]}"
        if len(cells) < 4:
            raise ValueError(f"Incomplete weapon row in {source_page}#{source_id}")

        first_cell = cells[0][1]
        direct_name = re.match(r"\s*([^<]+)", first_cell)
        name = html.unescape(direct_name.group(1)).strip() if direct_name else ""
        if not name:
            name = clean_text(first_cell).splitlines()[0]
        name = re.sub(r"\s+", " ", name).strip()
        stage_match = re.search(r"Lv\.?\s*(\d+)", clean_text(first_cell), re.IGNORECASE)
        level = int(stage_match.group(1)) if stage_match else None

        record = parse_stats(
            cells[2][1],
            weapon_type,
            source_page,
            source_id,
            name,
            level,
            [cell[1] for cell in cells[3:5]],
        )
        records.append(record)
    return records


def write_records(path, records):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="\n") as output:
        output.write("[\n")
        for index, record in enumerate(records):
            json.dump(record, output, ensure_ascii=False, separators=(",", ":"))
            output.write(",\n" if index < len(records) - 1 else "\n")
        output.write("]\n")


def main():
    parser = argparse.ArgumentParser(description="Import MHF weapon data from Ferias.")
    parser.add_argument("--source-dir", type=Path, help="Use already downloaded HTML files instead of fetching them.")
    parser.add_argument("--output-dir", type=Path, default=Path(__file__).resolve().parents[1] / "data" / "weapons")
    parser.add_argument("--manifest", type=Path, default=Path(__file__).resolve().parents[1] / "data" / "weapons.json")
    args = parser.parse_args()

    pages = list(source_pages())
    if args.source_dir:
        page_html = {page_name: (args.source_dir / page_name).read_bytes().decode("cp932") for _, page_name in pages}
    else:
        curl_path = shutil.which("curl.exe") or shutil.which("curl")
        if not curl_path:
            raise RuntimeError("curl is required to download the Ferias weapon pages.")
        with concurrent.futures.ThreadPoolExecutor(max_workers=6) as executor:
            downloads = executor.map(lambda item: (item[1], fetch_page(curl_path, item[1])), pages)
            page_html = dict(downloads)

    grouped = {weapon_type: [] for weapon_type in TYPE_PAGES}
    for weapon_type, page_name in pages:
        grouped[weapon_type].extend(parse_page(page_html[page_name], weapon_type, page_name))

    if not sum(len(records) for records in grouped.values()):
        raise RuntimeError("No weapon records were found in the source pages.")
    for weapon_type, records in grouped.items():
        if not records:
            raise ValueError(f"No weapon records were found for type {weapon_type}.")

    for weapon_type, records in grouped.items():
        write_records(args.output_dir / f"{weapon_type}.json", records)

    manifest = {
        "source": SOURCE_ROOT,
        "types": {weapon_type: f"data/weapons/{weapon_type}.json" for weapon_type in TYPE_PAGES},
    }
    args.manifest.parent.mkdir(parents=True, exist_ok=True)
    args.manifest.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    for weapon_type, records in grouped.items():
        print(f"{weapon_type}: {len(records)} records")
    print(f"Total: {sum(len(records) for records in grouped.values())} records")


if __name__ == "__main__":
    main()
