from django.contrib import admin

from .models import Quotation, QuotationRequest


@admin.register(QuotationRequest)
class QuotationRequestAdmin(admin.ModelAdmin):
    list_display = ("id", "customer", "state", "city", "status", "created_at")
    list_filter = ("status", "property_type", "state")
    search_fields = ("customer__email", "city")


@admin.register(Quotation)
class QuotationAdmin(admin.ModelAdmin):
    list_display = ("id", "quotation_request", "installer", "amount", "status", "valid_until")
    list_filter = ("status",)
