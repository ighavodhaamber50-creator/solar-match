from unittest.mock import patch

from django.core.cache import cache
from rest_framework.test import APITestCase
from rest_framework.throttling import ScopedRateThrottle

from .models import User

PASSWORD = "Zx9!kLm2#qPw"


class ThrottlingTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)

    def hammer(self, url, payload, times=5):
        with patch.object(ScopedRateThrottle, "THROTTLE_RATES", {"auth": "3/min"}):
            return [self.client.post(url, payload, format="json").status_code for _ in range(times)]

    def test_login_is_rate_limited(self):
        codes = self.hammer("/api/auth/login/", {"email": "nobody@example.com", "password": "wrong"})
        self.assertEqual(codes, [401, 401, 401, 429, 429])

    def test_registration_is_rate_limited(self):
        codes = self.hammer("/api/auth/register/", {})
        self.assertEqual(codes, [400, 400, 400, 429, 429])

    def test_google_sign_in_is_rate_limited(self):
        codes = self.hammer("/api/auth/google/", {})
        self.assertEqual(codes, [400, 400, 400, 429, 429])


class LogoutAndRotationTests(APITestCase):
    def setUp(self):
        User.objects.create_user(email="ada@example.com", password=PASSWORD)

    def login(self):
        response = self.client.post(
            "/api/auth/login/", {"email": "ada@example.com", "password": PASSWORD}, format="json"
        )
        self.assertEqual(response.status_code, 200)
        return response.data["refresh"]

    def test_logout_blacklists_the_refresh_token(self):
        refresh = self.login()
        response = self.client.post("/api/auth/logout/", {"refresh": refresh}, format="json")
        self.assertEqual(response.status_code, 204)
        again = self.client.post("/api/auth/refresh/", {"refresh": refresh}, format="json")
        self.assertEqual(again.status_code, 401)

    def test_logout_rejects_missing_or_invalid_tokens(self):
        self.assertEqual(self.client.post("/api/auth/logout/", {}, format="json").status_code, 400)
        response = self.client.post("/api/auth/logout/", {"refresh": "garbage"}, format="json")
        self.assertEqual(response.status_code, 400)

    def test_refresh_rotates_tokens_and_old_one_stops_working(self):
        first = self.login()
        response = self.client.post("/api/auth/refresh/", {"refresh": first}, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertIn("access", response.data)
        self.assertNotEqual(response.data["refresh"], first)
        reuse = self.client.post("/api/auth/refresh/", {"refresh": first}, format="json")
        self.assertEqual(reuse.status_code, 401)
