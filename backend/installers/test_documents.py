from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from .models import InstallerDocument, InstallerProfile

User = get_user_model()

VALID_PDF = b"%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF"
VALID_PNG = b"\x89PNG\r\n\x1a\n" + (b"0" * 32)
VALID_JPEG = b"\xff\xd8\xff\xe0" + (b"0" * 32)


class InstallerDocumentTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.installer_user = User.objects.create_user(
            email="inst1@example.com", password="StrongPassword123!", role="installer", email_verified=True
        )
        self.other_installer_user = User.objects.create_user(
            email="inst2@example.com", password="StrongPassword123!", role="installer", email_verified=True
        )
        self.customer_user = User.objects.create_user(
            email="cust1@example.com", password="StrongPassword123!", role="customer", email_verified=True
        )
        self.admin_user = User.objects.create_user(
            email="admin1@example.com", password="StrongPassword123!", role="admin", email_verified=True
        )
        self.profile = InstallerProfile.objects.create(
            user=self.installer_user, company_name="SunGrid Ltd", state="Lagos", city="Ikeja"
        )
        self.other_profile = InstallerProfile.objects.create(
            user=self.other_installer_user, company_name="OtherGrid Ltd", state="Oyo", city="Ibadan"
        )

    def _auth(self, user):
        self.client.force_authenticate(user=user)

    def test_upload_list_and_delete_own_document(self):
        self._auth(self.installer_user)
        f = SimpleUploadedFile("cac.pdf", VALID_PDF, content_type="application/pdf")
        res = self.client.post(
            "/api/installers/me/documents/",
            {"doc_type": "cac_certificate", "file": f},
            format="multipart",
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        doc_id = res.data["id"]
        self.assertEqual(res.data["doc_type"], "cac_certificate")
        self.assertEqual(res.data["content_type"], "application/pdf")
        self.assertEqual(res.data["file_size"], len(VALID_PDF))
        self.assertNotIn("file_data", res.data)

        list_res = self.client.get("/api/installers/me/documents/")
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(list_res.data), 1)

        del_res = self.client.delete(f"/api/installers/me/documents/{doc_id}/")
        self.assertEqual(del_res.status_code, status.HTTP_204_NO_CONTENT)
        self.assertEqual(InstallerDocument.objects.count(), 0)

    def test_reject_fake_pdf_by_magic_bytes(self):
        self._auth(self.installer_user)
        fake = SimpleUploadedFile("fake.pdf", b"MZ-not-a-pdf-at-all", content_type="application/pdf")
        res = self.client.post(
            "/api/installers/me/documents/",
            {"doc_type": "cac_certificate", "file": fake},
            format="multipart",
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_reject_file_over_2mb(self):
        self._auth(self.installer_user)
        oversized = b"%PDF-1.4\n" + (b"A" * (2 * 1024 * 1024))
        f = SimpleUploadedFile("big.pdf", oversized, content_type="application/pdf")
        res = self.client.post(
            "/api/installers/me/documents/",
            {"doc_type": "tax_clearance", "file": f},
            format="multipart",
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_max_5_documents_per_installer(self):
        self._auth(self.installer_user)
        samples = [
            ("1.pdf", VALID_PDF, "application/pdf"),
            ("2.png", VALID_PNG, "image/png"),
            ("3.jpg", VALID_JPEG, "image/jpeg"),
            ("4.pdf", VALID_PDF, "application/pdf"),
            ("5.png", VALID_PNG, "image/png"),
        ]
        for name, content, ctype in samples:
            r = self.client.post(
                "/api/installers/me/documents/",
                {"doc_type": "certification", "file": SimpleUploadedFile(name, content, content_type=ctype)},
                format="multipart",
            )
            self.assertEqual(r.status_code, status.HTTP_201_CREATED)

        sixth = self.client.post(
            "/api/installers/me/documents/",
            {"doc_type": "other", "file": SimpleUploadedFile("6.pdf", VALID_PDF, content_type="application/pdf")},
            format="multipart",
        )
        self.assertEqual(sixth.status_code, status.HTTP_400_BAD_REQUEST)

    def test_permissions_and_cross_user_isolation(self):
        self._auth(self.installer_user)
        doc = InstallerDocument.objects.create(
            installer=self.profile,
            doc_type="cac_certificate",
            file_data=VALID_PDF,
            content_type="application/pdf",
            file_size=len(VALID_PDF),
            original_name="cac.pdf",
        )

        # Customer forbidden
        self._auth(self.customer_user)
        self.assertEqual(self.client.get("/api/installers/me/documents/").status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(
            self.client.get(f"/api/installers/admin/{self.profile.id}/documents/").status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.get(f"/api/installers/admin/documents/{doc.id}/download/").status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Another installer cannot delete doc
        self._auth(self.other_installer_user)
        self.assertEqual(self.client.delete(f"/api/installers/me/documents/{doc.id}/").status_code, status.HTTP_404_NOT_FOUND)

    def test_admin_list_and_download_document(self):
        doc = InstallerDocument.objects.create(
            installer=self.profile,
            doc_type="cac_certificate",
            file_data=VALID_PDF,
            content_type="application/pdf",
            file_size=len(VALID_PDF),
            original_name="cac_cert.pdf",
        )
        self._auth(self.admin_user)
        res = self.client.get(f"/api/installers/admin/{self.profile.id}/documents/")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res.data), 1)
        self.assertEqual(res.data[0]["id"], doc.id)

        dl = self.client.get(f"/api/installers/admin/documents/{doc.id}/download/")
        self.assertEqual(dl.status_code, status.HTTP_200_OK)
        self.assertEqual(dl["Content-Type"], "application/pdf")
        self.assertIn("cac_cert.pdf", dl["Content-Disposition"])
        self.assertEqual(b"".join(dl.streaming_content) if hasattr(dl, "streaming_content") else dl.content, VALID_PDF)
