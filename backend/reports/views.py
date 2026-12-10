from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from installers.permissions import IsAdminRole

from .models import Report
from .serializers import (
    AdminReportSerializer,
    ReportCreateSerializer,
    ReportSerializer,
    ResolveSerializer,
)


class StandardPagination(PageNumberPagination):
    page_size = 20


class ReportListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAuthenticated]
    pagination_class = StandardPagination
    serializer_class = ReportSerializer

    def get_queryset(self):
        return Report.objects.filter(reporter=self.request.user).select_related("reported_user")

    def create(self, request, *args, **kwargs):
        serializer = ReportCreateSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        report = serializer.save()
        return Response(ReportSerializer(report).data, status=status.HTTP_201_CREATED)


class AdminReportListView(generics.ListAPIView):
    permission_classes = [IsAdminRole]
    pagination_class = StandardPagination
    serializer_class = AdminReportSerializer

    def get_queryset(self):
        queryset = Report.objects.select_related("reporter", "reported_user")
        status_filter = self.request.query_params.get("status")
        if status_filter:
            queryset = queryset.filter(status=status_filter)
        return queryset


class AdminResolveReportView(APIView):
    permission_classes = [IsAdminRole]

    def post(self, request, pk):
        report = get_object_or_404(Report, pk=pk)
        if report.status != Report.Status.OPEN:
            return Response(
                {"detail": "This report has already been resolved."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        decision = ResolveSerializer(data=request.data)
        decision.is_valid(raise_exception=True)
        report.status = decision.validated_data["status"]
        report.resolution_note = decision.validated_data["note"]
        report.resolved_by = request.user
        report.resolved_at = timezone.now()
        report.save()
        return Response(AdminReportSerializer(report).data)
