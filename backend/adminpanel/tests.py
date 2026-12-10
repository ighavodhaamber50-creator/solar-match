from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

from installers.models import InstallerProfile
from reports.models import Report

User = get_user_model()
PASSWORD = "Zx9!kLm2#qPw"


class AdminPanelTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user(email="admin@example.com", password=PASSWORD, role="admin")
        self.other_admin = User.objects.create_user(email="admin2@example.com", password=PASSWORD, role="admin")
        self.customer = User.objects.create_user(
            email="cust@example.com", password=PASSWORD, role="customer", first_name="Chidi"
        )
        self.installer = User.objects.create_user(email="inst@example.com", password=PASSWORD, role="installer")

    def test_only_admins_can_list_users(self):
        self.assertEqual(self.client.get("/api/admin-panel/users/").status_code, 401)
        self.client.force_authenticate(self.customer)
        self.assertEqual(self.client.get("/api/admin-panel/users/").status_code, 403)
        self.client.force_authenticate(self.admin)
        response = self.client.get("/api/admin-panel/users/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data["results"]), 4)
        self.assertNotIn("password", str(response.data))

    def test_admin_can_filter_and_search_users(self):
        self.client.force_authenticate(self.admin)
        roles = self.client.get("/api/admin-panel/users/?role=installer")
        self.assertEqual([u["email"] for u in roles.data["results"]], ["inst@example.com"])
        search = self.client.get("/api/admin-panel/users/?q=chidi")
        self.assertEqual([u["email"] for u in search.data["results"]], ["cust@example.com"])
        self.installer.is_active = False
        self.installer.save()
        inactive = self.client.get("/api/admin-panel/users/?is_active=false")
        self.assertEqual([u["email"] for u in inactive.data["results"]], ["inst@example.com"])

    def test_admin_can_deactivate_and_reactivate(self):
        self.client.force_authenticate(self.admin)
        url = f"/api/admin-panel/users/{self.customer.id}/active/"
        self.assertEqual(self.client.post(url, {"is_active": False}, format="json").status_code, 200)
        self.customer.refresh_from_db()
        self.assertFalse(self.customer.is_active)
        self.assertEqual(self.client.post(url, {"is_active": True}, format="json").status_code, 200)
        self.customer.refresh_from_db()
        self.assertTrue(self.customer.is_active)

    def test_deactivated_user_cannot_log_in_or_use_existing_token(self):
        token = str(RefreshToken.for_user(self.customer).access_token)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        self.assertEqual(self.client.get("/api/auth/me/").status_code, 200)
        self.client.credentials()
        self.client.force_authenticate(self.admin)
        url = f"/api/admin-panel/users/{self.customer.id}/active/"
        self.client.post(url, {"is_active": False}, format="json")
        self.client.force_authenticate(None)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        self.assertEqual(self.client.get("/api/auth/me/").status_code, 401)
        self.client.credentials()
        login = self.client.post(
            "/api/auth/login/", {"email": "cust@example.com", "password": PASSWORD}, format="json"
        )
        self.assertEqual(login.status_code, 401)

    def test_admin_cannot_deactivate_self_or_other_admins(self):
        self.client.force_authenticate(self.admin)
        for target in (self.admin, self.other_admin):
            url = f"/api/admin-panel/users/{target.id}/active/"
            self.assertEqual(self.client.post(url, {"is_active": False}, format="json").status_code, 400)
            target.refresh_from_db()
            self.assertTrue(target.is_active)

    def test_stats_require_admin_and_count_correctly(self):
        InstallerProfile.objects.create(
            user=self.installer, company_name="Alpha", state="Oyo", city="Ibadan"
        )
        Report.objects.create(reporter=self.customer, reported_user=self.installer, reason="spam")
        self.client.force_authenticate(self.customer)
        self.assertEqual(self.client.get("/api/admin-panel/stats/").status_code, 403)
        self.client.force_authenticate(self.admin)
        response = self.client.get("/api/admin-panel/stats/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["users"]["total"], 4)
        self.assertEqual(response.data["users"]["by_role"], {"customer": 1, "installer": 1, "admin": 2})
        self.assertEqual(response.data["installers"]["pending"], 1)
        self.assertEqual(response.data["installers"]["approved"], 0)
        self.assertEqual(response.data["reports"]["open"], 1)
