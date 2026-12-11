from rest_framework.test import APITestCase

from .models import User

STRONG_PASSWORD = "Zx9!kLm2#qPw"


class AuthApiTests(APITestCase):
    def register(self, **overrides):
        data = {"email": "ada@example.com", "password": STRONG_PASSWORD}
        data.update(overrides)
        return self.client.post("/api/auth/register/", data, format="json")

    def verify(self, email="ada@example.com"):
        User.objects.filter(email=email).update(email_verified=True)

    def test_register_customer_by_default(self):
        response = self.register()
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["role"], "customer")
        self.assertNotIn("password", response.data)

    def test_register_installer_allowed(self):
        response = self.register(email="solar@example.com", role="installer")
        self.assertEqual(response.status_code, 201)
        self.assertEqual(User.objects.get(email="solar@example.com").role, "installer")

    def test_cannot_register_as_admin(self):
        response = self.register(role="admin")
        self.assertEqual(response.status_code, 400)
        self.assertFalse(User.objects.filter(email="ada@example.com").exists())

    def test_duplicate_email_rejected(self):
        self.register()
        self.assertEqual(self.register().status_code, 400)

    def test_weak_password_rejected(self):
        self.assertEqual(self.register(password="12345678").status_code, 400)

    def test_login_returns_tokens(self):
        self.register()
        self.verify()
        response = self.client.post(
            "/api/auth/login/",
            {"email": "ada@example.com", "password": STRONG_PASSWORD},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertIn("access", response.data)
        self.assertIn("refresh", response.data)

    def test_wrong_password_rejected(self):
        self.register()
        self.verify()
        response = self.client.post(
            "/api/auth/login/",
            {"email": "ada@example.com", "password": "wrong-password"},
            format="json",
        )
        self.assertEqual(response.status_code, 401)

    def test_me_requires_login(self):
        self.assertEqual(self.client.get("/api/auth/me/").status_code, 401)

    def test_me_returns_current_user_and_role_is_read_only(self):
        self.register()
        self.verify()
        token = self.client.post(
            "/api/auth/login/",
            {"email": "ada@example.com", "password": STRONG_PASSWORD},
            format="json",
        ).data["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        self.assertEqual(self.client.get("/api/auth/me/").data["email"], "ada@example.com")
        self.client.patch("/api/auth/me/", {"role": "admin", "first_name": "Ada"}, format="json")
        user = User.objects.get(email="ada@example.com")
        self.assertEqual(user.role, "customer")
        self.assertEqual(user.first_name, "Ada")
