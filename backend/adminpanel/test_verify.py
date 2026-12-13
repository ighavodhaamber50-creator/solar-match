from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

User = get_user_model()
PASSWORD = "Zx9!kLm2#qPw"


class AdminVerifyEmailTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user(email="admin@example.com", password=PASSWORD, role="admin")
        self.customer = User.objects.create_user(
            email="cust@example.com", password=PASSWORD, role="customer", email_verified=False
        )

    def url(self, user):
        return f"/api/admin-panel/users/{user.id}/verify-email/"

    def test_admin_can_verify_an_account_so_the_user_can_log_in(self):
        login = {"email": "cust@example.com", "password": PASSWORD}
        self.assertEqual(self.client.post("/api/auth/login/", login, format="json").status_code, 403)
        self.client.force_authenticate(self.admin)
        response = self.client.post(self.url(self.customer))
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data["email_verified"])
        self.client.force_authenticate(None)
        self.assertEqual(self.client.post("/api/auth/login/", login, format="json").status_code, 200)

    def test_only_admins_can_verify(self):
        self.assertEqual(self.client.post(self.url(self.customer)).status_code, 401)
        self.client.force_authenticate(self.customer)
        self.assertEqual(self.client.post(self.url(self.customer)).status_code, 403)
        self.customer.refresh_from_db()
        self.assertFalse(self.customer.email_verified)

    def test_unknown_user_returns_404(self):
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.post("/api/admin-panel/users/99999/verify-email/").status_code, 404)
