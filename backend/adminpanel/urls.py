from django.urls import path

from .views import ActivityFeedView, AdminUserListView, SetUserActiveView, StatsView, VerifyUserEmailView

urlpatterns = [
    path("users/", AdminUserListView.as_view(), name="admin-user-list"),
    path("users/<int:pk>/active/", SetUserActiveView.as_view(), name="admin-user-active"),
    path("users/<int:pk>/verify-email/", VerifyUserEmailView.as_view(), name="admin-user-verify-email"),
    path("stats/", StatsView.as_view(), name="admin-stats"),
    path("activity/", ActivityFeedView.as_view(), name="admin-activity"),
]
