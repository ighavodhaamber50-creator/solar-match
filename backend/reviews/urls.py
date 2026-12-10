from django.urls import path

from .views import (
    AdminModerateView,
    AdminReviewListView,
    CreateReviewView,
    InstallerReviewsView,
)

urlpatterns = [
    path("", CreateReviewView.as_view(), name="review-create"),
    path("installers/<int:pk>/", InstallerReviewsView.as_view(), name="installer-reviews"),
    path("admin/", AdminReviewListView.as_view(), name="review-admin-list"),
    path("admin/<int:pk>/moderate/", AdminModerateView.as_view(), name="review-moderate"),
]
