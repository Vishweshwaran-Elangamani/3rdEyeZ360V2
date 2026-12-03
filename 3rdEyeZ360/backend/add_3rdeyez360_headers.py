#!/usr/bin/env python3
"""Add standardized 3rdEyeZ360 documentation headers to Python backend files."""

from __future__ import annotations

import argparse
import ast
import re
import shutil
import sys
import tokenize
from datetime import datetime
from pathlib import Path

COPYRIGHT_MARKER = "Copyright (c) 2026 Relevantz Technology Services, Inc."
DEFAULT_ROOT = Path(r"D:\3rdEyeZ360V2\3rdEyeZ360\backend")

SKIP_DIRS = {
    ".git", ".venv", "venv", "env", "__pycache__", ".pytest_cache",
    ".mypy_cache", ".ruff_cache", "dist", "build", "coverage", "htmlcov",
    "logs", "uploads", "tmp", "temp", ".idea", ".vscode",
}

SKIP_FILES = {"add_3rdeyez360_headers.py"}

CATEGORY_MODULES = {
    "config": "3rdEyeZ360 Configuration Layer",
    "controllers": "3rdEyeZ360 Controller Layer",
    "messaging": "3rdEyeZ360 Messaging Layer",
    "middleware": "3rdEyeZ360 Middleware Layer",
    "models": "3rdEyeZ360 Data Model Layer",
    "routes": "3rdEyeZ360 Routing Layer",
    "services": "3rdEyeZ360 Service Layer",
    "sockets": "3rdEyeZ360 Socket Layer",
    "utils": "3rdEyeZ360 Utility Layer",
    "root": "3rdEyeZ360 Backend",
}

CATEGORY_PURPOSES = {
    "config": (
        "Provides configuration and initialization logic for the\n"
        "#             3rdEyeZ360 backend and external dependencies."
    ),
    "controllers": (
        "Provides API request handlers for validating requests, invoking\n"
        "#             business services, and returning application responses."
    ),
    "messaging": (
        "Provides real-time messaging, authorization, history, repository,\n"
        "#             room, producer, consumer, and socket-handling operations."
    ),
    "middleware": (
        "Provides request middleware for authentication, authorization,\n"
        "#             validation, and shared request-processing operations."
    ),
    "models": (
        "Defines database entities, schemas, and persistence structures\n"
        "#             used by the 3rdEyeZ360 backend."
    ),
    "routes": (
        "Defines API routes and maps incoming requests to the appropriate\n"
        "#             controllers, dependencies, and authorization checks."
    ),
    "services": (
        "Provides business logic and orchestration for 3rdEyeZ360 domain\n"
        "#             operations and external integrations."
    ),
    "sockets": (
        "Provides real-time socket event handling and monitoring operations\n"
        "#             for connected 3rdEyeZ360 clients."
    ),
    "utils": (
        "Provides reusable constants and helper functions used across the\n"
        "#             3rdEyeZ360 backend."
    ),
    "root": (
        "Provides backend application startup, dependency initialization,\n"
        "#             route registration, and server lifecycle management."
    ),
}

VERBS = {
    "create": "Creates", "add": "Adds", "get": "Retrieves", "find": "Finds",
    "fetch": "Retrieves", "list": "Lists", "update": "Updates", "delete": "Deletes",
    "remove": "Removes", "save": "Saves", "set": "Sets", "count": "Counts",
    "check": "Checks", "is": "Checks whether", "has": "Checks whether",
    "can": "Checks whether", "validate": "Validates", "verify": "Verifies",
    "authenticate": "Authenticates", "authorize": "Authorizes", "generate": "Generates",
    "build": "Builds", "map": "Maps", "send": "Sends", "upload": "Uploads",
    "download": "Downloads", "connect": "Establishes", "disconnect": "Closes",
    "start": "Starts", "stop": "Stops", "handle": "Handles", "process": "Processes",
    "publish": "Publishes", "consume": "Consumes", "notify": "Sends",
    "initialize": "Initializes", "init": "Initializes", "load": "Loads",
}


def split_words(name: str) -> list[str]:
    text = re.sub(r"[_-]+", " ", name)
    text = re.sub(r"([a-z0-9])([A-Z])", r"\1 \2", text)
    return [word for word in text.split() if word]


def describe(name: str, kind: str) -> str:
    words = split_words(name)
    if not words:
        return f"Defines the {kind.lower()}"
    first = words[0].lower()
    verb = VERBS.get(first)
    if verb:
        remainder = " ".join(words[1:]) or "the requested operation"
        return f"{verb} {remainder.lower()}"
    if kind == "Class":
        return f"Defines the {' '.join(words).lower()} component"
    return f"Processes {' '.join(words).lower()}"


def public_members(source: str) -> list[tuple[str, str]]:
    """Return public top-level classes/functions and their public methods in source order."""
    try:
        tree = ast.parse(source)
    except SyntaxError:
        return []

    found: list[tuple[int, str, str]] = []
    for node in tree.body:
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            if not node.name.startswith("_"):
                found.append((node.lineno, node.name, "Function"))
        elif isinstance(node, ast.ClassDef):
            if not node.name.startswith("_"):
                found.append((node.lineno, node.name, "Class"))
            for member in node.body:
                if isinstance(member, (ast.FunctionDef, ast.AsyncFunctionDef)):
                    if member.name != "__init__" and not member.name.startswith("_"):
                        found.append((member.lineno, member.name, "Method"))

    found.sort(key=lambda item: item[0])
    seen: set[tuple[str, str]] = set()
    result: list[tuple[str, str]] = []
    for _, name, kind in found:
        key = (name, kind)
        if key not in seen:
            seen.add(key)
            result.append((name, kind))
    return result


