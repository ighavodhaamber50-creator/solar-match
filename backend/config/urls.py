from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path


def healthz(request):
    """Used by the hosting platform to check the app is up. Deliberately does not touch the database."""
    return JsonResponse({"status": "ok"})


urlpatterns = [
    path("healthz/", healthz),
    path("admin/", admin.site.urls),
    path("api/auth/", include("accounts.urls")),
    path("api/installers/", include("installers.urls")),
    path("api/quotations/", include("quotations.urls")),
    path("api/reviews/", include("reviews.urls")),
    path("api/assessments/", include("assessments.urls")),
    path("api/reports/", include("reports.urls")),
    path("api/admin-panel/", include("adminpanel.urls")),
    path("api/learning/", include("learning.urls")),
    path("api/notifications/", include("notifications.urls")),
]
