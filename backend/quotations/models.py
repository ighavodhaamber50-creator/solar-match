from django.conf import settings
from django.db import models


class QuotationRequest(models.Model):
    class PropertyType(models.TextChoices):
        RESIDENTIAL = "residential", "Residential"
        COMMERCIAL = "commercial", "Commercial"

    class Status(models.TextChoices):
        OPEN = "open", "Open"
        ACCEPTED = "accepted", "A quotation was accepted"
        CANCELLED = "cancelled", "Cancelled by customer"

    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="quotation_requests"
    )
    installers = models.ManyToManyField(
        "installers.InstallerProfile", related_name="quotation_requests"
    )
    property_type = models.CharField(max_length=20, choices=PropertyType.choices)
    state = models.CharField(max_length=100)
    city = models.CharField(max_length=100)
    description = models.TextField()
    budget_min = models.PositiveIntegerField(null=True, blank=True)
    budget_max = models.PositiveIntegerField(null=True, blank=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.OPEN, db_index=True
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Request {self.pk} by {self.customer} ({self.status})"


class Quotation(models.Model):
    class Status(models.TextChoices):
        SUBMITTED = "submitted", "Submitted"
        ACCEPTED = "accepted", "Accepted"
        REJECTED = "rejected", "Rejected"

    quotation_request = models.ForeignKey(
        QuotationRequest, on_delete=models.CASCADE, related_name="quotations"
    )
    installer = models.ForeignKey(
        "installers.InstallerProfile", on_delete=models.CASCADE, related_name="quotations"
    )
    amount = models.PositiveIntegerField(help_text="Total price in whole naira")
    system_description = models.TextField()
    estimated_duration_days = models.PositiveSmallIntegerField()
    valid_until = models.DateField()
    notes = models.TextField(blank=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.SUBMITTED, db_index=True
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["amount", "created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["quotation_request", "installer"],
                name="one_quotation_per_installer_per_request",
            )
        ]

    def __str__(self):
        return f"Quotation {self.pk}: {self.installer} - NGN {self.amount}"
