import asyncio
import os
import sys
from pathlib import Path

# Load the backend .env before importing Keycloak/Mongo configuration.
try:
    from dotenv import load_dotenv
    load_dotenv(Path(__file__).resolve().parents[1] / ".env", override=False)
    load_dotenv(Path(__file__).resolve().parent / ".env", override=False)
except Exception:
    pass

from config.database import connect_db, close_db, get_db
from config.keycloak_client import keycloakadmin

TARGET_EMAIL = os.getenv("TEMP_CANDIDATE_MIGRATION_EMAIL", "macminiadminteam@gmail.com").strip().lower()
LEGACY_USERNAME = os.getenv("TEMP_CANDIDATE_LEGACY_USERNAME", "user-492da3c4").strip()
TARGET_ROLE = "TemporaryCandidate"


def find_keycloak_user():
    # First try the legacy username, then look up by email.
    try:
        uid = keycloakadmin.get_user_id(LEGACY_USERNAME)
        if uid:
            user = keycloakadmin.get_user(uid)
            if user:
                return user
    except Exception:
        pass

    try:
        matches = keycloakadmin.get_users(query={"email": TARGET_EMAIL})
    except TypeError:
        matches = keycloakadmin.get_users({"email": TARGET_EMAIL})
    except Exception as exc:
        raise RuntimeError(f"Could not search Keycloak users by email: {exc}") from exc

    matches = [
        item for item in (matches or [])
        if str(item.get("email", "")).strip().lower() == TARGET_EMAIL
    ]
    if len(matches) == 0:
        raise RuntimeError(
            f"No Keycloak account found for {TARGET_EMAIL} or legacy username {LEGACY_USERNAME}. "
            "Check KEYCLOAK_URL, KEYCLOAK_REALM and admin credentials."
        )
    if len(matches) > 1:
        raise RuntimeError(
            f"More than one Keycloak account uses {TARGET_EMAIL}. Resolve duplicates manually; "
            "the script stopped without changing any account."
        )
    return matches[0]


async def main():
    print("Starting in-place Temporary Candidate username migration.")
    print(f"Target email/username: {TARGET_EMAIL}")
    print("Existing Keycloak password will NOT be changed.")

    await connect_db()
    db = get_db()
    kc_user = find_keycloak_user()
    keycloak_id = kc_user.get("id")
    if not keycloak_id:
        raise RuntimeError("Keycloak returned a user without an ID.")

    existing_username = str(kc_user.get("username", "")).strip()
    existing_email = str(kc_user.get("email", "")).strip().lower()
    if existing_email and existing_email != TARGET_EMAIL:
        raise RuntimeError(
            f"Found legacy username {existing_username}, but its email is {existing_email}, "
            f"not the requested target {TARGET_EMAIL}. No changes made."
        )

    # Do not overwrite a different account already owning the desired username.
    try:
        target_id = keycloakadmin.get_user_id(TARGET_EMAIL)
    except Exception:
        target_id = None
    if target_id and str(target_id) != str(keycloak_id):
        raise RuntimeError(
            f"A different Keycloak account already owns username {TARGET_EMAIL}. "
            "No account was overwritten."
        )

    # Validate the role and MongoDB uniqueness BEFORE changing Keycloak.
    role = keycloakadmin.get_realm_role(TARGET_ROLE)
    if not role:
        raise RuntimeError(
            f"Realm role '{TARGET_ROLE}' was not found. Create the realm role and rerun; "
            "no account fields have been changed."
        )

    mongo_user = await db.users.find_one({
        "$or": [
            {"keycloak_id": keycloak_id},
            {"email": TARGET_EMAIL},
            {"username": LEGACY_USERNAME},
        ]
    })
    if mongo_user:
        conflict = await db.users.find_one({
            "email": TARGET_EMAIL,
            "_id": {"$ne": mongo_user["_id"]}
        })
        if conflict:
            raise RuntimeError(
                "A different MongoDB user record already owns the target email. "
                "No account fields have been changed; resolve the duplicate first."
            )

    # Preserve the complete Keycloak representation (names, attributes, enabled state, etc.).
    update_payload = dict(kc_user)
    update_payload["username"] = TARGET_EMAIL
    update_payload["email"] = TARGET_EMAIL
    update_payload["emailVerified"] = True
    keycloakadmin.update_user(user_id=keycloak_id, payload=update_payload)

    # Assign the realm role to the existing user; no account recreation/password reset.
    keycloakadmin.assign_realm_roles(user_id=keycloak_id, roles=[role])

    if mongo_user:
        await db.users.update_one(
            {"_id": mongo_user["_id"]},
            {"$set": {
                "username": TARGET_EMAIL,
                "email": TARGET_EMAIL,
                "role": TARGET_ROLE,
                "keycloak_id": keycloak_id,
                "status": "Active",
                "temporary_account": True,
            }}
        )
        print(f"Updated existing MongoDB user record: {mongo_user.get('user_id', '(no user_id)')}")
    else:
        print("WARNING: No matching MongoDB user record was found. Keycloak account was migrated; "
              "the application can recreate/sync its MongoDB user record at next successful login.")

    # Read back and verify Keycloak values.
    verified = keycloakadmin.get_user(keycloak_id)
    actual_username = str(verified.get("username", "")).strip().lower()
    actual_email = str(verified.get("email", "")).strip().lower()
    if actual_username != TARGET_EMAIL or actual_email != TARGET_EMAIL:
        raise RuntimeError(
            f"Keycloak verification failed. username={actual_username!r}, email={actual_email!r}"
        )

    print("")
    print("SUCCESS")
    print(f"Keycloak user ID preserved: {keycloak_id}")
    print(f"Username: {actual_username}")
    print(f"Email: {actual_email}")
    print("Realm role mapping: TemporaryCandidate (assigned)")
    print("Password: preserved (not displayed or changed)")
    print("Now sign in using the email address as the username.")

    await close_db()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        try:
            asyncio.run(close_db())
        except Exception:
            pass
        sys.exit(1)