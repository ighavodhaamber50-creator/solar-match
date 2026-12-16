from pathlib import Path
from django.db.models import Avg, Count, Q
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.views import APIView

from .models import InstallerDocument, InstallerProfile, InstallerService
from .permissions import IsAdminRole, IsInstaller
from .serializers import (
    AdminInstallerSerializer,
    InstallerProfileSerializer,
    PublicInstallerSerializer,
    InstallerDocumentSerializer,
    ServiceSerializer,
    VerificationDecisionSerializer,
)

Status = InstallerProfile.VerificationStatus
from .validators import detect_document_type

MAX_SERVICES = 20
MAX_DOCUMENTS = 5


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


class MyDocumentsView(APIView):
    permission_classes = [IsInstaller]
    parser_classes = [MultiPartParser, FormParser]

    def get(self, request):
        profile = get_object_or_404(InstallerProfile, user=request.user)
        docs = profile.documents.all()
        return Response(InstallerDocumentSerializer(docs, many=True).data)

    def post(self, request):
        profile = get_object_or_404(InstallerProfile, user=request.user)
        if profile.documents.count() >= MAX_DOCUMENTS:
            return Response(
                {"detail": f"You can upload at most {MAX_DOCUMENTS} documents."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        doc_type = request.data.get("doc_type", "")
        valid_types = dict(InstallerDocument.DocType.choices)
        if doc_type not in valid_types:
            return Response(
                {"doc_type": [f"Choose one of: {', '.join(valid_types.keys())}"]},
                status=status.HTTP_400_BAD_REQUEST,
            )

        uploaded = request.FILES.get("file")
        if uploaded is None:
            return Response({"file": ["A file is required."]}, status=status.HTTP_400_BAD_REQUEST)

        raw_bytes = uploaded.read()
        try:
            content_type = detect_document_type(raw_bytes)
        except Exception as exc:
            msg = exc.messages[0] if hasattr(exc, "messages") and exc.messages else str(exc)
            return Response({"file": [msg]}, status=status.HTTP_400_BAD_REQUEST)

        safe_name = Path(uploaded.name or "document").name[:255] or "document"
        doc = InstallerDocument.objects.create(
            installer=profile,
            doc_type=doc_type,
            file_data=raw_bytes,
            content_type=content_type,
            file_size=len(raw_bytes),
            original_name=safe_name,
        )
        return Response(InstallerDocumentSerializer(doc).data, status=status.HTTP_201_CREATED)


class MyDocumentDetailView(APIView):
    permission_classes = [IsInstaller]

    def delete(self, request, pk):
        doc = get_object_or_404(InstallerDocument, pk=pk, installer__user=request.user)
        doc.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class AdminInstallerDocumentsView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request, pk):
        profile = get_object_or_404(InstallerProfile, pk=pk)
        docs = profile.documents.all()
        return Response(InstallerDocumentSerializer(docs, many=True).data)


class AdminDocumentDownloadView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request, doc_id):
        doc = get_object_or_404(InstallerDocument, pk=doc_id)
        response = HttpResponse(bytes(doc.file_data), content_type=doc.content_type)
        safe_filename = doc.original_name.replace('"', "")
        response["Content-Disposition"] = f'attachment; filename="{safe_filename}"'
        response["Content-Length"] = str(doc.file_size)
        return response
