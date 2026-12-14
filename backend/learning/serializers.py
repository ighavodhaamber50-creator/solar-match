from django.utils import timezone
from django.utils.text import slugify
from rest_framework import serializers

from .models import Article

RESERVED_SLUGS = {"admin", "categories"}


class ArticleListSerializer(serializers.ModelSerializer):
    category_label = serializers.CharField(source="get_category_display", read_only=True)

    class Meta:
        model = Article
        fields = ("id", "title", "slug", "category", "category_label", "summary", "published_at")


class ArticleDetailSerializer(ArticleListSerializer):
    class Meta(ArticleListSerializer.Meta):
        fields = ArticleListSerializer.Meta.fields + ("body",)


class AdminArticleSerializer(serializers.ModelSerializer):
    author_email = serializers.SerializerMethodField()

    class Meta:
        model = Article
        fields = (
            "id", "title", "slug", "category", "summary", "body", "published",
            "published_at", "author_email", "created_at", "updated_at",
        )
        read_only_fields = ("id", "published_at", "created_at", "updated_at")
        extra_kwargs = {"slug": {"required": False}}

    def get_author_email(self, obj):
        return obj.author.email if obj.author else None

    def validate_slug(self, value):
        if value in RESERVED_SLUGS:
            raise serializers.ValidationError("This web address is reserved. Choose another slug.")
        return value

    def validate(self, attrs):
        if self.instance is None and not attrs.get("slug"):
            base = slugify(attrs.get("title", ""))[:200] or "article"
            slug, counter = base, 2
            while slug in RESERVED_SLUGS or Article.objects.filter(slug=slug).exists():
                slug = f"{base}-{counter}"
                counter += 1
            attrs["slug"] = slug
        return attrs

    def create(self, validated_data):
        if validated_data.get("published"):
            validated_data["published_at"] = timezone.now()
        return super().create(validated_data)

    def update(self, instance, validated_data):
        if validated_data.get("published") and instance.published_at is None:
            validated_data["published_at"] = timezone.now()
        return super().update(instance, validated_data)
