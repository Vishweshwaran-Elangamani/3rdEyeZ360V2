import os
import secrets
import smtplib
import string
from email.message import EmailMessage
from fastapi import HTTPException
from config.database import get_db
from config.keycloak_client import keycloakadmin
from utils.id_generator import generate_user_id


def _password(length: int = 14) -> str:
    alphabet = string.ascii_letters + string.digits + "!@#$%&*"
    while True:
        value = "".join(secrets.choice(alphabet) for _ in range(length))
        if (any(c.islower() for c in value) and any(c.isupper() for c in value)
                and any(c.isdigit() for c in value) and any(c in "!@#$%&*" for c in value)):
            return value


def _send_credentials(email: str, name: str, username: str, password: str) -> None:
    host=os.getenv("SMTP_HOST", ""); port=int(os.getenv("SMTP_PORT", "587"))
    sender=os.getenv("SMTP_FROM_EMAIL") or os.getenv("SMTP_USERNAME", "")
    if not host or not sender:
        raise RuntimeError("SMTP_HOST and SMTP_FROM_EMAIL/SMTP_USERNAME are required")
    msg=EmailMessage(); msg["Subject"]="Your 3rdEyeZ360 temporary interview credentials"
    msg["From"]=sender; msg["To"]=email
    msg.set_content(f"Hello {name},\n\nUsername: {username}\nTemporary password: {password}\n\nSign in and complete your interview profile setup. Do not share these credentials.\n")
    with smtplib.SMTP(host, port, timeout=30) as smtp:
        if os.getenv("SMTP_USE_TLS", "true").lower() == "true": smtp.starttls()
        user=os.getenv("SMTP_USERNAME", ""); pwd=os.getenv("SMTP_PASSWORD", "")
        if user: smtp.login(user,pwd)
        smtp.send_message(msg)


async def create_temporary_candidate(name: str, email: str) -> dict:
    db = get_db()
    email = email.strip().lower()
    name = name.strip()
 
    if not name:
        raise HTTPException(400, "Name is required")
 
    if not email:
        raise HTTPException(400, "Email is required")
 
    if await db.users.find_one({"email": email}):
        raise HTTPException(409, "Email already exists")
 
    name_parts = name.split(maxsplit=1)
    first_name = name_parts[0]
    last_name = name_parts[1] if len(name_parts) > 1 else "Candidate"
 
    password = _password()
    user_id = await generate_user_id("TemporaryCandidate")
    username = email
 
    payload = {
        "username": username,
        "email": email,
        "firstName": first_name,
        "lastName": last_name,
        "enabled": True,
        "emailVerified": True,
        "attributes": {
            "appRole": ["TemporaryCandidate"]
        },
        "requiredActions": []
    }
 
    try:
        created = keycloakadmin.create_user(payload, exist_ok=False)
 
        keycloak_id = (
            created if isinstance(created, str)
            else keycloakadmin.get_user_id(username)
        )
 
        keycloakadmin.set_user_password(
            user_id=keycloak_id,
            password=password,
            temporary=False
        )
 
        role = keycloakadmin.get_realm_role("TemporaryCandidate")
 
        keycloakadmin.assign_realm_roles(
            user_id=keycloak_id,
            roles=[role]
        )
 
        doc = {
            "user_id": user_id,
            "keycloak_id": keycloak_id,
            "username": username,
            "name": name,
            "email": email,
            "role": "TemporaryCandidate",
            "status": "Active",
            "temporary_account": True,
            "profile_setup_status": "PENDING",
            "credential_delivery_status": "PENDING"
        }
 
        await db.users.insert_one(doc)
 
        try:
            _send_credentials(email, name, username, password)
 
            await db.users.update_one(
                {"user_id": user_id},
                {"$set": {"credential_delivery_status": "SENT"}}
            )
 
        except Exception as exc:
            await db.users.update_one(
                {"user_id": user_id},
                {"$set": {"credential_delivery_status": "FAILED"}}
            )
            raise HTTPException(
                502,
                f"Account created but credential email failed: {exc}"
            )
 
        doc.pop("_id", None)
        doc["credential_delivery_status"] = "SENT"
        return doc
 
    except HTTPException:
        raise
 
    except Exception as exc:
        raise HTTPException(
            500,
            f"Temporary candidate creation failed: {exc}"
        )


