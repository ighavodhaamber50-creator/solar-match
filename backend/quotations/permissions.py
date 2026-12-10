from rest_framework.permissions import BasePermission


class IsCustomer(BasePermission):
    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.role == "customer")


class IsApprovedInstaller(BasePermission):
    """An installer whose business profile has been verified by an admin."""

    def has_permission(self, request, view):
        user = request.user
        if not (user and user.is_authenticated and user.role == "installer"):
            return False
        profile = getattr(user, "installer_profile", None)
        return profile is not None and profile.verification_status == "approved"
