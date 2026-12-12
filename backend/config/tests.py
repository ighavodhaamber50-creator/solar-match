from django.test import SimpleTestCase

from .dburl import parse_database_url


class DatabaseUrlTests(SimpleTestCase):
    def test_parses_a_neon_style_url(self):
        config = parse_database_url(
            "postgresql://app_user:p%40ss%2Fw0rd@ep-cool-123.eu-central-1.aws.neon.tech/neondb?sslmode=require"
        )
        self.assertEqual(config["ENGINE"], "django.db.backends.postgresql")
        self.assertEqual(config["NAME"], "neondb")
        self.assertEqual(config["USER"], "app_user")
        self.assertEqual(config["PASSWORD"], "p@ss/w0rd")
        self.assertEqual(config["HOST"], "ep-cool-123.eu-central-1.aws.neon.tech")
        self.assertEqual(config["PORT"], "5432")
        self.assertEqual(config["OPTIONS"], {"sslmode": "require"})

    def test_explicit_port_and_no_options(self):
        config = parse_database_url("postgres://u:p@localhost:5433/solar")
        self.assertEqual(config["PORT"], "5433")
        self.assertNotIn("OPTIONS", config)

    def test_rejects_other_database_types(self):
        with self.assertRaises(ValueError):
            parse_database_url("mysql://u:p@localhost/solar")


class HealthCheckTests(SimpleTestCase):
    def test_health_check_is_public_and_needs_no_database(self):
        response = self.client.get("/healthz/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok"})
