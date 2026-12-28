import fcntl
import json
import time

from quota_constants import CACHE_DIR, CACHE_MODE, CACHE_NAME, FILE_MODE


def cached_quota(load, seconds):
    CACHE_DIR.mkdir(mode=CACHE_MODE, parents=True, exist_ok=True)
    path = CACHE_DIR / CACHE_NAME
    started = time.time()
    with path.open(FILE_MODE) as stream:
        fcntl.flock(stream, fcntl.LOCK_EX)
        stream.seek(0)
        data = stream.read()
        if data and started - path.stat().st_mtime < seconds:
            try:
                json.loads(data)
                return data
            except ValueError:
                pass
        data = load()
        stream.seek(0)
        stream.truncate()
        stream.write(data)
        return data
