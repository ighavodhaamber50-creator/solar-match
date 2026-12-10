from django.db.models import Avg, Count, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import InstallerProfile
from .permissions import IsAdminRole, IsInstaller
from .serializers import (
    AdminInstallerSerializer,
    InstallerProfileSerializer,
    PublicInstallerSerializer,
    VerificationDecisionSerializer,
)

Status = InstallerProfile.VerificationStatus


def approved_with_ratings():
    visible = Q(reviews__status="visible")
    return InstallerProfile.objects.filter(verification_status=Status.APPROVED).annotate(
        average_rating=Avg("reviews__rating", filter=visible),
        review_count=Count("reviews", filter=visible),
    ).order_by("-created_at", "id")


class StandardPagination(PageNumberPagination):
    page_size = 20


class MyProfileView(APIView):
    permission_classes = [IsInstaller]

    def get(self, request):
        profile = get_object_or_404(InstallerProfile, user=request.user)
        return Response(InstallerProfileSerializer(profile).data)

    def post(self, request):
        if InstallerProfile.objects.filter(user=request.user).exists():
            return Response({"detail": "You already have a profile."}, status=status.HTTP_400_BAD_REQUEST)
        serializer = InstallerProfileSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(user=request.user)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    def patch(self, request):
        profile = get_object_or_404(InstallerProfile, user=request.user)
        serializer = InstallerProfileSerializer(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        extra = {}
        if profile.verification_status == Status.REJECTED:
            extra = {"verification_status": Status.PENDING, "rejection_reason": "", "verified_at": None}
        serializer.save(**extra)
        return Response(serializer.data)


class PublicInstallerListView(generics.ListAPIView):
    serializer_class = PublicInstallerSerializer
    permission_classes = [AllowAny]
    pagination_class = StandardPagination

    def get_queryset(self):
        queryset = approved_with_ratings()
        params = self.request.query_params
        if params.get("state"):
            queryset = queryset.filter(state__iexact=params["state"])
        if params.get("city"):
            queryset = queryset.filter(city__iexact=params["city"])
        if params.get("q"):
            queryset = queryset.filter(company_name__icontains=params["q"])
        return queryset


class PublicInstallerDetailView(generics.RetrieveAPIView):
    serializer_class = PublicInstallerSerializer
    permission_classes = [AllowAny]
    queryset = approved_with_ratings()


class AdminInstallerListView(generics.ListAPIView):
    serializer_class = AdminInstallerSerializer
    permission_classes = [IsAdminRole]
    pagination_class = StandardPagination

    def get_queryset(self):
        queryset = InstallerProfile.objects.select_related("user")
        status_filter = self.request.query_params.get("status")
        if status_filter:
            queryset = queryset.filter(verification_status=status_filter)
        return queryset


class AdminVerifyView(APIView):
    permission_classes = [IsAdminRole]

    def post(self, request, pk):
        profile = get_object_or_404(InstallerProfile, pk=pk)
        decision = VerificationDecisionSerializer(data=request.data)
        decision.is_valid(raise_exception=True)
        if decision.validated_data["status"] == "approved":
            profile.verification_status = Status.APPROVED
            profile.rejection_reason = ""
            profile.verified_at = timezone.now()
        else:
            profile.verification_status = Status.REJECTED
            profile.rejection_reason = decision.validated_data["reason"].strip()
            profile.verified_at = None
        profile.save()
        return Response(AdminInstallerSerializer(profile).data)
