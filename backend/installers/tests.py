from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from .models import InstallerProfile

User = get_user_model()
PASSWORD = "Zx9!kLm2#qPw"
PROFILE = {
    "company_name": "Sun Power Ltd",
    "state": "Oyo",
    "city": "Ibadan",
    "description": "Rooftop solar installations.",
}


class InstallerApiTests(APITestCase):
    def setUp(self):
        self.customer = User.objects.create_user(email="cust@example.com", password=PASSWORD, role="customer")
        self.installer = User.objects.create_user(email="inst@example.com", password=PASSWORD, role="installer")
        self.admin = User.objects.create_user(email="admin@example.com", password=PASSWORD, role="admin")

    def make_profile(self, user=None, status="pending", **overrides):
        data = dict(PROFILE)
        data.update(overrides)
        return InstallerProfile.objects.create(
            user=user or self.installer, verification_status=status, **data
        )

    def second_installer(self, email="inst2@example.com"):
        return User.objects.create_user(email=email, password=PASSWORD, role="installer")

    def test_anonymous_cannot_create_profile(self):
        self.assertEqual(self.client.post("/api/installers/me/", PROFILE, format="json").status_code, 401)

    def test_customer_cannot_create_profile(self):
        self.client.force_authenticate(self.customer)
        self.assertEqual(self.client.post("/api/installers/me/", PROFILE, format="json").status_code, 403)

    def test_installer_creates_pending_profile(self):
        self.client.force_authenticate(self.installer)
        response = self.client.post("/api/installers/me/", PROFILE, format="json")
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["verification_status"], "pending")

    def test_installer_cannot_create_second_profile(self):
        self.make_profile()
        self.client.force_authenticate(self.installer)
        self.assertEqual(self.client.post("/api/installers/me/", PROFILE, format="json").status_code, 400)

    def test_installer_cannot_self_approve(self):
        profile = self.make_profile()
        self.client.force_authenticate(self.installer)
        response = self.client.patch(
            "/api/installers/me/", {"verification_status": "approved", "city": "Lagos"}, format="json"
        )
        self.assertEqual(response.status_code, 200)
        profile.refresh_from_db()
        self.assertEqual(profile.verification_status, "pending")
        self.assertEqual(profile.city, "Lagos")

    def test_rejected_profile_returns_to_pending_on_edit(self):
        profile = self.make_profile(status="rejected", rejection_reason="Missing details")
        self.client.force_authenticate(self.installer)
        self.client.patch("/api/installers/me/", {"description": "Updated"}, format="json")
        profile.refresh_from_db()
        self.assertEqual(profile.verification_status, "pending")
        self.assertEqual(profile.rejection_reason, "")

    def test_public_list_shows_only_approved_and_hides_private_fields(self):
        self.make_profile(status="approved")
        self.make_profile(user=self.second_installer(), status="pending", company_name="Hidden Co")
        response = self.client.get("/api/installers/")
        self.assertEqual(response.status_code, 200)
        results = response.data["results"]
        self.assertEqual(len(results), 1)
        self.assertEqual(results[0]["company_name"], "Sun Power Ltd")
        self.assertNotIn("user_email", results[0])
        self.assertNotIn("verification_status", results[0])

    def test_public_list_filters_by_state(self):
        self.make_profile(status="approved")
        self.make_profile(user=self.second_installer(), status="approved", company_name="Lagos Solar", state="Lagos")
        response = self.client.get("/api/installers/?state=lagos")
        self.assertEqual([r["company_name"] for r in response.data["results"]], ["Lagos Solar"])

    def test_public_detail_hides_pending_profile(self):
        profile = self.make_profile()
        self.assertEqual(self.client.get(f"/api/installers/{profile.id}/").status_code, 404)

    def test_non_admin_cannot_verify(self):
        profile = self.make_profile()
        self.client.force_authenticate(self.installer)
        response = self.client.post(f"/api/installers/admin/{profile.id}/verify/", {"status": "approved"}, format="json")
        self.assertEqual(response.status_code, 403)
        profile.refresh_from_db()
        self.assertEqual(profile.verification_status, "pending")

    def test_admin_can_approve(self):
        profile = self.make_profile()
        self.client.force_authenticate(self.admin)
        response = self.client.post(f"/api/installers/admin/{profile.id}/verify/", {"status": "approved"}, format="json")
        self.assertEqual(response.status_code, 200)
        profile.refresh_from_db()
        self.assertEqual(profile.verification_status, "approved")
        self.assertIsNotNone(profile.verified_at)

    def test_reject_requires_reason(self):
        profile = self.make_profile()
        self.client.force_authenticate(self.admin)
        url = f"/api/installers/admin/{profile.id}/verify/"
        self.assertEqual(self.client.post(url, {"status": "rejected"}, format="json").status_code, 400)
        response = self.client.post(url, {"status": "rejected", "reason": "Documents unclear"}, format="json")
        self.assertEqual(response.status_code, 200)
        profile.refresh_from_db()
        self.assertEqual(profile.verification_status, "rejected")
        self.assertEqual(profile.rejection_reason, "Documents unclear")

    def test_admin_list_filters_by_status(self):
        self.make_profile()
        self.make_profile(user=self.second_installer(), status="approved", company_name="Done Co")
        self.client.force_authenticate(self.admin)
        response = self.client.get("/api/installers/admin/?status=pending")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data["results"]), 1)
        self.assertIn("user_email", response.data["results"][0])
