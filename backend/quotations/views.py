from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Quotation, QuotationRequest
from .permissions import IsApprovedInstaller, IsCustomer
from .serializers import (
    InboxRequestSerializer,
    QuotationRequestCreateSerializer,
    QuotationRequestSerializer,
    QuotationSerializer,
)


class StandardPagination(PageNumberPagination):
    page_size = 20


def customer_requests(user):
    return QuotationRequest.objects.filter(customer=user).prefetch_related(
        "installers", "quotations__installer"
    )


class CustomerRequestListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsCustomer]
    pagination_class = StandardPagination
    serializer_class = QuotationRequestSerializer

    def get_queryset(self):
        return customer_requests(self.request.user)

    def create(self, request, *args, **kwargs):
        serializer = QuotationRequestCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        instance = serializer.save(customer=request.user)
        return Response(QuotationRequestSerializer(instance).data, status=status.HTTP_201_CREATED)


class CustomerRequestDetailView(generics.RetrieveAPIView):
    permission_classes = [IsCustomer]
    serializer_class = QuotationRequestSerializer

    def get_queryset(self):
        return customer_requests(self.request.user)


class AcceptQuotationView(APIView):
    permission_classes = [IsCustomer]

    def post(self, request, pk):
        with transaction.atomic():
            quotation = get_object_or_404(
                Quotation, pk=pk, quotation_request__customer=request.user
            )
            quotation_request = QuotationRequest.objects.select_for_update().get(
                pk=quotation.quotation_request_id
            )
            quotation.refresh_from_db()
            if (
                quotation_request.status != QuotationRequest.Status.OPEN
                or quotation.status != Quotation.Status.SUBMITTED
            ):
                return Response(
                    {"detail": "This request has already been decided."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if quotation.valid_until < timezone.localdate():
                return Response(
                    {"detail": "This quotation has expired."}, status=status.HTTP_400_BAD_REQUEST
                )
            quotation.status = Quotation.Status.ACCEPTED
            quotation.save(update_fields=["status"])
            quotation_request.quotations.exclude(pk=quotation.pk).filter(
                status=Quotation.Status.SUBMITTED
            ).update(status=Quotation.Status.REJECTED)
            quotation_request.status = QuotationRequest.Status.ACCEPTED
            quotation_request.save(update_fields=["status", "updated_at"])
        return Response(QuotationRequestSerializer(quotation_request).data)


class InstallerInboxView(generics.ListAPIView):
    permission_classes = [IsApprovedInstaller]
    pagination_class = StandardPagination
    serializer_class = InboxRequestSerializer

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context["profile"] = self.request.user.installer_profile
        return context

    def get_queryset(self):
        queryset = QuotationRequest.objects.filter(
            installers=self.request.user.installer_profile
        ).select_related("customer")
        status_filter = self.request.query_params.get("status")
        if status_filter:
            queryset = queryset.filter(status=status_filter)
        return queryset


class SubmitQuotationView(APIView):
    permission_classes = [IsApprovedInstaller]

    def post(self, request, pk):
        profile = request.user.installer_profile
        quotation_request = get_object_or_404(QuotationRequest, pk=pk, installers=profile)
        if quotation_request.status != QuotationRequest.Status.OPEN:
            return Response(
                {"detail": "This request is no longer open."}, status=status.HTTP_400_BAD_REQUEST
            )
        if Quotation.objects.filter(quotation_request=quotation_request, installer=profile).exists():
            return Response(
                {"detail": "You have already quoted on this request."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        serializer = QuotationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(quotation_request=quotation_request, installer=profile)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class MyQuotationsView(generics.ListAPIView):
    permission_classes = [IsApprovedInstaller]
    pagination_class = StandardPagination
    serializer_class = QuotationSerializer

    def get_queryset(self):
        return (
            Quotation.objects.filter(installer=self.request.user.installer_profile)
            .select_related("installer")
            .order_by("-created_at")
        )


class CancelRequestView(APIView):
    permission_classes = [IsCustomer]

    def post(self, request, pk):
        with transaction.atomic():
            quotation_request = get_object_or_404(
                QuotationRequest.objects.select_for_update(), pk=pk, customer=request.user
            )
            if quotation_request.status != QuotationRequest.Status.OPEN:
                return Response(
                    {"detail": "Only open quotation requests can be cancelled."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            quotation_request.quotations.filter(status=Quotation.Status.SUBMITTED).update(
                status=Quotation.Status.REJECTED
            )
            quotation_request.status = QuotationRequest.Status.CANCELLED
            quotation_request.save(update_fields=["status", "updated_at"])
        return Response(QuotationRequestSerializer(quotation_request).data)


class WithdrawQuotationView(APIView):
    permission_classes = [IsApprovedInstaller]

    def post(self, request, pk):
        with transaction.atomic():
            quotation = get_object_or_404(
                Quotation.objects.select_related("quotation_request"),
                pk=pk,
                installer=request.user.installer_profile,
            )
            if (
                quotation.status != Quotation.Status.SUBMITTED
                or quotation.quotation_request.status != QuotationRequest.Status.OPEN
            ):
                return Response(
                    {"detail": "Only submitted quotations on open requests can be withdrawn."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            quotation.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
