from django.conf import settings
from django.db import models


class Notification(models.Model):
    class EventType(models.TextChoices):
        NEW_REQUEST = "new_request", "New quotation request"
        NEW_QUOTATION = "new_quotation", "New quotation received"
        QUOTATION_ACCEPTED = "quotation_accepted", "Quotation accepted"
        QUOTATION_REJECTED = "quotation_rejected", "Quotation rejected"
        PROFILE_APPROVED = "profile_approved", "Profile approved"
        PROFILE_REJECTED = "profile_rejected", "Profile rejected"
        NEW_REVIEW = "new_review", "New review received"
        NEW_REPORT = "new_report", "New report submitted"
        NEW_APPLICATION = "new_application", "New installer application"

    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications"
    )
    event_type = models.CharField(max_length=30, choices=EventType.choices, db_index=True)
    title = models.CharField(max_length=200)
    message = models.TextField()
    is_read = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return f"{self.event_type} -> {self.recipient_id} (read={self.is_read})"
