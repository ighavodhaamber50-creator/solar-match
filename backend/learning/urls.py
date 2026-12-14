from django.urls import path

from .views import (
    AdminArticleDetailView,
    AdminArticleListCreateView,
    CategoryListView,
    PublicArticleDetailView,
    PublicArticleListView,
)

urlpatterns = [
    path("", PublicArticleListView.as_view(), name="article-list"),
    path("categories/", CategoryListView.as_view(), name="article-categories"),
    path("admin/", AdminArticleListCreateView.as_view(), name="article-admin-list"),
    path("admin/<int:pk>/", AdminArticleDetailView.as_view(), name="article-admin-detail"),
    path("<slug:slug>/", PublicArticleDetailView.as_view(), name="article-detail"),
]
