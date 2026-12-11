import concurrent.futures
import html
import json
import re
from pathlib import Path
from urllib.request import Request, urlopen

BASE_URL = "https://" + "xl3lackout.github.io" + "/MHFZ-Ferias-English-Project/buki/"
TD_ID_PATTERN = re.compile(r'<td\b[^>]*\bid\s*=\s*["\']?(l[^"\'\s>]+)["\']?[^>]*>(.*?)</td>', re.IGNORECASE | re.DOTALL)

def clean_text(fragment):
    fragment = re.sub(r"<br\b[^>]*>", "\n", fragment, flags=re.IGNORECASE)
    fragment = re.sub(r"</(?:p|div|li)\s*>", "\n", fragment, flags=re.IGNORECASE)
    fragment = re.sub(r"<(?:p|div|li)\b[^>]*>", "\n", fragment, flags=re.IGNORECASE)
    fragment = re.sub(r"<[^>]*>", "", fragment)
    fragment = html.unescape(fragment).replace("\xa0", " ").replace("\u3000", " ")
    return "\n".join(re.sub(r"\s+", " ", line).strip() for line in fragment.splitlines() if line.strip())

def fetch_buki_html(page_name):
    url = BASE_URL + page_name
    try:
        req = Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urlopen(req, timeout=20) as res:
            raw = res.read()
            for enc in ("utf-8", "cp932", "latin-1"):
                try:
                    return raw.decode(enc)
                except UnicodeDecodeError:
                    continue
    except Exception:
        return None
    return None

def parse_weapon_names(source_html, source_page):
    mapping = {}
    seen_ids = {}
    for raw_id, inner_html in TD_ID_PATTERN.findall(source_html):
        seen_ids[raw_id] = seen_ids.get(raw_id, 0) + 1
        source_id = raw_id if seen_ids[raw_id] == 1 else f"{raw_id}-{seen_ids[raw_id]}"
        direct_name = re.match(r"\s*([^<]+)", inner_html)
        name = html.unescape(direct_name.group(1)).strip() if direct_name else ""
        if not name:
            lines = clean_text(inner_html).splitlines()
            name = lines[0] if lines else ""
        name = re.sub(r"\s+", " ", name).strip()
        if name:
            mapping[f"{source_page}:{source_id}"] = name
    return mapping

def main():
    root = Path(__file__).resolve().parents[1]
    out_path = root / "data" / "i18n_entities_en.json"
    existing = json.loads(out_path.read_text(encoding="utf-8")) if out_path.exists() else {}

    weapons_dir = root / "data" / "weapons"
    pages = set()
    total_weapons = 0
    for jf in sorted(weapons_dir.glob("*.json")):
        for w in json.loads(jf.read_text(encoding="utf-8")):
            total_weapons += 1
            if w.get("sourcePage"):
                pages.add(w["sourcePage"])

    weapons_en = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
        futures = {ex.submit(fetch_buki_html, p): p for p in sorted(pages)}
        for fut in concurrent.futures.as_completed(futures):
            page = futures[fut]
            html_text = fut.result()
            if html_text:
                parsed = parse_weapon_names(html_text, page)
                weapons_en.update(parsed)
                print(f"  [OK] {page}: {len(parsed)} entries")
            else:
                print(f"  [SKIP] {page}: failed")

    existing["weapons"] = dict(sorted(weapons_en.items()))
    out_path.write_text(json.dumps(existing, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nDone! weapons={len(weapons_en)}/{total_weapons}, monsters={len(existing.get('monsters', {}))}")

if __name__ == "__main__":
    main()
