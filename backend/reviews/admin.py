from django.contrib import admin

from .models import Review


@admin.register(Review)
class ReviewAdmin(admin.ModelAdmin):
    list_display = ("id", "installer", "rating", "status", "created_at")
    list_filter = ("status", "rating")
    search_fields = ("installer__company_name", "customer__email", "comment")
