"""Local filesystem storage for uploaded quotation source files (STORAGE_TYPE=local)."""

from pathlib import Path
from uuid import uuid4

UPLOAD_ROOT = Path("uploads") / "quotations"


def save_upload(quotation_id: str, filename: str, content: bytes) -> str:
    safe_name = Path(filename).name
    destination_dir = UPLOAD_ROOT / quotation_id
    destination_dir.mkdir(parents=True, exist_ok=True)
    destination = destination_dir / f"{uuid4().hex}_{safe_name}"
    destination.write_bytes(content)
    return str(destination)
