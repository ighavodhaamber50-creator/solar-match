from django.urls import path

from .views import AdminUserListView, SetUserActiveView, StatsView

urlpatterns = [
    path("users/", AdminUserListView.as_view(), name="admin-user-list"),
    path("users/<int:pk>/active/", SetUserActiveView.as_view(), name="admin-user-active"),
    path("stats/", StatsView.as_view(), name="admin-stats"),
]
