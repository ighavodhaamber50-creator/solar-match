from django.conf import settings
from django.db import models


class ActivityEvent(models.Model):
    event_type = models.CharField(max_length=50, db_index=True)
    summary = models.CharField(max_length=255)
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="activity_events",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return f"[{self.event_type}] {self.summary}"
