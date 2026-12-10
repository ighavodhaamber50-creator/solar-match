from django.db.models import Avg, Count
from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from installers.models import InstallerProfile
from installers.permissions import IsAdminRole
from quotations.permissions import IsCustomer

from .models import Review
from .serializers import (
    AdminReviewSerializer,
    ModerationSerializer,
    ReviewCreateSerializer,
    ReviewSerializer,
)


class StandardPagination(PageNumberPagination):
    page_size = 20


class CreateReviewView(APIView):
    permission_classes = [IsCustomer]

    def post(self, request):
        serializer = ReviewCreateSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        review = serializer.save()
        return Response(ReviewSerializer(review).data, status=status.HTTP_201_CREATED)


class InstallerReviewsView(generics.ListAPIView):
    serializer_class = ReviewSerializer
    permission_classes = [AllowAny]
    pagination_class = StandardPagination

    def get_installer(self):
        return get_object_or_404(
            InstallerProfile,
            pk=self.kwargs["pk"],
            verification_status=InstallerProfile.VerificationStatus.APPROVED,
        )

    def get_queryset(self):
        return Review.objects.filter(
            installer=self.get_installer(), status=Review.Status.VISIBLE
        ).select_related("customer")

    def list(self, request, *args, **kwargs):
        response = super().list(request, *args, **kwargs)
        summary = self.get_queryset().aggregate(average=Avg("rating"), count=Count("id"))
        average = summary["average"]
        response.data["average_rating"] = round(float(average), 1) if average is not None else None
        response.data["review_count"] = summary["count"]
        return response


class AdminReviewListView(generics.ListAPIView):
    serializer_class = AdminReviewSerializer
    permission_classes = [IsAdminRole]
    pagination_class = StandardPagination

    def get_queryset(self):
        queryset = Review.objects.select_related("customer", "installer")
        status_filter = self.request.query_params.get("status")
        if status_filter:
            queryset = queryset.filter(status=status_filter)
        return queryset


class AdminModerateView(APIView):
    permission_classes = [IsAdminRole]

    def post(self, request, pk):
        review = get_object_or_404(Review, pk=pk)
        decision = ModerationSerializer(data=request.data)
        decision.is_valid(raise_exception=True)
        review.status = decision.validated_data["status"]
        if review.status == Review.Status.HIDDEN:
            review.moderation_note = decision.validated_data["note"].strip()
        else:
            review.moderation_note = ""
        review.save()
        return Response(AdminReviewSerializer(review).data)
