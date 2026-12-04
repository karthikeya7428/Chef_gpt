import json
import re
import subprocess
from datetime import datetime
from pathlib import Path

from database import db, check_connection


def slugify(name):
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def main():
    if not check_connection():
        raise SystemExit("MongoDB connection failed")

    backend_dir = Path(__file__).resolve().parent
    exported = subprocess.run(
        ["node", str(backend_dir / "export_recipes.js")],
        cwd=str(backend_dir),
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=True,
    )
    recipes = json.loads(exported.stdout)
    now = datetime.now()
    imported = 0

    for recipe in recipes:
        slug = slugify(recipe["name"])
        document = {
            "name": recipe["name"],
            "slug": slug,
            "cuisine": recipe["cuisine"],
            "category": recipe["cat"],
            "diet": recipe["diet"],
            "emoji": recipe["emoji"],
            "prep": int(recipe["prep"]),
            "cook": int(recipe["cook"]),
            "servings": int(recipe["serv"]),
            "nutrition": recipe["nutrition"],
            "ingredients": recipe["ingredients"],
            "instructions": recipe["instructions"],
            "cooking_time": int(recipe["prep"]) + int(recipe["cook"]),
            "updated_at": now,
        }

        result = db.recipes.update_one(
            {"slug": slug},
            {"$set": document, "$setOnInsert": {"created_at": now}},
            upsert=True,
        )
        if result.upserted_id is not None or result.modified_count:
            imported += 1

    count = db.recipes.count_documents({})
    print(f"Seeded {imported} recipes; database now contains {count} recipe(s).")


if __name__ == "__main__":
    main()
