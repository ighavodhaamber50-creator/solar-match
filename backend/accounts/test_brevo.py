from unittest.mock import MagicMock, patch

from django.core.mail import EmailMessage
from django.test import SimpleTestCase

from .brevo_backend import BrevoEmailBackend


def message():
    return EmailMessage("Welcome", "Body text", "Solar Match <no-reply@example.com>", ["ada@example.com"])


class BrevoBackendTests(SimpleTestCase):
    def backend(self, **overrides):
        options = {"api_key": "key-123", "sender_email": "hello@example.com", "sender_name": "Solar Match"}
        options.update(overrides)
        return BrevoEmailBackend(**options)

    def test_sends_one_api_call_per_message(self):
        ok = MagicMock(status_code=201, text="")
        with patch("accounts.brevo_backend.requests.post", return_value=ok) as post:
            sent = self.backend().send_messages([message()])
        self.assertEqual(sent, 1)
        args, kwargs = post.call_args
        self.assertEqual(args[0], "https://api.brevo.com/v3/smtp/email")
        self.assertEqual(kwargs["headers"]["api-key"], "key-123")
        self.assertEqual(kwargs["json"]["sender"], {"name": "Solar Match", "email": "hello@example.com"})
        self.assertEqual(kwargs["json"]["to"], [{"email": "ada@example.com"}])
        self.assertEqual(kwargs["json"]["subject"], "Welcome")
        self.assertEqual(kwargs["json"]["textContent"], "Body text")

    def test_api_errors_are_raised_not_hidden(self):
        bad = MagicMock(status_code=401, text="unauthorized")
        with patch("accounts.brevo_backend.requests.post", return_value=bad):
            with self.assertRaises(RuntimeError):
                self.backend().send_messages([message()])

    def test_missing_api_key_is_reported_clearly(self):
        with self.assertRaises(RuntimeError):
            self.backend(api_key="").send_messages([message()])
