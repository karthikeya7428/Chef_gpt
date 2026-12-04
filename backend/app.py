
from flask import Flask, jsonify, request
from flask_cors import CORS
from database import db, check_connection
from bson import ObjectId
from datetime import datetime
import re

app = Flask(__name__)
CORS(app)

def recipe_slug(name):
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")

def normalize_recipe(data):
    ingredients = data.get("ingredients", [])
    if isinstance(ingredients, str):
        ingredients = [
            {"quantity": item.split("~", 1)[0].strip(), "name": item.split("~", 1)[1].strip()}
            if "~" in item else {"quantity": "", "name": item.strip()}
            for item in ingredients.split(";")
            if item.strip()
        ]

    if ingredients and isinstance(ingredients[0], dict):
        normalized_ingredients = [
            {
                "quantity": item.get("quantity", item.get("q", "")),
                "name": item.get("name", "")
            }
            for item in ingredients
            if item.get("name")
        ]
    else:
        normalized_ingredients = [
            {"quantity": "", "name": str(item)} for item in ingredients
        ]

    instructions = data.get("instructions", data.get("steps", []))
    if isinstance(instructions, str):
        instructions = [step.strip() for step in instructions.split("|") if step.strip()]

    now = datetime.now()
    prep = int(data.get("prep", 0) or 0)
    cook = int(data.get("cook", data.get("cooking_time", 0)) or 0)
    return {
        "name": data["name"].strip(),
        "slug": data.get("slug") or recipe_slug(data["name"]),
        "cuisine": data.get("cuisine", ""),
        "category": data.get("category", data.get("cat", "")),
        "diet": data.get("diet", "veg"),
        "emoji": data.get("emoji", ""),
        "prep": prep,
        "cook": cook,
        "servings": int(data.get("servings", data.get("serv", 1)) or 1),
        "nutrition": data.get("nutrition", {}),
        "ingredients": normalized_ingredients,
        "instructions": instructions,
        "cooking_time": prep + cook,
        "updated_at": now
    }

@app.route("/")
def home():
    return "ChefGPT Backend is Running!"

@app.route("/api/health")
def health():
    if check_connection():
        return jsonify({
            "status": "success",
            "message": "MongoDB Connected Successfully!"
        })

    return jsonify({
        "status": "error",
        "message": "MongoDB Connection Failed"
    }), 500


# Save a recipe
@app.route("/api/recipes", methods=["POST"])
def add_recipe():
    data = request.get_json(silent=True)

    if not data or not data.get("name"):
        return jsonify({"error": "Recipe name is required"}), 400

    recipe = normalize_recipe(data)
    recipe["created_at"] = datetime.now()
    result = db.recipes.update_one(
        {"slug": recipe["slug"]},
        {"$set": recipe, "$setOnInsert": {"created_at": recipe["created_at"]}},
        upsert=True
    )

    return jsonify({
        "message": "Recipe saved successfully!",
        "id": str(result.upserted_id) if result.upserted_id else recipe["slug"]
    }), 201


# Get all recipes
@app.route("/api/recipes", methods=["GET"])
def get_recipes():
    recipes = []

    for recipe in db.recipes.find().sort("_id", -1):
        recipe["_id"] = str(recipe["_id"])
        recipes.append(recipe)

    return jsonify(recipes)


if __name__ == "__main__":
    app.run(debug=True, port=5000)
