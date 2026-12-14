from django.conf import settings
from django.db import models


class Article(models.Model):
    class Category(models.TextChoices):
        BASICS = "basics", "Solar basics"
        SIZING = "sizing", "Sizing your system"
        COSTS = "costs", "Costs and savings"
        BUYING = "buying", "Choosing an installer"
        MAINTENANCE = "maintenance", "Maintenance and safety"

    title = models.CharField(max_length=200)
    slug = models.SlugField(max_length=220, unique=True)
    category = models.CharField(max_length=20, choices=Category.choices, db_index=True)
    summary = models.CharField(max_length=300)
    body = models.TextField()
    published = models.BooleanField(default=False, db_index=True)
    published_at = models.DateTimeField(null=True, blank=True)
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="articles"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at", "id"]

    def __str__(self):
        return self.title
