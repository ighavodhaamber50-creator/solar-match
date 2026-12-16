from datetime import timedelta
from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from installers.models import InstallerProfile
from .models import Quotation, QuotationRequest

User = get_user_model()


class QuotationLifecycleTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.customer = User.objects.create_user(
            email="cust@example.com", password="StrongPassword123!", role="customer", email_verified=True
        )
        self.other_customer = User.objects.create_user(
            email="cust2@example.com", password="StrongPassword123!", role="customer", email_verified=True
        )
        self.inst_user = User.objects.create_user(
            email="inst@example.com", password="StrongPassword123!", role="installer", email_verified=True
        )
        self.profile = InstallerProfile.objects.create(
            user=self.inst_user,
            company_name="SunPeak Ltd",
            state="Lagos",
            city="Lekki",
            verification_status=InstallerProfile.VerificationStatus.APPROVED,
        )
        self.req = QuotationRequest.objects.create(
            customer=self.customer,
            property_type="residential",
            state="Lagos",
            city="Lekki",
            description="Need inverter backup",
        )
        self.req.installers.add(self.profile)

    def test_installer_withdraw_submitted_quotation_and_customer_cancel_request(self):
        # Installer submits quotation
        self.client.force_authenticate(user=self.inst_user)
        q_res = self.client.post(
            f"/api/quotations/inbox/{self.req.id}/quote/",
            {
                "amount": 1800000,
                "system_description": "3.5kVA system",
                "estimated_duration_days": 2,
                "valid_until": str(timezone.localdate() + timedelta(days=7)),
            },
            format="json",
        )
        self.assertEqual(q_res.status_code, status.HTTP_201_CREATED)
        q_id = q_res.data["id"]

        # Installer withdraws quotation
        w_res = self.client.post(f"/api/quotations/{q_id}/withdraw/")
        self.assertEqual(w_res.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Quotation.objects.filter(pk=q_id).exists())

        # Installer re-submits quotation, then customer cancels request
        q_res2 = self.client.post(
            f"/api/quotations/inbox/{self.req.id}/quote/",
            {
                "amount": 1900000,
                "system_description": "3.5kVA system v2",
                "estimated_duration_days": 2,
                "valid_until": str(timezone.localdate() + timedelta(days=7)),
            },
            format="json",
        )
        self.assertEqual(q_res2.status_code, status.HTTP_201_CREATED)
        q2_id = q_res2.data["id"]

        # Other customer cannot cancel
        self.client.force_authenticate(user=self.other_customer)
        self.assertEqual(
            self.client.post(f"/api/quotations/requests/{self.req.id}/cancel/").status_code,
            status.HTTP_404_NOT_FOUND,
        )

        # Owner cancels open request -> quotation rejected, cannot withdraw afterwards
        self.client.force_authenticate(user=self.customer)
        c_res = self.client.post(f"/api/quotations/requests/{self.req.id}/cancel/")
        self.assertEqual(c_res.status_code, status.HTTP_200_OK)
        self.assertEqual(c_res.data["status"], "cancelled")
        self.assertEqual(Quotation.objects.get(pk=q2_id).status, Quotation.Status.REJECTED)

        self.client.force_authenticate(user=self.inst_user)
        self.assertEqual(
            self.client.post(f"/api/quotations/{q2_id}/withdraw/").status_code,
            status.HTTP_400_BAD_REQUEST,
        )
