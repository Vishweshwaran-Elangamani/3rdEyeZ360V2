import asyncio
from config.database import connect_db, get_db, close_db
 
async def main():
    await connect_db()
    db = get_db()
 
    async for doc in db["users"].find({}):
        print({
            "_id": str(doc.get("_id")),
            "user_id": doc.get("user_id"),
            "keycloak_id": doc.get("keycloak_id", doc.get("keycloakid")),
            "name": doc.get("name"),
            "email": doc.get("email"),
            "role": doc.get("role")
        })
 
    await close_db()
 
asyncio.run(main())
