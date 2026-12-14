from django.urls import path

from .views import (
    AdminInstallerListView,
    AdminVerifyView,
    MyProfileView,
    MyServiceDetailView,
    MyServicesView,
    PublicInstallerDetailView,
    PublicInstallerListView,
)

urlpatterns = [
    path("", PublicInstallerListView.as_view(), name="installer-list"),
    path("<int:pk>/", PublicInstallerDetailView.as_view(), name="installer-detail"),
    path("me/", MyProfileView.as_view(), name="installer-me"),
    path("me/services/", MyServicesView.as_view(), name="installer-services"),
    path("me/services/<int:pk>/", MyServiceDetailView.as_view(), name="installer-service-detail"),
    path("admin/", AdminInstallerListView.as_view(), name="installer-admin-list"),
    path("admin/<int:pk>/verify/", AdminVerifyView.as_view(), name="installer-verify"),
]
