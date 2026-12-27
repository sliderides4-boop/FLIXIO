"""Start the local combined staging server using only the project's ignored .env."""
import os
from pathlib import Path
import uvicorn

if __name__ == "__main__":
    env_file = Path(__file__).with_name(".env")
    if env_file.is_file():
        for raw in env_file.read_text().splitlines():
            key, sep, value = raw.partition("=")
            if sep and key in ("FLIXIO_SUPABASE_URL", "FLIXIO_SUPABASE_PUBLISHABLE_KEY"):
                os.environ.setdefault(key, value.strip())
    uvicorn.run("app.main:app", host="127.0.0.1", port=8000)
