"""Start a local practice API without putting a key in shell history."""

import os
from getpass import getpass

import uvicorn

if __name__ == "__main__":
    if not os.getenv("GEMINI_API_KEY"):
        key = getpass("Gemini API key for a free-tier project (input hidden): ").strip()
        if not key:
            raise SystemExit("No key provided. The offline outline needs no server.")
        os.environ["GEMINI_API_KEY"] = key
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
