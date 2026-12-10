from datetime import timedelta

from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework.test import APITestCase

from installers.models import InstallerProfile
from quotations.models import Quotation, QuotationRequest

from .models import Review

User = get_user_model()
PASSWORD = "Zx9!kLm2#qPw"


class ReviewApiTests(APITestCase):
    def setUp(self):
        self.customer = User.objects.create_user(
            email="cust@example.com", password=PASSWORD, role="customer",
            first_name="Chidi", last_name="Okafor",
        )
        self.other_customer = User.objects.create_user(
            email="cust2@example.com", password=PASSWORD, role="customer",
            first_name="Ngozi", last_name="Eze",
        )
        self.installer_user = User.objects.create_user(
            email="inst@example.com", password=PASSWORD, role="installer"
        )
        self.installer = InstallerProfile.objects.create(
            user=self.installer_user, company_name="Alpha Solar", state="Oyo",
            city="Ibadan", verification_status="approved",
        )
        self.admin = User.objects.create_user(
            email="admin@example.com", password=PASSWORD, role="admin"
        )

    def make_quotation(self, customer=None, status="accepted"):
        quotation_request = QuotationRequest.objects.create(
            customer=customer or self.customer, property_type="residential",
            state="Oyo", city="Ibadan", description="Need solar",
            status="accepted" if status == "accepted" else "open",
        )
        quotation_request.installers.set([self.installer])
        return Quotation.objects.create(
            quotation_request=quotation_request, installer=self.installer, amount=2000000,
            system_description="5kVA system", estimated_duration_days=5,
            valid_until=timezone.localdate() + timedelta(days=14), status=status,
        )

    def make_review(self, customer=None, rating=5, status="visible"):
        customer = customer or self.customer
        return Review.objects.create(
            quotation=self.make_quotation(customer=customer), customer=customer,
            installer=self.installer, rating=rating, comment="Good job", status=status,
        )

    def payload(self, quotation, **overrides):
        data = {"quotation_id": quotation.id, "rating": 5, "comment": "Great work"}
        data.update(overrides)
        return data

    def test_customer_reviews_installer_they_hired(self):
        quotation = self.make_quotation()
        self.client.force_authenticate(self.customer)
        response = self.client.post("/api/reviews/", self.payload(quotation), format="json")
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["rating"], 5)
        self.assertEqual(Review.objects.get().installer, self.installer)

    def test_cannot_review_unaccepted_quotation(self):
        quotation = self.make_quotation(status="submitted")
        self.client.force_authenticate(self.customer)
        self.assertEqual(self.client.post("/api/reviews/", self.payload(quotation), format="json").status_code, 400)
        self.assertEqual(Review.objects.count(), 0)

    def test_cannot_review_someone_elses_job(self):
        quotation = self.make_quotation(customer=self.other_customer)
        self.client.force_authenticate(self.customer)
        self.assertEqual(self.client.post("/api/reviews/", self.payload(quotation), format="json").status_code, 400)

    def test_cannot_review_twice(self):
        quotation = self.make_quotation()
        self.client.force_authenticate(self.customer)
        self.assertEqual(self.client.post("/api/reviews/", self.payload(quotation), format="json").status_code, 201)
        self.assertEqual(self.client.post("/api/reviews/", self.payload(quotation), format="json").status_code, 400)
        self.assertEqual(Review.objects.count(), 1)

    def test_rating_must_be_between_one_and_five(self):
        quotation = self.make_quotation()
        self.client.force_authenticate(self.customer)
        for bad in (0, 6):
            response = self.client.post("/api/reviews/", self.payload(quotation, rating=bad), format="json")
            self.assertEqual(response.status_code, 400)

    def test_anonymous_and_installer_cannot_review(self):
        quotation = self.make_quotation()
        self.assertEqual(self.client.post("/api/reviews/", self.payload(quotation), format="json").status_code, 401)
        self.client.force_authenticate(self.installer_user)
        self.assertEqual(self.client.post("/api/reviews/", self.payload(quotation), format="json").status_code, 403)

    def test_public_list_has_summary_and_ignores_hidden_reviews(self):
        self.make_review(customer=self.customer, rating=5)
        hidden_later = self.make_review(customer=self.other_customer, rating=3)
        url = f"/api/reviews/installers/{self.installer.id}/"
        response = self.client.get(url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["average_rating"], 4.0)
        self.assertEqual(response.data["review_count"], 2)
        hidden_later.status = "hidden"
        hidden_later.save()
        response = self.client.get(url)
        self.assertEqual(response.data["average_rating"], 5.0)
        self.assertEqual(response.data["review_count"], 1)
        self.assertEqual(len(response.data["results"]), 1)

    def test_public_list_shows_reviewer_initial_but_never_email(self):
        self.make_review()
        response = self.client.get(f"/api/reviews/installers/{self.installer.id}/")
        self.assertEqual(response.data["results"][0]["reviewer_name"], "Chidi O.")
        self.assertNotIn("cust@example.com", str(response.data))

    def test_unapproved_installer_has_no_public_reviews(self):
        pending_user = User.objects.create_user(email="pend@example.com", password=PASSWORD, role="installer")
        pending = InstallerProfile.objects.create(
            user=pending_user, company_name="Pending Co", state="Oyo", city="Ibadan",
            verification_status="pending",
        )
        self.assertEqual(self.client.get(f"/api/reviews/installers/{pending.id}/").status_code, 404)

    def test_only_admin_can_moderate_and_hiding_needs_a_note(self):
        review = self.make_review()
        url = f"/api/reviews/admin/{review.id}/moderate/"
        self.client.force_authenticate(self.customer)
        self.assertEqual(self.client.post(url, {"status": "hidden", "note": "x"}, format="json").status_code, 403)
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.post(url, {"status": "hidden"}, format="json").status_code, 400)
        response = self.client.post(url, {"status": "hidden", "note": "Abusive language"}, format="json")
        self.assertEqual(response.status_code, 200)
        review.refresh_from_db()
        self.assertEqual(review.status, "hidden")
        self.assertEqual(review.moderation_note, "Abusive language")
        public = self.client.get(f"/api/reviews/installers/{self.installer.id}/")
        self.assertEqual(public.data["review_count"], 0)
        self.assertIsNone(public.data["average_rating"])

    def test_admin_can_restore_a_hidden_review(self):
        review = self.make_review(status="hidden")
        self.client.force_authenticate(self.admin)
        response = self.client.post(f"/api/reviews/admin/{review.id}/moderate/", {"status": "visible"}, format="json")
        self.assertEqual(response.status_code, 200)
        review.refresh_from_db()
        self.assertEqual(review.status, "visible")

    def test_admin_list_filters_by_status(self):
        self.make_review(customer=self.customer)
        self.make_review(customer=self.other_customer, status="hidden")
        self.client.force_authenticate(self.admin)
        response = self.client.get("/api/reviews/admin/?status=hidden")
        self.assertEqual(len(response.data["results"]), 1)
        self.assertIn("customer_email", response.data["results"][0])

    def test_directory_shows_average_rating_and_count(self):
        self.make_review(rating=4)
        bare_user = User.objects.create_user(email="bare@example.com", password=PASSWORD, role="installer")
        InstallerProfile.objects.create(
            user=bare_user, company_name="No Reviews Ltd", state="Oyo", city="Ibadan",
            verification_status="approved",
        )
        results = {r["company_name"]: r for r in self.client.get("/api/installers/").data["results"]}
        self.assertEqual(results["Alpha Solar"]["average_rating"], 4.0)
        self.assertEqual(results["Alpha Solar"]["review_count"], 1)
        self.assertIsNone(results["No Reviews Ltd"]["average_rating"])
        self.assertEqual(results["No Reviews Ltd"]["review_count"], 0)
