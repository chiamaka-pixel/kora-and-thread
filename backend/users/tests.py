from django.test import TestCase
from django.contrib.auth import get_user_model
from django.core import mail
from django.core.cache import cache
from rest_framework.test import APIClient
from rest_framework import status

User = get_user_model()


class UserAuthTestCase(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()
        self.register_url = "/api/auth/register/"
        self.login_url = "/api/auth/login/"

    def test_register_success(self):
        data = {
            "email": "test@example.com",
            "password": "SecurePass123!",
            "first_name": "John",
            "last_name": "Doe",
        }
        response = self.client.post(self.register_url, data, format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIn("id", response.data)
        self.assertEqual(response.data["email"], "test@example.com")

    def test_register_duplicate_email_fails(self):
        User.objects.create_user(email="test@example.com", password="pass1234")
        data = {"email": "test@example.com", "password": "SecurePass123!"}
        response = self.client.post(self.register_url, data, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("email", response.data)

    def test_register_mixed_case_email_normalized(self):
        data = {"email": "Test@Example.COM", "password": "SecurePass123!"}
        response = self.client.post(self.register_url, data, format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        user = User.objects.get(email="test@example.com")
        self.assertEqual(user.email, "test@example.com")

    def test_login_success(self):
        User.objects.create_user(email="test@example.com", password="SecurePass123!")
        data = {"email": "test@example.com", "password": "SecurePass123!"}
        response = self.client.post(self.login_url, data, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("access", response.data)
        self.assertIn("refresh", response.data)

    def test_login_mixed_case_email_works(self):
        User.objects.create_user(email="test@example.com", password="SecurePass123!")
        data = {"email": "TEST@EXAMPLE.COM", "password": "SecurePass123!"}
        response = self.client.post(self.login_url, data, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("access", response.data)

    def test_login_wrong_password_fails(self):
        User.objects.create_user(email="test@example.com", password="SecurePass123!")
        data = {"email": "test@example.com", "password": "WrongPass123!"}
        response = self.client.post(self.login_url, data, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_login_nonexistent_user_fails(self):
        data = {"email": "nonexistent@example.com", "password": "SecurePass123!"}
        response = self.client.post(self.login_url, data, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_me_endpoint_requires_auth(self):
        response = self.client.get("/api/auth/me/")
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_me_endpoint_returns_user(self):
        user = User.objects.create_user(email="test@example.com", password="SecurePass123!")
        self.client.force_authenticate(user=user)
        response = self.client.get("/api/auth/me/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["email"], "test@example.com")


class PasswordResetTestCase(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()
        self.request_url = "/api/auth/password-reset/"
        self.confirm_url = "/api/auth/password-reset-confirm/"
        self.login_url = "/api/auth/login/"
        self.user = User.objects.create_user(
            email="test@example.com", password="SecurePass123!"
        )

    def test_request_sends_email_for_existing_user(self):
        response = self.client.post(self.request_url, {"email": "test@example.com"}, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn("/reset-password", mail.outbox[0].body)

    def test_request_always_200_never_leaks_email_existence(self):
        response = self.client.post(self.request_url, {"email": "ghost@example.com"}, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 0)
        self.assertEqual(
            response.data["detail"],
            "If an account exists with this email, a reset link has been sent.",
        )

    def test_request_case_insensitive_email(self):
        response = self.client.post(self.request_url, {"email": "TEST@EXAMPLE.COM"}, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 1)

    def test_request_invalid_email_rejected(self):
        response = self.client.post(self.request_url, {"email": "not-an-email"}, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_confirm_success_and_login_with_new_password(self):
        response = self.client.post(self.request_url, {"email": "test@example.com"}, format="json")
        body = mail.outbox[0].body
        import re
        uid = re.search(r"uid=([\w-]+)", body).group(1)
        token = re.search(r"token=([\w-]+)", body).group(1)

        response = self.client.post(
            self.confirm_url,
            {"uid": uid, "token": token, "password": "NewSecurePass999!"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password("NewSecurePass999!"))

        login = self.client.post(self.login_url, {"email": "test@example.com", "password": "NewSecurePass999!"}, format="json")
        self.assertEqual(login.status_code, status.HTTP_200_OK)

    def test_confirm_bad_token_rejected(self):
        from django.utils.http import urlsafe_base64_encode
        from django.utils.encoding import force_bytes
        uid = urlsafe_base64_encode(force_bytes(self.user.pk))
        response = self.client.post(
            self.confirm_url,
            {"uid": uid, "token": "bogus-token-123", "password": "NewSecurePass999!"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password("SecurePass123!"))

    def test_confirm_bad_uid_rejected(self):
        response = self.client.post(
            self.confirm_url,
            {"uid": "!!!", "token": "bogus", "password": "NewSecurePass999!"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_confirm_weak_password_rejected(self):
        from django.core.management import call_command
        response = self.client.post(self.request_url, {"email": "test@example.com"}, format="json")
        import re
        body = mail.outbox[0].body
        uid = re.search(r"uid=([\w-]+)", body).group(1)
        token = re.search(r"token=([\w-]+)", body).group(1)
        response = self.client.post(
            self.confirm_url,
            {"uid": uid, "token": token, "password": "123"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("password", response.data)

    def test_confirm_token_not_reusable_after_use(self):
        self.client.post(self.request_url, {"email": "test@example.com"}, format="json")
        import re
        body = mail.outbox[0].body
        uid = re.search(r"uid=([\w-]+)", body).group(1)
        token = re.search(r"token=([\w-]+)", body).group(1)
        self.client.post(
            self.confirm_url,
            {"uid": uid, "token": token, "password": "FirstSecurePass1!"},
            format="json",
        )
        response = self.client.post(
            self.confirm_url,
            {"uid": uid, "token": token, "password": "SecondSecure2!"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)


class AuthThrottleTestCase(TestCase):
    """Scoped throttles on the auth endpoints: per-IP limits and clean 429s."""

    def setUp(self):
        cache.clear()
        self.client = APIClient()

    def test_login_throttled_after_10_per_minute(self):
        User.objects.create_user(email="throttle@test.com", password="pass1234")
        data = {"email": "throttle@test.com", "password": "pass1234"}
        for _ in range(10):
            self.assertNotEqual(
                self.client.post("/api/auth/login/", data, format="json").status_code,
                status.HTTP_429_TOO_MANY_REQUESTS,
            )
        response = self.client.post("/api/auth/login/", data, format="json")
        self.assertEqual(response.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
        self.assertIn("throttled", str(response.data["detail"]).lower())

    def test_register_throttled_after_5_per_hour(self):
        for i in range(6):
            response = self.client.post(
                "/api/auth/register/",
                {"email": f"newuser{i}@test.com", "password": "SecurePass99!"},
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

    def test_register_rate_resets_after_cache_clear(self):
        for i in range(6):
            response = self.client.post(
                "/api/auth/register/",
                {"email": f"resetuser{i}@test.com", "password": "SecurePass99!"},
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
        cache.clear()
        response = self.client.post(
            "/api/auth/register/",
            {"email": "freshuser@test.com", "password": "SecurePass99!"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

    def test_password_reset_request_throttled_after_5_per_hour(self):
        User.objects.create_user(email="pwreset@test.com", password="pass1234")
        for _ in range(6):
            response = self.client.post(
                "/api/auth/password-reset/", {"email": "pwreset@test.com"}, format="json"
            )
        self.assertEqual(response.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
        self.assertIn("throttled", str(response.data["detail"]).lower())

    def test_password_reset_confirm_throttled_after_10_per_hour(self):
        for i in range(11):
            response = self.client.post(
                "/api/auth/password-reset-confirm/",
                {"uid": "invalid", "token": "invalid", "password": "NewSecure99!"},
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

    def test_register_and_login_do_not_share_a_bucket(self):
        for i in range(6):
            self.client.post(
                "/api/auth/register/",
                {"email": f"bucket{i}@test.com", "password": "SecurePass99!"},
                format="json",
            )
        register_response = self.client.post(
            "/api/auth/register/",
            {"email": "overflow@test.com", "password": "SecurePass99!"},
            format="json",
        )
        self.assertEqual(register_response.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
        User.objects.create_user(email="normal@test.com", password="pass1234")
        login_response = self.client.post(
            "/api/auth/login/",
            {"email": "normal@test.com", "password": "pass1234"},
            format="json",
        )
        self.assertEqual(login_response.status_code, status.HTTP_200_OK)