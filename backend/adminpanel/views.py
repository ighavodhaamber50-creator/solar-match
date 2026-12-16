from django.contrib.auth import get_user_model
from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from assessments.models import Assessment
from installers.models import InstallerProfile
from installers.permissions import IsAdminRole
from quotations.models import Quotation, QuotationRequest
from reports.models import Report
from reviews.models import Review

from .models import ActivityEvent
from .serializers import ActiveSerializer, ActivityEventSerializer, AdminUserSerializer

User = get_user_model()


class StandardPagination(PageNumberPagination):
    page_size = 20


class AdminUserListView(generics.ListAPIView):
    permission_classes = [IsAdminRole]
    pagination_class = StandardPagination
    serializer_class = AdminUserSerializer

    def get_queryset(self):
        queryset = User.objects.order_by("-date_joined", "id")
        params = self.request.query_params
        if params.get("role"):
            queryset = queryset.filter(role=params["role"])
        active = params.get("is_active", "").lower()
        if active in ("true", "false"):
            queryset = queryset.filter(is_active=(active == "true"))
        if params.get("q"):
            term = params["q"]
            queryset = queryset.filter(
                Q(email__icontains=term) | Q(first_name__icontains=term) | Q(last_name__icontains=term)
            )
        return queryset


class SetUserActiveView(APIView):
    permission_classes = [IsAdminRole]

    def post(self, request, pk):
        target = get_object_or_404(User, pk=pk)
        data = ActiveSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        if target.pk == request.user.pk:
            return Response(
                {"detail": "You cannot change your own account here."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if target.role == User.Role.ADMIN:
            return Response(
                {"detail": "Administrator accounts cannot be changed here."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        target.is_active = data.validated_data["is_active"]
        target.save(update_fields=["is_active"])
        return Response(AdminUserSerializer(target).data)


def counts(model, field, values):
    rows = model.objects.order_by().values(field).annotate(n=Count("pk"))
    found = {row[field]: row["n"] for row in rows}
    return {value: found.get(value, 0) for value in values}


class StatsView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        return Response(
            {
                "users": {
                    "total": User.objects.count(),
                    "active": User.objects.filter(is_active=True).count(),
                    "by_role": counts(User, "role", User.Role.values),
                },
                "installers": counts(
                    InstallerProfile, "verification_status",
                    InstallerProfile.VerificationStatus.values,
                ),
                "quotation_requests": counts(QuotationRequest, "status", QuotationRequest.Status.values),
                "quotations": counts(Quotation, "status", Quotation.Status.values),
                "reviews": counts(Review, "status", Review.Status.values),
                "reports": {"open": Report.objects.filter(status=Report.Status.OPEN).count()},
                "assessments": {"total": Assessment.objects.count()},
            }
        )


class VerifyUserEmailView(APIView):
    permission_classes = [IsAdminRole]

    def post(self, request, pk):
        target = get_object_or_404(User, pk=pk)
        if not target.email_verified:
            target.email_verified = True
            target.save(update_fields=["email_verified"])
        return Response(AdminUserSerializer(target).data)


class ActivityFeedView(generics.ListAPIView):
    permission_classes = [IsAdminRole]
    pagination_class = StandardPagination
    serializer_class = ActivityEventSerializer

    def get_queryset(self):
        qs = ActivityEvent.objects.select_related("actor")
        event_type = self.request.query_params.get("event_type")
        if event_type:
            qs = qs.filter(event_type=event_type)
        return qs
