from datetime import timedelta
from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from adminpanel.models import ActivityEvent
from installers.models import InstallerProfile
from quotations.models import Quotation, QuotationRequest
from reports.models import Report
from reviews.models import Review

from .models import Notification

User = get_user_model()


class NotificationAndActivityTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.customer = User.objects.create_user(
            email="cust@example.com", password="StrongPassword123!", role="customer", email_verified=True
        )
        self.inst_user = User.objects.create_user(
            email="inst@example.com", password="StrongPassword123!", role="installer", email_verified=True
        )
        self.admin = User.objects.create_user(
            email="admin@example.com", password="StrongPassword123!", role="admin", email_verified=True
        )
        self.profile = InstallerProfile.objects.create(
            user=self.inst_user,
            company_name="Helios Solar",
            state="Lagos",
            city="Ikeja",
            verification_status=InstallerProfile.VerificationStatus.APPROVED,
        )

    def test_signals_create_notifications_and_activity_events(self):
        # New installer profile -> admin notification + activity
        self.assertTrue(
            Notification.objects.filter(
                recipient=self.admin, event_type=Notification.EventType.NEW_APPLICATION
            ).exists()
        )

        # Customer creates quotation request -> installer notification
        self.client.force_authenticate(user=self.customer)
        req_res = self.client.post(
            "/api/quotations/requests/",
            {
                "property_type": "residential",
                "state": "Lagos",
                "city": "Ikeja",
                "description": "5kVA system",
                "installer_ids": [self.profile.id],
            },
            format="json",
        )
        self.assertEqual(req_res.status_code, status.HTTP_201_CREATED)
        req_id = req_res.data["id"]
        self.assertTrue(
            Notification.objects.filter(
                recipient=self.inst_user, event_type=Notification.EventType.NEW_REQUEST
            ).exists()
        )

        # Installer submits quotation -> customer notification
        self.client.force_authenticate(user=self.inst_user)
        q_res = self.client.post(
            f"/api/quotations/inbox/{req_id}/quote/",
            {
                "amount": 2500000,
                "system_description": "5kVA inverter + 10kWh LiFePO4",
                "estimated_duration_days": 3,
                "valid_until": str(timezone.localdate() + timedelta(days=14)),
            },
            format="json",
        )
        self.assertEqual(q_res.status_code, status.HTTP_201_CREATED)
        q_id = q_res.data["id"]
        self.assertTrue(
            Notification.objects.filter(
                recipient=self.customer, event_type=Notification.EventType.NEW_QUOTATION
            ).exists()
        )

        # Customer accepts quotation -> installer notification
        self.client.force_authenticate(user=self.customer)
        acc_res = self.client.post(f"/api/quotations/{q_id}/accept/")
        self.assertEqual(acc_res.status_code, status.HTTP_200_OK)
        self.assertTrue(
            Notification.objects.filter(
                recipient=self.inst_user, event_type=Notification.EventType.QUOTATION_ACCEPTED
            ).exists()
        )

        # Customer leaves review -> installer notification
        rev_res = self.client.post(
            "/api/reviews/",
            {"quotation_id": q_id, "rating": 5, "comment": "Great work"},
            format="json",
        )
        self.assertEqual(rev_res.status_code, status.HTTP_201_CREATED)
        self.assertTrue(
            Notification.objects.filter(
                recipient=self.inst_user, event_type=Notification.EventType.NEW_REVIEW
            ).exists()
        )

        # Customer reports installer -> admin notification
        rep_res = self.client.post(
            "/api/reports/",
            {"reported_user_id": self.inst_user.id, "reason": "other", "details": "Test report"},
            format="json",
        )
        self.assertEqual(rep_res.status_code, status.HTTP_201_CREATED)
        self.assertTrue(
            Notification.objects.filter(
                recipient=self.admin, event_type=Notification.EventType.NEW_REPORT
            ).exists()
        )

        # Unread count, mark single read, mark all read
        self.client.force_authenticate(user=self.inst_user)
        cnt_res = self.client.get("/api/notifications/unread-count/")
        self.assertEqual(cnt_res.status_code, status.HTTP_200_OK)
        initial_unread = cnt_res.data["unread_count"]
        self.assertGreaterEqual(initial_unread, 3)

        first_notif = Notification.objects.filter(recipient=self.inst_user, is_read=False).first()
        read_res = self.client.post(f"/api/notifications/{first_notif.id}/read/")
        self.assertEqual(read_res.status_code, status.HTTP_200_OK)
        self.assertTrue(read_res.data["is_read"])

        read_all_res = self.client.post("/api/notifications/read-all/")
        self.assertEqual(read_all_res.status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.get("/api/notifications/unread-count/").data["unread_count"], 0)

        # Admin activity feed
        self.client.force_authenticate(user=self.customer)
        self.assertEqual(self.client.get("/api/admin-panel/activity/").status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.admin)
        act_res = self.client.get("/api/admin-panel/activity/")
        self.assertEqual(act_res.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(act_res.data["count"], 4)
        self.assertGreaterEqual(ActivityEvent.objects.count(), 4)
