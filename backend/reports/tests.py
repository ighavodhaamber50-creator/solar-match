from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from .models import Report

User = get_user_model()
PASSWORD = "Zx9!kLm2#qPw"


class ReportApiTests(APITestCase):
    def setUp(self):
        self.customer = User.objects.create_user(email="cust@example.com", password=PASSWORD, role="customer")
        self.installer = User.objects.create_user(email="inst@example.com", password=PASSWORD, role="installer")
        self.other = User.objects.create_user(email="other@example.com", password=PASSWORD, role="customer")
        self.admin = User.objects.create_user(email="admin@example.com", password=PASSWORD, role="admin")

    def payload(self, user=None, **overrides):
        data = {
            "reported_user_id": (user or self.installer).id,
            "reason": "fraud",
            "details": "Took a deposit and vanished",
        }
        data.update(overrides)
        return data

    def make_report(self, reporter=None, reported=None, status="open"):
        return Report.objects.create(
            reporter=reporter or self.customer, reported_user=reported or self.installer,
            reason="spam", status=status,
        )

    def test_user_can_report_another_user(self):
        self.client.force_authenticate(self.customer)
        response = self.client.post("/api/reports/", self.payload(), format="json")
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["status"], "open")
        self.assertEqual(Report.objects.get().reporter, self.customer)

    def test_cannot_report_yourself(self):
        self.client.force_authenticate(self.customer)
        response = self.client.post("/api/reports/", self.payload(user=self.customer), format="json")
        self.assertEqual(response.status_code, 400)
        self.assertEqual(Report.objects.count(), 0)

    def test_cannot_report_unknown_user(self):
        self.client.force_authenticate(self.customer)
        response = self.client.post("/api/reports/", self.payload(reported_user_id=99999), format="json")
        self.assertEqual(response.status_code, 400)

    def test_anonymous_cannot_report(self):
        self.assertEqual(self.client.post("/api/reports/", self.payload(), format="json").status_code, 401)

    def test_duplicate_open_report_blocked_but_allowed_after_resolution(self):
        self.client.force_authenticate(self.customer)
        self.assertEqual(self.client.post("/api/reports/", self.payload(), format="json").status_code, 201)
        self.assertEqual(self.client.post("/api/reports/", self.payload(), format="json").status_code, 400)
        Report.objects.update(status="dismissed")
        self.assertEqual(self.client.post("/api/reports/", self.payload(), format="json").status_code, 201)
        self.assertEqual(Report.objects.count(), 2)

    def test_users_only_see_reports_they_made(self):
        self.make_report()
        self.client.force_authenticate(self.customer)
        self.assertEqual(len(self.client.get("/api/reports/").data["results"]), 1)
        self.client.force_authenticate(self.installer)
        self.assertEqual(len(self.client.get("/api/reports/").data["results"]), 0)

    def test_admin_list_filters_by_status_and_others_are_forbidden(self):
        self.make_report()
        self.make_report(reporter=self.other, status="dismissed")
        self.client.force_authenticate(self.customer)
        self.assertEqual(self.client.get("/api/reports/admin/").status_code, 403)
        self.client.force_authenticate(self.admin)
        response = self.client.get("/api/reports/admin/?status=open")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data["results"]), 1)
        self.assertEqual(response.data["results"][0]["reporter_email"], "cust@example.com")

    def test_admin_resolution_requires_note_and_works_once(self):
        report = self.make_report()
        url = f"/api/reports/admin/{report.id}/resolve/"
        self.client.force_authenticate(self.customer)
        self.assertEqual(self.client.post(url, {"status": "dismissed", "note": "x"}, format="json").status_code, 403)
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.post(url, {"status": "dismissed"}, format="json").status_code, 400)
        response = self.client.post(url, {"status": "actioned", "note": "Account suspended"}, format="json")
        self.assertEqual(response.status_code, 200)
        report.refresh_from_db()
        self.assertEqual(report.status, "actioned")
        self.assertEqual(report.resolved_by, self.admin)
        self.assertIsNotNone(report.resolved_at)
        self.assertEqual(self.client.post(url, {"status": "dismissed", "note": "again"}, format="json").status_code, 400)
