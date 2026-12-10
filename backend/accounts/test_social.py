from unittest.mock import patch

from django.test import override_settings
from rest_framework.test import APITestCase

from .models import User

CLAIMS = {
    "email": "ada@gmail.com",
    "email_verified": True,
    "given_name": "Ada",
    "family_name": "Lovelace",
    "sub": "1234567890",
}
URL = "/api/auth/google/"


class GoogleLoginTests(APITestCase):
    def sign_in(self, claims=None, **payload):
        data = {"credential": "fake-google-id-token"}
        data.update(payload)
        with patch("accounts.social.verify_google_token", return_value=claims or CLAIMS):
            return self.client.post(URL, data, format="json")

    def test_new_google_user_is_created_as_customer(self):
        response = self.sign_in()
        self.assertEqual(response.status_code, 201)
        self.assertTrue(response.data["created"])
        self.assertIn("access", response.data)
        self.assertIn("refresh", response.data)
        user = User.objects.get(email="ada@gmail.com")
        self.assertEqual(user.role, "customer")
        self.assertEqual(user.first_name, "Ada")
        self.assertFalse(user.has_usable_password())

    def test_new_google_user_can_choose_installer(self):
        self.sign_in(role="installer")
        self.assertEqual(User.objects.get(email="ada@gmail.com").role, "installer")

    def test_existing_account_signs_in_and_keeps_its_role(self):
        User.objects.create_user(email="ada@gmail.com", password="Zx9!kLm2#qPw", role="customer")
        response = self.sign_in(role="installer")
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.data["created"])
        self.assertEqual(User.objects.count(), 1)
        self.assertEqual(User.objects.get(email="ada@gmail.com").role, "customer")

    def test_unverified_google_email_rejected(self):
        response = self.sign_in(claims={**CLAIMS, "email_verified": False})
        self.assertEqual(response.status_code, 401)
        self.assertFalse(User.objects.exists())

    def test_invalid_credential_rejected(self):
        with patch("accounts.social.verify_google_token", side_effect=ValueError("bad token")):
            response = self.client.post(URL, {"credential": "garbage"}, format="json")
        self.assertEqual(response.status_code, 401)
        self.assertFalse(User.objects.exists())

    def test_cannot_sign_up_as_admin_through_google(self):
        response = self.sign_in(role="admin")
        self.assertEqual(response.status_code, 400)
        self.assertFalse(User.objects.exists())

    def test_returned_access_token_works(self):
        token = self.sign_in().data["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        response = self.client.get("/api/auth/me/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["email"], "ada@gmail.com")

    @override_settings(GOOGLE_CLIENT_ID="")
    def test_rejects_when_google_is_not_configured(self):
        response = self.client.post(URL, {"credential": "anything"}, format="json")
        self.assertEqual(response.status_code, 401)
