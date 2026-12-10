from datetime import timedelta

from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework.test import APITestCase

from installers.models import InstallerProfile

from .models import Quotation, QuotationRequest

User = get_user_model()
PASSWORD = "Zx9!kLm2#qPw"


class QuotationApiTests(APITestCase):
    def setUp(self):
        self.customer = self.make_user(
            "cust@example.com", "customer", first_name="Chidi", phone_number="08012345678"
        )
        self.other_customer = self.make_user("cust2@example.com", "customer")
        self.inst1_user, self.inst1 = self.make_installer("inst1@example.com", "Alpha Solar")
        self.inst2_user, self.inst2 = self.make_installer("inst2@example.com", "Beta Solar")
        self.pending_user, self.pending = self.make_installer(
            "pending@example.com", "Pending Co", status="pending"
        )

    def make_user(self, email, role, **extra):
        return User.objects.create_user(email=email, password=PASSWORD, role=role, **extra)

    def make_installer(self, email, company, status="approved"):
        user = self.make_user(email, "installer")
        profile = InstallerProfile.objects.create(
            user=user, company_name=company, state="Oyo", city="Ibadan", verification_status=status
        )
        return user, profile

    def request_payload(self, *profiles, **overrides):
        data = {
            "property_type": "residential",
            "state": "Oyo",
            "city": "Ibadan",
            "description": "3-bedroom flat, inverter needed",
            "budget_min": 1000000,
            "budget_max": 3000000,
            "installer_ids": [p.id for p in profiles],
        }
        data.update(overrides)
        return data

    def make_request(self, *profiles, customer=None):
        quotation_request = QuotationRequest.objects.create(
            customer=customer or self.customer,
            property_type="residential",
            state="Oyo",
            city="Ibadan",
            description="Need solar",
        )
        quotation_request.installers.set(profiles)
        return quotation_request

    def make_quotation(self, quotation_request, installer, amount=2500000, days=14):
        return Quotation.objects.create(
            quotation_request=quotation_request,
            installer=installer,
            amount=amount,
            system_description="5kVA inverter, 10 panels",
            estimated_duration_days=5,
            valid_until=timezone.localdate() + timedelta(days=days),
        )

    def quote_payload(self, **overrides):
        data = {
            "amount": 2500000,
            "system_description": "5kVA inverter, 10 panels, 2 batteries",
            "estimated_duration_days": 5,
            "valid_until": str(timezone.localdate() + timedelta(days=14)),
        }
        data.update(overrides)
        return data

    def test_customer_creates_request_for_approved_installers(self):
        self.client.force_authenticate(self.customer)
        response = self.client.post(
            "/api/quotations/requests/", self.request_payload(self.inst1, self.inst2), format="json"
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["status"], "open")
        self.assertEqual(len(response.data["installers"]), 2)
        self.assertEqual(QuotationRequest.objects.get().customer, self.customer)

    def test_cannot_send_to_unapproved_installer(self):
        self.client.force_authenticate(self.customer)
        response = self.client.post(
            "/api/quotations/requests/", self.request_payload(self.inst1, self.pending), format="json"
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(QuotationRequest.objects.count(), 0)

    def test_cannot_send_to_more_than_five_installers(self):
        extras = [self.make_installer(f"extra{i}@example.com", f"Extra {i}")[1] for i in range(5)]
        self.client.force_authenticate(self.customer)
        response = self.client.post(
            "/api/quotations/requests/", self.request_payload(self.inst1, *extras), format="json"
        )
        self.assertEqual(response.status_code, 400)

    def test_installer_and_anonymous_cannot_create_requests(self):
        payload = self.request_payload(self.inst1)
        self.assertEqual(self.client.post("/api/quotations/requests/", payload, format="json").status_code, 401)
        self.client.force_authenticate(self.inst1_user)
        self.assertEqual(self.client.post("/api/quotations/requests/", payload, format="json").status_code, 403)

    def test_budget_range_must_be_valid(self):
        self.client.force_authenticate(self.customer)
        payload = self.request_payload(self.inst1, budget_min=5000000, budget_max=1000000)
        self.assertEqual(self.client.post("/api/quotations/requests/", payload, format="json").status_code, 400)

    def test_customer_only_sees_own_requests(self):
        own = self.make_request(self.inst1)
        other = self.make_request(self.inst1, customer=self.other_customer)
        self.client.force_authenticate(self.customer)
        response = self.client.get("/api/quotations/requests/")
        self.assertEqual([r["id"] for r in response.data["results"]], [own.id])
        self.assertEqual(self.client.get(f"/api/quotations/requests/{other.id}/").status_code, 404)

    def test_inbox_shows_only_addressed_requests_without_contact_details(self):
        mine = self.make_request(self.inst1)
        self.make_request(self.inst2)
        self.client.force_authenticate(self.inst1_user)
        response = self.client.get("/api/quotations/inbox/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data["results"]), 1)
        result = response.data["results"][0]
        self.assertEqual(result["id"], mine.id)
        self.assertEqual(result["customer_first_name"], "Chidi")
        self.assertIsNone(result["customer_contact"])
        self.assertNotIn("cust@example.com", str(response.data))
        self.assertNotIn("08012345678", str(response.data))

    def test_customer_and_unapproved_installer_cannot_use_inbox(self):
        self.client.force_authenticate(self.customer)
        self.assertEqual(self.client.get("/api/quotations/inbox/").status_code, 403)
        self.client.force_authenticate(self.pending_user)
        self.assertEqual(self.client.get("/api/quotations/inbox/").status_code, 403)

    def test_installer_submits_one_quotation_per_request(self):
        quotation_request = self.make_request(self.inst1)
        self.client.force_authenticate(self.inst1_user)
        url = f"/api/quotations/inbox/{quotation_request.id}/quote/"
        first = self.client.post(url, self.quote_payload(), format="json")
        self.assertEqual(first.status_code, 201)
        self.assertEqual(first.data["status"], "submitted")
        self.assertEqual(self.client.post(url, self.quote_payload(), format="json").status_code, 400)
        self.assertEqual(Quotation.objects.count(), 1)

    def test_installer_cannot_quote_unaddressed_request(self):
        quotation_request = self.make_request(self.inst2)
        self.client.force_authenticate(self.inst1_user)
        url = f"/api/quotations/inbox/{quotation_request.id}/quote/"
        self.assertEqual(self.client.post(url, self.quote_payload(), format="json").status_code, 404)

    def test_quotation_validity_date_cannot_be_in_the_past(self):
        quotation_request = self.make_request(self.inst1)
        self.client.force_authenticate(self.inst1_user)
        payload = self.quote_payload(valid_until=str(timezone.localdate() - timedelta(days=1)))
        url = f"/api/quotations/inbox/{quotation_request.id}/quote/"
        self.assertEqual(self.client.post(url, payload, format="json").status_code, 400)

    def test_customer_can_compare_quotations(self):
        quotation_request = self.make_request(self.inst1, self.inst2)
        url = f"/api/quotations/inbox/{quotation_request.id}/quote/"
        for user, amount in ((self.inst1_user, 2500000), (self.inst2_user, 2100000)):
            self.client.force_authenticate(user)
            self.assertEqual(self.client.post(url, self.quote_payload(amount=amount), format="json").status_code, 201)
        self.client.force_authenticate(self.customer)
        detail = self.client.get(f"/api/quotations/requests/{quotation_request.id}/")
        quotations = detail.data["quotations"]
        self.assertEqual(sorted(q["amount"] for q in quotations), [2100000, 2500000])
        self.assertEqual({q["company_name"] for q in quotations}, {"Alpha Solar", "Beta Solar"})

    def test_accepting_closes_request_and_reveals_contact_to_winner_only(self):
        quotation_request = self.make_request(self.inst1, self.inst2)
        q1 = self.make_quotation(quotation_request, self.inst1)
        q2 = self.make_quotation(quotation_request, self.inst2, amount=2100000)
        self.client.force_authenticate(self.customer)
        response = self.client.post(f"/api/quotations/{q1.id}/accept/")
        self.assertEqual(response.status_code, 200)
        for obj in (q1, q2, quotation_request):
            obj.refresh_from_db()
        self.assertEqual(q1.status, "accepted")
        self.assertEqual(q2.status, "rejected")
        self.assertEqual(quotation_request.status, "accepted")

        self.client.force_authenticate(self.inst1_user)
        winner = self.client.get("/api/quotations/inbox/").data["results"][0]
        self.assertEqual(
            winner["customer_contact"], {"email": "cust@example.com", "phone_number": "08012345678"}
        )
        self.client.force_authenticate(self.inst2_user)
        loser = self.client.get("/api/quotations/inbox/")
        self.assertIsNone(loser.data["results"][0]["customer_contact"])
        self.assertNotIn("cust@example.com", str(loser.data))

    def test_cannot_accept_another_customers_quotation(self):
        quotation_request = self.make_request(self.inst1, customer=self.other_customer)
        quotation = self.make_quotation(quotation_request, self.inst1)
        self.client.force_authenticate(self.customer)
        self.assertEqual(self.client.post(f"/api/quotations/{quotation.id}/accept/").status_code, 404)

    def test_cannot_quote_after_request_is_accepted(self):
        quotation_request = self.make_request(self.inst1, self.inst2)
        q1 = self.make_quotation(quotation_request, self.inst1)
        self.client.force_authenticate(self.customer)
        self.client.post(f"/api/quotations/{q1.id}/accept/")
        self.client.force_authenticate(self.inst2_user)
        url = f"/api/quotations/inbox/{quotation_request.id}/quote/"
        self.assertEqual(self.client.post(url, self.quote_payload(), format="json").status_code, 400)

    def test_cannot_accept_expired_quotation(self):
        quotation_request = self.make_request(self.inst1)
        quotation = self.make_quotation(quotation_request, self.inst1, days=-1)
        self.client.force_authenticate(self.customer)
        self.assertEqual(self.client.post(f"/api/quotations/{quotation.id}/accept/").status_code, 400)
        quotation.refresh_from_db()
        self.assertEqual(quotation.status, "submitted")

    def test_cannot_accept_twice(self):
        quotation_request = self.make_request(self.inst1)
        quotation = self.make_quotation(quotation_request, self.inst1)
        self.client.force_authenticate(self.customer)
        self.assertEqual(self.client.post(f"/api/quotations/{quotation.id}/accept/").status_code, 200)
        self.assertEqual(self.client.post(f"/api/quotations/{quotation.id}/accept/").status_code, 400)