def category_for(path: Path, root: Path) -> str:
    rel = path.relative_to(root)
    if len(rel.parts) > 1 and rel.parts[0].lower() in CATEGORY_MODULES:
        return rel.parts[0].lower()
    return "root"


def build_header(path: Path, root: Path, source: str) -> str:
    category = category_for(path, root)
    members = public_members(source)
    toc = []
    if members:
        for number, (name, kind) in enumerate(members, 1):
            suffix = "()" if kind != "Class" else ""
            toc.append(f"# {number}. {name}{suffix} - {describe(name, kind)}")
    else:
        toc.append("# No public operations - Defines package or module-level behavior")

    return "\n".join([
        "# Copyright (c) 2026 Relevantz Technology Services, Inc.",
        "# All Rights Reserved Worldwide.",
        "#",
        f"# File      : {path.name}",
        f"# Module    : {CATEGORY_MODULES[category]}",
        f"# Purpose   : {CATEGORY_PURPOSES[category]}",
        "#",
        "# --------------------------------------------------------------------",
        "# Table of Contents",
        "# --------------------------------------------------------------------",
        *toc,
        "# --------------------------------------------------------------------",
        "",
    ])


def read_python(path: Path) -> tuple[str, str, bytes, str]:
    raw = path.read_bytes()
    newline = "\r\n" if b"\r\n" in raw else "\n"
    bom = b"\xef\xbb\xbf" if raw.startswith(b"\xef\xbb\xbf") else b""
    with path.open("rb") as handle:
        encoding, _ = tokenize.detect_encoding(handle.readline)
    source = raw[len(bom):].decode(encoding.replace("-sig", ""))
    return source, encoding.replace("-sig", ""), bom, newline


def insertion_offset(source: str) -> int:
    """Keep shebang and PEP 263 encoding declaration before the generated header."""
    lines = source.splitlines(keepends=True)
    index = 0
    if lines and lines[0].startswith("#!"):
        index = 1
    encoding_re = re.compile(r"^[ \t\f]*#.*?coding[:=][ \t]*([-\w.]+)")
    for position in range(min(2, len(lines))):
        if encoding_re.match(lines[position]):
            index = max(index, position + 1)
    return sum(len(line) for line in lines[:index])


def eligible(path: Path, root: Path) -> bool:
    if path.suffix.lower() != ".py" or path.name in SKIP_FILES:
        return False
    try:
        rel = path.relative_to(root)
    except ValueError:
        return False
    return not any(part.lower() in SKIP_DIRS for part in rel.parts[:-1])


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Add standardized headers to 3rdEyeZ360 Python backend files."
    )
    parser.add_argument("--root", type=Path, default=DEFAULT_ROOT)
    parser.add_argument("--apply", action="store_true", help="Write changes; default is dry-run")
    parser.add_argument("--include", help="Only process paths containing this text")
    parser.add_argument("--limit", type=int, default=0, help="Maximum files; 0 means all")
    parser.add_argument("--backup-dir", type=Path)
    args = parser.parse_args()

    root = args.root.resolve()
    if not root.is_dir():
        print(f"ERROR: Backend root not found: {root}", file=sys.stderr)
        return 2

    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    backup = (args.backup_dir or root.parent / f"{root.name}-header-backup-{stamp}").resolve()
    files = sorted(path for path in root.rglob("*.py") if eligible(path, root))

    if args.include:
        token = args.include.lower()
        files = [p for p in files if token in str(p.relative_to(root)).lower()]
    if args.limit > 0:
        files = files[:args.limit]

    mode = "APPLY" if args.apply else "DRY-RUN"
    print(f"Mode: {mode}")
    print(f"Root: {root}")
    if args.apply:
        print(f"Backup: {backup}")

    changed = skipped = failed = 0
    for path in files:
        rel = path.relative_to(root)
        try:
            source, encoding, bom, newline = read_python(path)
            if COPYRIGHT_MARKER in source[:4000]:
                skipped += 1
                print(f"SKIP existing header: {rel}")
                continue

            header = build_header(path, root, source).replace("\n", newline)
            offset = insertion_offset(source)
            updated = source[:offset] + header + source[offset:]

            # Confirm header insertion did not make valid source invalid.
            ast.parse(updated)

            if args.apply:
                backup_path = backup / rel
                backup_path.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(path, backup_path)
                path.write_bytes(bom + updated.encode(encoding))
                print(f"UPDATED: {rel}")
            else:
                print(f"WOULD UPDATE: {rel} | TOC entries: {len(public_members(source))}")
            changed += 1
        except Exception as exc:
            failed += 1
            print(f"ERROR: {rel}: {exc}", file=sys.stderr)

    print("\nSummary")
    print(f"Eligible files checked  : {len(files)}")
    print(f"{'Updated' if args.apply else 'Would update':23}: {changed}")
    print(f"Existing headers skipped: {skipped}")
    print(f"Failures                : {failed}")
    if not args.apply:
        print("No files were changed. Review the list, then rerun with --apply.")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
