from django.contrib import admin

from .models import InstallerProfile


@admin.register(InstallerProfile)
class InstallerProfileAdmin(admin.ModelAdmin):
    list_display = ("company_name", "state", "city", "verification_status", "created_at")
    list_filter = ("verification_status", "state")
    search_fields = ("company_name", "user__email")


from .models import InstallerService  # noqa: E402


@admin.register(InstallerService)
class InstallerServiceAdmin(admin.ModelAdmin):
    list_display = ("name", "installer", "category", "starting_price")
    list_filter = ("category",)
    search_fields = ("name", "installer__company_name")
