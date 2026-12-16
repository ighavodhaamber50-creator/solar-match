from django.urls import path

from .views import (
    AdminInstallerListView,
    AdminVerifyView,
    AdminDocumentDownloadView,
    AdminInstallerDocumentsView,
    MyDocumentDetailView,
    MyDocumentsView,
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
    path("me/documents/", MyDocumentsView.as_view(), name="installer-documents"),
    path("me/documents/<int:pk>/", MyDocumentDetailView.as_view(), name="installer-document-detail"),
    path("me/services/", MyServicesView.as_view(), name="installer-services"),
    path("me/services/<int:pk>/", MyServiceDetailView.as_view(), name="installer-service-detail"),
    path("admin/", AdminInstallerListView.as_view(), name="installer-admin-list"),
    path("admin/<int:pk>/verify/", AdminVerifyView.as_view(), name="installer-verify"),
    path("admin/<int:pk>/documents/", AdminInstallerDocumentsView.as_view(), name="installer-admin-documents"),
    path("admin/documents/<int:doc_id>/download/", AdminDocumentDownloadView.as_view(), name="installer-document-download"),
]
