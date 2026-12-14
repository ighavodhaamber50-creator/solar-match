from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework.test import APITestCase

from .models import Article

User = get_user_model()
PASSWORD = "Zx9!kLm2#qPw"


class LearningApiTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user(email="admin@example.com", password=PASSWORD, role="admin")
        self.customer = User.objects.create_user(email="cust@example.com", password=PASSWORD, role="customer")

    def make(self, title, category="basics", published=True, body="Full text about solar.", summary="Short summary."):
        return Article.objects.create(
            title=title, slug=title.lower().replace(" ", "-"), category=category, summary=summary,
            body=body, published=published, published_at=timezone.now() if published else None,
        )

    def payload(self, **overrides):
        data = {
            "title": "How solar works", "category": "basics",
            "summary": "A plain-language introduction.", "body": "Panels turn sunlight into electricity.",
            "published": True,
        }
        data.update(overrides)
        return data

    def test_public_list_shows_only_published_without_body(self):
        self.make("How solar works")
        self.make("Draft idea", published=False)
        response = self.client.get("/api/learning/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual([a["title"] for a in response.data["results"]], ["How solar works"])
        self.assertNotIn("body", response.data["results"][0])

    def test_filter_by_category_and_search(self):
        self.make("How solar works", category="basics")
        self.make("What does solar cost", category="costs", summary="Prices in naira")
        by_category = self.client.get("/api/learning/?category=costs")
        self.assertEqual([a["slug"] for a in by_category.data["results"]], ["what-does-solar-cost"])
        search = self.client.get("/api/learning/?q=naira")
        self.assertEqual(len(search.data["results"]), 1)
        self.assertEqual(search.data["results"][0]["category_label"], "Costs and savings")

    def test_detail_by_slug_includes_body_and_hides_drafts(self):
        self.make("How solar works", body="Panels turn sunlight into electricity.")
        self.make("Draft idea", published=False)
        found = self.client.get("/api/learning/how-solar-works/")
        self.assertEqual(found.status_code, 200)
        self.assertEqual(found.data["body"], "Panels turn sunlight into electricity.")
        self.assertEqual(self.client.get("/api/learning/draft-idea/").status_code, 404)
        self.assertEqual(self.client.get("/api/learning/unknown/").status_code, 404)

    def test_categories_endpoint(self):
        response = self.client.get("/api/learning/categories/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 5)
        self.assertIn({"value": "basics", "label": "Solar basics"}, response.data)

    def test_admin_creates_article_with_generated_slug_and_author(self):
        self.client.force_authenticate(self.admin)
        first = self.client.post("/api/learning/admin/", self.payload(), format="json")
        self.assertEqual(first.status_code, 201)
        self.assertEqual(first.data["slug"], "how-solar-works")
        self.assertEqual(first.data["author_email"], "admin@example.com")
        self.assertIsNotNone(first.data["published_at"])
        second = self.client.post("/api/learning/admin/", self.payload(), format="json")
        self.assertEqual(second.data["slug"], "how-solar-works-2")
        self.assertEqual(self.client.get("/api/learning/how-solar-works/").status_code, 200)

    def test_reserved_slugs_refused(self):
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.post("/api/learning/admin/", self.payload(slug="admin"), format="json").status_code, 400)
        generated = self.client.post("/api/learning/admin/", self.payload(title="Admin", published=False), format="json")
        self.assertEqual(generated.status_code, 201)
        self.assertEqual(generated.data["slug"], "admin-2")

    def test_duplicate_slugs_refused(self):
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.post("/api/learning/admin/", self.payload(slug="my-guide"), format="json").status_code, 201)
        self.assertEqual(self.client.post("/api/learning/admin/", self.payload(slug="my-guide"), format="json").status_code, 400)

    def test_only_admins_can_manage_articles(self):
        article = self.make("How solar works")
        self.assertEqual(self.client.get("/api/learning/admin/").status_code, 401)
        self.client.force_authenticate(self.customer)
        self.assertEqual(self.client.get("/api/learning/admin/").status_code, 403)
        self.assertEqual(self.client.post("/api/learning/admin/", self.payload(), format="json").status_code, 403)
        self.assertEqual(self.client.patch(f"/api/learning/admin/{article.id}/", {"title": "x"}, format="json").status_code, 403)
        self.assertEqual(self.client.delete(f"/api/learning/admin/{article.id}/").status_code, 403)
        self.assertTrue(Article.objects.filter(pk=article.pk).exists())

    def test_admin_publish_and_unpublish(self):
        self.client.force_authenticate(self.admin)
        created = self.client.post("/api/learning/admin/", self.payload(published=False), format="json")
        self.assertIsNone(created.data["published_at"])
        url = f"/api/learning/admin/{created.data['id']}/"
        self.assertEqual(self.client.get("/api/learning/how-solar-works/").status_code, 404)
        published = self.client.patch(url, {"published": True}, format="json")
        self.assertIsNotNone(published.data["published_at"])
        self.assertEqual(self.client.get("/api/learning/how-solar-works/").status_code, 200)
        self.client.patch(url, {"published": False}, format="json")
        self.assertEqual(self.client.get("/api/learning/how-solar-works/").status_code, 404)

    def test_admin_can_edit_and_delete(self):
        article = self.make("How solar works")
        self.client.force_authenticate(self.admin)
        url = f"/api/learning/admin/{article.id}/"
        edited = self.client.patch(url, {"title": "How solar power works", "summary": "Updated."}, format="json")
        self.assertEqual(edited.status_code, 200)
        self.assertEqual(edited.data["title"], "How solar power works")
        self.assertEqual(edited.data["slug"], "how-solar-works")
        self.assertEqual(self.client.delete(url).status_code, 204)
        self.assertEqual(self.client.get(url).status_code, 404)

    def test_admin_list_filters_by_published(self):
        self.make("How solar works")
        self.make("Draft idea", published=False)
        self.client.force_authenticate(self.admin)
        drafts = self.client.get("/api/learning/admin/?published=false")
        self.assertEqual([a["title"] for a in drafts.data["results"]], ["Draft idea"])
        self.assertEqual(len(self.client.get("/api/learning/admin/").data["results"]), 2)

    def test_required_fields_are_validated(self):
        self.client.force_authenticate(self.admin)
        response = self.client.post("/api/learning/admin/", {"title": "Only a title"}, format="json")
        self.assertEqual(response.status_code, 400)
        for field in ("category", "summary", "body"):
            self.assertIn(field, response.data)
