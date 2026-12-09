import json
from pathlib import Path

def main():
    output_dir = Path("data/weapons")
    backup_dir = Path("data/weapons_bak")
    
    for json_path in output_dir.glob("*.json"):
        bak_path = backup_dir / json_path.name
        existing = []
        if json_path.exists():
            try:
                with json_path.open("r", encoding="utf-8") as f:
                    existing = json.load(f)
            except Exception:
                existing = []

        backup = []
        if bak_path.exists():
            try:
                with bak_path.open("r", encoding="utf-8") as f:
                    backup = json.load(f)
            except Exception:
                backup = []

        bak_map = {(w.get("sourcePage"), w.get("sourceId")): w.get("desc") for w in backup if w.get("desc")}

        updated = []
        for w in existing:
            key = (w.get("sourcePage"), w.get("sourceId"))
            if not w.get("desc") and key in bak_map:
                w["desc"] = bak_map[key]
            updated.append(w)

        with json_path.open("w", encoding="utf-8", newline="\n") as output:
            output.write("[\n")
            for index, record in enumerate(updated):
                json.dump(record, output, ensure_ascii=False, separators=(",", ":"))
                output.write(",\n" if index < len(updated) - 1 else "\n")
            output.write("]\n")
        print(f"Restored/Updated desc for {json_path.name} ({len(updated)} records)")

if __name__ == "__main__":
    main()
