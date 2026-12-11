import logging

from django.conf import settings
from django.contrib.auth.tokens import default_token_generator
from django.core import signing
from django.core.mail import send_mail
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode

logger = logging.getLogger(__name__)

VERIFY_SALT = "solarmatch.email-verification"
VERIFY_MAX_AGE = 3 * 24 * 3600


def make_verification_token(user):
    return signing.dumps({"uid": user.pk, "email": user.email}, salt=VERIFY_SALT)


def read_verification_token(token):
    """Return (uid, email) or raise signing.BadSignature (expired tokens included)."""
    data = signing.loads(token, salt=VERIFY_SALT, max_age=VERIFY_MAX_AGE)
    return data["uid"], data["email"]


def _send(subject, body, recipient):
    try:
        send_mail(subject, body, settings.DEFAULT_FROM_EMAIL, [recipient])
    except Exception:
        logger.exception("Could not send email to %s", recipient)


def send_verification_email(user):
    link = f"{settings.FRONTEND_URL}/verify-email?token={make_verification_token(user)}"
    name = user.first_name or "there"
    _send(
        "Confirm your Solar Match email address",
        f"Hi {name},\n\nWelcome to Solar Match. Please confirm your email address by opening this link:\n\n"
        f"{link}\n\nThe link is valid for 3 days. If you did not create an account, you can ignore this email.\n",
        user.email,
    )


def send_password_reset_email(user):
    uid = urlsafe_base64_encode(force_bytes(user.pk))
    token = default_token_generator.make_token(user)
    link = f"{settings.FRONTEND_URL}/reset-password?uid={uid}&token={token}"
    name = user.first_name or "there"
    _send(
        "Reset your Solar Match password",
        f"Hi {name},\n\nWe received a request to reset your password. Open this link to choose a new one:\n\n"
        f"{link}\n\nThe link is valid for 1 hour and works once. If you did not ask for this, you can ignore this email.\n",
        user.email,
    )
