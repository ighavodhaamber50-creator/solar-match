from django.db.models import Q
from rest_framework import generics
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from installers.permissions import IsAdminRole

from .models import Article
from .serializers import AdminArticleSerializer, ArticleDetailSerializer, ArticleListSerializer


class StandardPagination(PageNumberPagination):
    page_size = 12


class CategoryListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        return Response([{"value": value, "label": label} for value, label in Article.Category.choices])


class PublicArticleListView(generics.ListAPIView):
    serializer_class = ArticleListSerializer
    permission_classes = [AllowAny]
    pagination_class = StandardPagination

    def get_queryset(self):
        queryset = Article.objects.filter(published=True).order_by("-published_at", "id")
        params = self.request.query_params
        if params.get("category"):
            queryset = queryset.filter(category=params["category"])
        if params.get("q"):
            term = params["q"]
            queryset = queryset.filter(
                Q(title__icontains=term) | Q(summary__icontains=term) | Q(body__icontains=term)
            )
        return queryset


class PublicArticleDetailView(generics.RetrieveAPIView):
    serializer_class = ArticleDetailSerializer
    permission_classes = [AllowAny]
    lookup_field = "slug"
    queryset = Article.objects.filter(published=True)


class AdminArticleListCreateView(generics.ListCreateAPIView):
    serializer_class = AdminArticleSerializer
    permission_classes = [IsAdminRole]
    pagination_class = StandardPagination

    def get_queryset(self):
        queryset = Article.objects.select_related("author").order_by("-created_at", "id")
        published = self.request.query_params.get("published", "").lower()
        if published in ("true", "false"):
            queryset = queryset.filter(published=(published == "true"))
        return queryset

    def perform_create(self, serializer):
        serializer.save(author=self.request.user)


class AdminArticleDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = AdminArticleSerializer
    permission_classes = [IsAdminRole]
    queryset = Article.objects.select_related("author")
