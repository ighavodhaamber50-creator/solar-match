from django.conf import settings
from django.db import models


class InstallerProfile(models.Model):
    class VerificationStatus(models.TextChoices):
        PENDING = "pending", "Pending review"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="installer_profile"
    )
    company_name = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    state = models.CharField(max_length=100)
    city = models.CharField(max_length=100)
    years_in_business = models.PositiveSmallIntegerField(null=True, blank=True)
    website = models.URLField(blank=True)
    verification_status = models.CharField(
        max_length=20,
        choices=VerificationStatus.choices,
        default=VerificationStatus.PENDING,
        db_index=True,
    )
    rejection_reason = models.TextField(blank=True)
    verified_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.company_name} ({self.verification_status})"
