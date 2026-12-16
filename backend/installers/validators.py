from django.core.exceptions import ValidationError

MAX_DOCUMENT_BYTES = 2 * 1024 * 1024  # 2 MB


def detect_document_type(data: bytes) -> str:
    if not data:
        raise ValidationError("Uploaded file is empty.")
    if len(data) > MAX_DOCUMENT_BYTES:
        raise ValidationError("File size must not exceed 2 MB.")
    if data.startswith(b"%PDF-"):
        return "application/pdf"
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    raise ValidationError("Unsupported file type. Only PDF, JPEG, and PNG files are allowed.")
