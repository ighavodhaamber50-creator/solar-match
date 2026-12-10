from django.contrib import admin

from .models import Assessment


@admin.register(Assessment)
class AssessmentAdmin(admin.ModelAdmin):
    list_display = ("id", "customer", "objective", "daily_energy_wh", "recommended_inverter_va", "created_at")
    list_filter = ("objective", "property_type")
    search_fields = ("customer__email",)
