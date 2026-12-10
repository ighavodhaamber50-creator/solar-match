from django.contrib.auth import get_user_model
from django.test import SimpleTestCase
from rest_framework.test import APITestCase

from .calculator import calculate, pick_inverter_size
from .models import Assessment

User = get_user_model()
PASSWORD = "Zx9!kLm2#qPw"
APPLIANCES = [
    {"name": "LED bulb", "watts": 10, "quantity": 10, "hours_per_day": 5},
    {"name": "TV", "watts": 100, "quantity": 1, "hours_per_day": 5},
    {"name": "Ceiling fan", "watts": 60, "quantity": 3, "hours_per_day": 8},
    {"name": "Refrigerator", "watts": 150, "quantity": 1, "hours_per_day": 8},
]


class CalculatorTests(SimpleTestCase):
    def test_known_household_with_backup_objective(self):
        result = calculate(APPLIANCES, "backup_power")
        self.assertEqual(result["daily_energy_wh"], 3640)
        self.assertEqual(result["peak_load_w"], 530)
        self.assertEqual(result["recommended_inverter_va"], 1000)
        self.assertEqual(result["recommended_battery_wh"], 2600)
        self.assertEqual(result["recommended_panels"], 2)
        self.assertEqual(result["recommended_array_wp"], 1100)

    def test_off_grid_needs_a_bigger_battery_than_backup(self):
        self.assertEqual(calculate(APPLIANCES, "off_grid")["recommended_battery_wh"], 5100)

    def test_inverter_sizes_round_up_to_standard_sizes(self):
        self.assertEqual(pick_inverter_size(828.125), 1000)
        self.assertEqual(pick_inverter_size(1001), 1500)
        self.assertEqual(pick_inverter_size(21000), 25000)

    def test_doubling_the_appliances_doubles_energy_and_load(self):
        result = calculate(APPLIANCES * 2, "backup_power")
        self.assertEqual(result["daily_energy_wh"], 7280)
        self.assertEqual(result["peak_load_w"], 1060)


class AssessmentApiTests(APITestCase):
    def setUp(self):
        self.customer = User.objects.create_user(email="cust@example.com", password=PASSWORD, role="customer")
        self.other = User.objects.create_user(email="cust2@example.com", password=PASSWORD, role="customer")
        self.installer = User.objects.create_user(email="inst@example.com", password=PASSWORD, role="installer")

    def payload(self, **overrides):
        data = {
            "property_type": "residential",
            "objective": "backup_power",
            "state": "Oyo",
            "city": "Ibadan",
            "budget": 3000000,
            "appliances": APPLIANCES,
        }
        data.update(overrides)
        return data

    def make_assessment(self, customer):
        results = calculate(APPLIANCES, "backup_power")
        return Assessment.objects.create(
            customer=customer, property_type="residential", objective="backup_power",
            state="Oyo", city="Ibadan", appliances=APPLIANCES, assumptions={}, **results,
        )

    def test_customer_gets_an_estimate_with_assumptions_and_disclaimer(self):
        self.client.force_authenticate(self.customer)
        response = self.client.post("/api/assessments/", self.payload(), format="json")
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["daily_energy_wh"], 3640)
        self.assertEqual(response.data["recommended_inverter_va"], 1000)
        self.assertIn("qualified solar professional", response.data["disclaimer"])
        self.assertIn("peak_sun_hours", response.data["assumptions"])
        self.assertEqual(Assessment.objects.get().customer, self.customer)

    def test_anonymous_and_installer_cannot_create(self):
        self.assertEqual(self.client.post("/api/assessments/", self.payload(), format="json").status_code, 401)
        self.client.force_authenticate(self.installer)
        self.assertEqual(self.client.post("/api/assessments/", self.payload(), format="json").status_code, 403)

    def test_needs_at_least_one_appliance(self):
        self.client.force_authenticate(self.customer)
        response = self.client.post("/api/assessments/", self.payload(appliances=[]), format="json")
        self.assertEqual(response.status_code, 400)

    def test_rejects_unrealistic_values(self):
        self.client.force_authenticate(self.customer)
        bad_items = [
            {"name": "Heater", "watts": 0, "quantity": 1, "hours_per_day": 2},
            {"name": "Heater", "watts": 1000, "quantity": 1, "hours_per_day": 25},
            {"name": "Heater", "watts": 1000, "quantity": 0, "hours_per_day": 2},
        ]
        for item in bad_items:
            response = self.client.post("/api/assessments/", self.payload(appliances=[item]), format="json")
            self.assertEqual(response.status_code, 400)
        response = self.client.post("/api/assessments/", self.payload(objective="teleport"), format="json")
        self.assertEqual(response.status_code, 400)
        self.assertEqual(Assessment.objects.count(), 0)

    def test_too_many_appliances_rejected(self):
        self.client.force_authenticate(self.customer)
        response = self.client.post(
            "/api/assessments/", self.payload(appliances=[APPLIANCES[0]] * 51), format="json"
        )
        self.assertEqual(response.status_code, 400)

    def test_client_cannot_supply_its_own_results(self):
        self.client.force_authenticate(self.customer)
        response = self.client.post(
            "/api/assessments/",
            self.payload(recommended_panels=99, daily_energy_wh=1),
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["recommended_panels"], 2)
        self.assertEqual(response.data["daily_energy_wh"], 3640)

    def test_customer_only_sees_own_assessments(self):
        own = self.make_assessment(self.customer)
        other = self.make_assessment(self.other)
        self.client.force_authenticate(self.customer)
        response = self.client.get("/api/assessments/")
        self.assertEqual([r["id"] for r in response.data["results"]], [own.id])
        self.assertEqual(self.client.get(f"/api/assessments/{own.id}/").status_code, 200)
        self.assertEqual(self.client.get(f"/api/assessments/{other.id}/").status_code, 404)
