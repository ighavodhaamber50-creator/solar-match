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


class InstallerService(models.Model):
    class Category(models.TextChoices):
        INSTALLATION = "installation", "System installation"
        BATTERY_INVERTER = "battery_inverter", "Batteries and inverters"
        MAINTENANCE = "maintenance", "Maintenance"
        REPAIR = "repair", "Repairs"
        CONSULTATION = "consultation", "Consultation and design"

    installer = models.ForeignKey(InstallerProfile, on_delete=models.CASCADE, related_name="services")
    name = models.CharField(max_length=120)
    category = models.CharField(max_length=20, choices=Category.choices)
    description = models.TextField(blank=True)
    starting_price = models.PositiveIntegerField(null=True, blank=True, help_text="Whole naira")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name", "id"]
        constraints = [
            models.UniqueConstraint(fields=["installer", "name"], name="unique_service_name_per_installer")
        ]

    def __str__(self):
        return f"{self.name} ({self.installer})"


class InstallerDocument(models.Model):
    class DocType(models.TextChoices):
        CAC_CERTIFICATE = "cac_certificate", "CAC certificate"
        CERTIFICATION = "certification", "Certification"
        TAX_CLEARANCE = "tax_clearance", "Tax clearance"
        OTHER = "other", "Other"

    installer = models.ForeignKey(
        InstallerProfile, on_delete=models.CASCADE, related_name="documents"
    )
    doc_type = models.CharField(max_length=30, choices=DocType.choices)
    file_data = models.BinaryField()
    content_type = models.CharField(max_length=50)
    file_size = models.PositiveIntegerField()
    original_name = models.CharField(max_length=255)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-uploaded_at", "-id"]

    def __str__(self):
        return f"{self.original_name} ({self.doc_type})"
