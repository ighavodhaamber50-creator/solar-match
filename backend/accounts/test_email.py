import re
from unittest.mock import patch

from django.core import mail, signing
from django.core.cache import cache
from rest_framework.test import APITestCase
from rest_framework.throttling import ScopedRateThrottle

from . import emails
from .models import User

PASSWORD = "Zx9!kLm2#qPw"
NEW_PASSWORD = "Hq7#rVb4!nLs"


def grab(message, name):
    return re.search(name + r"=([^\s&]+)", message.body).group(1)


class EmailVerificationTests(APITestCase):
    def register(self, email="ada@example.com"):
        return self.client.post(
            "/api/auth/register/", {"email": email, "password": PASSWORD, "first_name": "Ada"}, format="json"
        )

    def login(self, email="ada@example.com", password=PASSWORD):
        return self.client.post("/api/auth/login/", {"email": email, "password": password}, format="json")

    def test_registration_sends_email_and_login_waits_for_verification(self):
        self.assertEqual(self.register().status_code, 201)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["ada@example.com"])
        self.assertIn("/verify-email?token=", mail.outbox[0].body)

        blocked = self.login()
        self.assertEqual(blocked.status_code, 403)
        self.assertEqual(blocked.data["code"], "email_not_verified")

        token = grab(mail.outbox[0], "token")
        verified = self.client.post("/api/auth/verify-email/", {"token": token}, format="json")
        self.assertEqual(verified.status_code, 200)
        self.assertEqual(self.login().status_code, 200)

    def test_wrong_password_is_not_reported_as_unverified(self):
        self.register()
        self.assertEqual(self.login(password="wrong-password").status_code, 401)

    def test_verification_rejects_garbage_and_expired_links(self):
        self.register()
        token = grab(mail.outbox[0], "token")
        garbage = self.client.post("/api/auth/verify-email/", {"token": "garbage"}, format="json")
        self.assertEqual(garbage.status_code, 400)
        with patch.object(emails, "VERIFY_MAX_AGE", -1):
            expired = self.client.post("/api/auth/verify-email/", {"token": token}, format="json")
        self.assertEqual(expired.status_code, 400)
        self.assertFalse(User.objects.get(email="ada@example.com").email_verified)

    def test_a_verification_link_only_verifies_its_own_account(self):
        self.register("ada@example.com")
        self.register("bob@example.com")
        token = grab(mail.outbox[0], "token")
        self.client.post("/api/auth/verify-email/", {"token": token}, format="json")
        self.assertTrue(User.objects.get(email="ada@example.com").email_verified)
        self.assertFalse(User.objects.get(email="bob@example.com").email_verified)

    def test_resend_only_emails_unverified_accounts_and_never_reveals_which(self):
        User.objects.create_user(email="new@example.com", password=PASSWORD, email_verified=False)
        User.objects.create_user(email="done@example.com", password=PASSWORD)
        answers = []
        for email in ("new@example.com", "done@example.com", "nobody@example.com"):
            response = self.client.post("/api/auth/resend-verification/", {"email": email}, format="json")
            self.assertEqual(response.status_code, 200)
            answers.append(response.data)
        self.assertEqual(answers[0], answers[1])
        self.assertEqual(answers[1], answers[2])
        self.assertEqual([m.to for m in mail.outbox], [["new@example.com"]])

    def test_me_reports_email_verified(self):
        user = User.objects.create_user(email="done@example.com", password=PASSWORD)
        self.client.force_authenticate(user)
        self.assertTrue(self.client.get("/api/auth/me/").data["email_verified"])


class PasswordResetTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(email="ada@example.com", password=PASSWORD, first_name="Ada")

    def request_reset(self, email="ada@example.com"):
        return self.client.post("/api/auth/password-reset/", {"email": email}, format="json")

    def confirm(self, uid, token, password=NEW_PASSWORD):
        return self.client.post(
            "/api/auth/password-reset/confirm/",
            {"uid": uid, "token": token, "password": password},
            format="json",
        )

    def login(self, password):
        return self.client.post("/api/auth/login/", {"email": "ada@example.com", "password": password}, format="json")

    def test_full_reset_flow_and_link_works_only_once(self):
        self.assertEqual(self.request_reset().status_code, 200)
        self.assertEqual(len(mail.outbox), 1)
        uid, token = grab(mail.outbox[0], "uid"), grab(mail.outbox[0], "token")
        self.assertEqual(self.confirm(uid, token).status_code, 200)
        self.assertEqual(self.login(NEW_PASSWORD).status_code, 200)
        self.assertEqual(self.login(PASSWORD).status_code, 401)
        self.assertEqual(self.confirm(uid, token, "Another#Pass9x").status_code, 400)

    def test_reset_request_does_not_reveal_whether_an_account_exists(self):
        known = self.request_reset()
        unknown = self.request_reset("nobody@example.com")
        self.assertEqual(known.status_code, unknown.status_code)
        self.assertEqual(known.data, unknown.data)
        self.assertEqual(len(mail.outbox), 1)

    def test_reset_rejects_weak_passwords_and_bad_links(self):
        self.request_reset()
        uid, token = grab(mail.outbox[0], "uid"), grab(mail.outbox[0], "token")
        self.assertEqual(self.confirm(uid, token, "12345678").status_code, 400)
        self.assertEqual(self.confirm("garbage", "garbage").status_code, 400)
        self.assertEqual(self.confirm(uid, "wrong-token").status_code, 400)
        self.assertEqual(self.login(PASSWORD).status_code, 200)

    def test_reset_logs_the_user_out_everywhere(self):
        refresh = self.login(PASSWORD).data["refresh"]
        self.request_reset()
        self.confirm(grab(mail.outbox[0], "uid"), grab(mail.outbox[0], "token"))
        response = self.client.post("/api/auth/refresh/", {"refresh": refresh}, format="json")
        self.assertEqual(response.status_code, 401)

    def test_reset_also_verifies_the_email(self):
        self.user.email_verified = False
        self.user.save()
        self.assertEqual(self.login(PASSWORD).status_code, 403)
        self.request_reset()
        self.confirm(grab(mail.outbox[0], "uid"), grab(mail.outbox[0], "token"))
        self.assertEqual(self.login(NEW_PASSWORD).status_code, 200)


class GoogleTakeoverTests(APITestCase):
    def test_google_sign_in_cancels_an_unverified_pre_registration(self):
        squatter = User.objects.create_user(email="ada@gmail.com", password=PASSWORD, email_verified=False)
        claims = {"email": "ada@gmail.com", "email_verified": True, "given_name": "Ada", "family_name": "L"}
        with patch("accounts.social.verify_google_token", return_value=claims):
            response = self.client.post("/api/auth/google/", {"credential": "fake"}, format="json")
        self.assertEqual(response.status_code, 200)
        squatter.refresh_from_db()
        self.assertTrue(squatter.email_verified)
        self.assertFalse(squatter.has_usable_password())
        old = self.client.post("/api/auth/login/", {"email": "ada@gmail.com", "password": PASSWORD}, format="json")
        self.assertEqual(old.status_code, 401)


class EmailThrottleTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)

    def test_password_reset_requests_are_rate_limited(self):
        with patch.object(ScopedRateThrottle, "THROTTLE_RATES", {"email": "2/hour"}):
            codes = [
                self.client.post("/api/auth/password-reset/", {"email": "a@example.com"}, format="json").status_code
                for _ in range(3)
            ]
        self.assertEqual(codes, [200, 200, 429])
