from pathlib import Path

CACHE_DIR = Path.home() / ".cache" / "herdr-app" / "quota"
CACHE_NAME = "usage.json"
CACHE_MODE = 0o700
FILE_MODE = "a+"
