from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from .models import InstallerProfile, InstallerService

User = get_user_model()
PASSWORD = "Zx9!kLm2#qPw"


class ServiceApiTests(APITestCase):
    def setUp(self):
        self.installer_user = User.objects.create_user(email="inst@example.com", password=PASSWORD, role="installer")
        self.profile = InstallerProfile.objects.create(
            user=self.installer_user, company_name="Alpha Solar", state="Oyo", city="Ibadan",
            verification_status="approved",
        )
        self.other_user = User.objects.create_user(email="inst2@example.com", password=PASSWORD, role="installer")
        self.other_profile = InstallerProfile.objects.create(
            user=self.other_user, company_name="Beta Solar", state="Lagos", city="Ikeja",
            verification_status="approved",
        )
        self.customer = User.objects.create_user(email="cust@example.com", password=PASSWORD, role="customer")

    def payload(self, **overrides):
        data = {
            "name": "Rooftop installation", "category": "installation",
            "description": "Panels, inverter and wiring.", "starting_price": 1500000,
        }
        data.update(overrides)
        return data

    def add(self, profile, name, category="installation"):
        return InstallerService.objects.create(installer=profile, name=name, category=category)

    def test_installer_manages_own_services(self):
        self.client.force_authenticate(self.installer_user)
        created = self.client.post("/api/installers/me/services/", self.payload(), format="json")
        self.assertEqual(created.status_code, 201)
        url = f"/api/installers/me/services/{created.data['id']}/"
        self.assertEqual(len(self.client.get("/api/installers/me/services/").data), 1)
        updated = self.client.patch(url, {"starting_price": 1800000}, format="json")
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.data["starting_price"], 1800000)
        self.assertEqual(self.client.delete(url).status_code, 204)
        self.assertEqual(len(self.client.get("/api/installers/me/services/").data), 0)

    def test_customers_and_anonymous_cannot_manage_services(self):
        self.assertEqual(self.client.get("/api/installers/me/services/").status_code, 401)
        self.client.force_authenticate(self.customer)
        response = self.client.post("/api/installers/me/services/", self.payload(), format="json")
        self.assertEqual(response.status_code, 403)

    def test_cannot_edit_someone_elses_service(self):
        theirs = self.add(self.other_profile, "Battery supply", "battery_inverter")
        self.client.force_authenticate(self.installer_user)
        url = f"/api/installers/me/services/{theirs.id}/"
        self.assertEqual(self.client.patch(url, {"name": "Hijacked"}, format="json").status_code, 404)
        self.assertEqual(self.client.delete(url).status_code, 404)
        theirs.refresh_from_db()
        self.assertEqual(theirs.name, "Battery supply")

    def test_duplicate_service_name_refused_ignoring_case(self):
        self.add(self.profile, "Rooftop installation")
        self.client.force_authenticate(self.installer_user)
        response = self.client.post(
            "/api/installers/me/services/", self.payload(name="rooftop INSTALLATION"), format="json"
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(InstallerService.objects.filter(installer=self.profile).count(), 1)

    def test_service_limit(self):
        for number in range(20):
            self.add(self.profile, f"Service {number}")
        self.client.force_authenticate(self.installer_user)
        response = self.client.post("/api/installers/me/services/", self.payload(name="One too many"), format="json")
        self.assertEqual(response.status_code, 400)

    def test_invalid_values_refused(self):
        self.client.force_authenticate(self.installer_user)
        for bad in ({"category": "magic"}, {"starting_price": -5}, {"name": ""}):
            response = self.client.post("/api/installers/me/services/", self.payload(**bad), format="json")
            self.assertEqual(response.status_code, 400)
        self.assertEqual(InstallerService.objects.count(), 0)

    def test_public_directory_and_detail_show_services(self):
        self.add(self.profile, "Rooftop installation")
        self.add(self.profile, "Annual maintenance", "maintenance")
        listing = self.client.get("/api/installers/?q=Alpha")
        self.assertEqual(len(listing.data["results"][0]["services"]), 2)
        detail = self.client.get(f"/api/installers/{self.profile.id}/")
        self.assertEqual({s["name"] for s in detail.data["services"]}, {"Rooftop installation", "Annual maintenance"})

    def test_pending_installer_services_are_not_public(self):
        self.profile.verification_status = "pending"
        self.profile.save()
        self.add(self.profile, "Rooftop installation")
        self.assertEqual(self.client.get(f"/api/installers/{self.profile.id}/").status_code, 404)
        self.assertEqual(self.client.get("/api/installers/?q=Alpha").data["results"], [])

    def test_directory_filter_by_service_category(self):
        self.add(self.profile, "Rooftop installation", "installation")
        self.add(self.other_profile, "Annual maintenance", "maintenance")
        response = self.client.get("/api/installers/?service=maintenance")
        self.assertEqual([r["company_name"] for r in response.data["results"]], ["Beta Solar"])

    def test_installer_must_have_a_profile_first(self):
        newcomer = User.objects.create_user(email="new@example.com", password=PASSWORD, role="installer")
        self.client.force_authenticate(newcomer)
        response = self.client.post("/api/installers/me/services/", self.payload(), format="json")
        self.assertEqual(response.status_code, 404)
