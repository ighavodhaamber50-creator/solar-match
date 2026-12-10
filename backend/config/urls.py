from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/", include("accounts.urls")),
    path("api/installers/", include("installers.urls")),
    path("api/quotations/", include("quotations.urls")),
    path("api/reviews/", include("reviews.urls")),
    path("api/assessments/", include("assessments.urls")),
    path("api/reports/", include("reports.urls")),
    path("api/admin-panel/", include("adminpanel.urls")),
]
