from django.urls import path

from .views import (
    AdminInstallerListView,
    AdminVerifyView,
    MyProfileView,
    PublicInstallerDetailView,
    PublicInstallerListView,
)

urlpatterns = [
    path("", PublicInstallerListView.as_view(), name="installer-list"),
    path("<int:pk>/", PublicInstallerDetailView.as_view(), name="installer-detail"),
    path("me/", MyProfileView.as_view(), name="installer-me"),
    path("admin/", AdminInstallerListView.as_view(), name="installer-admin-list"),
    path("admin/<int:pk>/verify/", AdminVerifyView.as_view(), name="installer-verify"),
]
