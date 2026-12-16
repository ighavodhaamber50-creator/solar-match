from django.urls import path

from .views import (
    AcceptQuotationView,
    CancelRequestView,
    WithdrawQuotationView,
    CustomerRequestDetailView,
    CustomerRequestListCreateView,
    InstallerInboxView,
    MyQuotationsView,
    SubmitQuotationView,
)

urlpatterns = [
    path("requests/", CustomerRequestListCreateView.as_view(), name="request-list"),
    path("requests/<int:pk>/", CustomerRequestDetailView.as_view(), name="request-detail"),
    path("requests/<int:pk>/cancel/", CancelRequestView.as_view(), name="request-cancel"),
    path("<int:pk>/accept/", AcceptQuotationView.as_view(), name="quotation-accept"),
    path("<int:pk>/withdraw/", WithdrawQuotationView.as_view(), name="quotation-withdraw"),
    path("inbox/", InstallerInboxView.as_view(), name="inbox"),
    path("inbox/<int:pk>/quote/", SubmitQuotationView.as_view(), name="quote-submit"),
    path("mine/", MyQuotationsView.as_view(), name="my-quotations"),
]
