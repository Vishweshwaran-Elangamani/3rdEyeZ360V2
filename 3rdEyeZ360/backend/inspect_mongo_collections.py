import asyncio
from config.database import connect_db, get_db, close_db
 
async def main():
    await connect_db()
    db = get_db()
 
    print("DATABASE:", db.name)
 
    for name in await db.list_collection_names():
        collection = db[name]
        print(f"\nCOLLECTION: {name}")
        print("DOCUMENT COUNT:", await collection.count_documents({}))
 
        doc = await collection.find_one()
        if doc:
            print("FIELDS:", list(doc.keys()))
 
    await close_db()
 
asyncio.run(main())
