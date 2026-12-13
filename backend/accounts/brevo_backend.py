from email.utils import parseaddr

import requests
from django.core.mail.backends.base import BaseEmailBackend

API_URL = "https://api.brevo.com/v3/smtp/email"


class BrevoEmailBackend(BaseEmailBackend):
    """Sends email through Brevo's HTTPS API, which works where outbound SMTP is blocked (Render's free tier)."""

    def __init__(self, api_key="", sender_email="", sender_name="", timeout=20, **kwargs):
        super().__init__(**kwargs)
        self.api_key = api_key
        self.sender_email = sender_email
        self.sender_name = sender_name
        self.timeout = timeout

    def send_messages(self, email_messages):
        if not email_messages:
            return 0
        if not self.api_key:
            raise RuntimeError("BREVO_API_KEY is not set.")
        sent = 0
        for message in email_messages:
            name, address = parseaddr(message.from_email or "")
            sender_email = self.sender_email or address
            if not sender_email:
                raise RuntimeError("No sender address configured (set EMAIL_SENDER_ADDRESS).")
            payload = {
                "sender": {"name": self.sender_name or name or "Solar Match", "email": sender_email},
                "to": [{"email": recipient} for recipient in message.to],
                "subject": message.subject,
                "textContent": message.body,
            }
            response = requests.post(
                API_URL,
                json=payload,
                headers={"api-key": self.api_key, "accept": "application/json"},
                timeout=self.timeout,
            )
            if response.status_code >= 300:
                raise RuntimeError(f"Brevo rejected the email (HTTP {response.status_code}): {response.text[:200]}")
            sent += 1
        return sent
