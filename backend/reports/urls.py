from django.urls import path

from .views import AdminReportListView, AdminResolveReportView, ReportListCreateView

urlpatterns = [
    path("", ReportListCreateView.as_view(), name="report-list"),
    path("admin/", AdminReportListView.as_view(), name="report-admin-list"),
    path("admin/<int:pk>/resolve/", AdminResolveReportView.as_view(), name="report-resolve"),
]
