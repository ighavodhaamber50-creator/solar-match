from django.db.models import Avg, Count, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import InstallerProfile, InstallerService
from .permissions import IsAdminRole, IsInstaller
from .serializers import (
    AdminInstallerSerializer,
    InstallerProfileSerializer,
    PublicInstallerSerializer,
    ServiceSerializer,
    VerificationDecisionSerializer,
)

Status = InstallerProfile.VerificationStatus
MAX_SERVICES = 20


def approved_with_ratings():
    visible = Q(reviews__status="visible")
    return (
        InstallerProfile.objects.filter(verification_status=Status.APPROVED)
        .annotate(
            average_rating=Avg("reviews__rating", filter=visible),
            review_count=Count("reviews", filter=visible),
        )
        .prefetch_related("services")
        .order_by("-created_at", "id")
    )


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


class MyServicesView(APIView):
    permission_classes = [IsInstaller]

    def get(self, request):
        profile = get_object_or_404(InstallerProfile, user=request.user)
        return Response(ServiceSerializer(profile.services.all(), many=True).data)

    def post(self, request):
        profile = get_object_or_404(InstallerProfile, user=request.user)
        if profile.services.count() >= MAX_SERVICES:
            return Response(
                {"detail": f"You can list at most {MAX_SERVICES} services."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        serializer = ServiceSerializer(data=request.data, context={"installer": profile})
        serializer.is_valid(raise_exception=True)
        serializer.save(installer=profile)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class MyServiceDetailView(APIView):
    permission_classes = [IsInstaller]

    def get_service(self, request, pk):
        return get_object_or_404(InstallerService, pk=pk, installer__user=request.user)

    def patch(self, request, pk):
        service = self.get_service(request, pk)
        serializer = ServiceSerializer(
            service, data=request.data, partial=True, context={"installer": service.installer}
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def delete(self, request, pk):
        self.get_service(request, pk).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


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
        if params.get("service"):
            offering = InstallerService.objects.filter(category=params["service"]).values("installer_id")
            queryset = queryset.filter(pk__in=offering)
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
        queryset = InstallerProfile.objects.select_related("user").prefetch_related("services")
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
