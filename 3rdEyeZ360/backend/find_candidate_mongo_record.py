import asyncio
from config.database import connect_db, get_db, close_db
 
EMAIL = "macminiadminteam@gmail.com"
OLD_USERNAME = "user-492da3c4"
 
async def main():
    await connect_db()
    db = get_db()
 
    print("Database:", db.name)
 
    fields = [
        "email", "username", "user_email",
        "userName", "keycloak_username"
    ]
 
    for name in await db.list_collection_names():
        collection = db[name]
        conditions = [
            {field: {"$regex": f"^{EMAIL}$", "$options": "i"}}
            for field in fields
        ]
        conditions += [
            {field: OLD_USERNAME}
            for field in fields
        ]
 
        docs = await collection.find(
            {"$or": conditions}
        ).to_list(length=20)
 
        for doc in docs:
            print("\nMATCH FOUND")
            print("Collection:", name)
            print("ID:", str(doc.get("_id")))
            print("Email:", doc.get("email"))
            print("Username:", doc.get("username"))
            print("Keycloak ID:", doc.get("keycloak_id"))
            print("Role:", doc.get("role"))
 
    await close_db()
 
asyncio.run(main())
