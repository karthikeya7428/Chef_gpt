
import os
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv()

MONGO_URI = os.getenv("MONGO_URI")

client = MongoClient(MONGO_URI)

db = client["chefgpt_db"]

users = db["users"]
recipes = db["recipes"]
favorites = db["favorites"]
shopping_lists = db["shopping_lists"]

def check_connection():
    try:
        client.admin.command("ping")
        return True
    except Exception as e:
        print("Database error:", e)
        return False
