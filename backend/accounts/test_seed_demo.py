from django.core.management import call_command
from django.test import TestCase

from installers.models import InstallerProfile
from learning.models import Article


class SeedDemoCommandTests(TestCase):
    def test_seed_demo_is_idempotent_when_run_twice(self):
        call_command("seed_demo")
        first_articles = Article.objects.count()
        first_installers = InstallerProfile.objects.count()
        self.assertGreaterEqual(first_articles, 6)
        self.assertGreaterEqual(first_installers, 6)

        call_command("seed_demo")
        self.assertEqual(Article.objects.count(), first_articles)
        self.assertEqual(InstallerProfile.objects.count(), first_installers)
