from django.conf import settings
from django.db import models


class Assessment(models.Model):
    class PropertyType(models.TextChoices):
        RESIDENTIAL = "residential", "Residential"
        COMMERCIAL = "commercial", "Commercial"

    class Objective(models.TextChoices):
        BACKUP_POWER = "backup_power", "Backup power during outages"
        REDUCE_BILLS = "reduce_bills", "Reduce electricity bills"
        OFF_GRID = "off_grid", "Go fully off-grid"

    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="assessments"
    )
    property_type = models.CharField(max_length=20, choices=PropertyType.choices)
    objective = models.CharField(max_length=20, choices=Objective.choices)
    state = models.CharField(max_length=100)
    city = models.CharField(max_length=100)
    budget = models.PositiveIntegerField(null=True, blank=True, help_text="Whole naira")
    appliances = models.JSONField()

    daily_energy_wh = models.PositiveIntegerField()
    peak_load_w = models.PositiveIntegerField()
    recommended_inverter_va = models.PositiveIntegerField()
    recommended_battery_wh = models.PositiveIntegerField()
    recommended_array_wp = models.PositiveIntegerField()
    recommended_panels = models.PositiveIntegerField()
    assumptions = models.JSONField()

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Assessment {self.pk} for {self.customer} ({self.objective})"
