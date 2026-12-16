from django.contrib.auth import get_user_model
from django.db.models.signals import m2m_changed, post_save
from django.dispatch import receiver

from installers.models import InstallerProfile
from quotations.models import Quotation, QuotationRequest
from reports.models import Report
from reviews.models import Review

from .models import Notification

User = get_user_model()


def _notify_admins(event_type, title, message):
    admins = list(User.objects.filter(role=User.Role.ADMIN, is_active=True))
    if admins:
        Notification.objects.bulk_create([
            Notification(recipient=admin, event_type=event_type, title=title, message=message)
            for admin in admins
        ])


def _record_activity(event_type, summary, actor=None):
    try:
        from adminpanel.models import ActivityEvent
        ActivityEvent.objects.create(event_type=event_type, summary=summary, actor=actor)
    except Exception:
        pass


@receiver(m2m_changed, sender=QuotationRequest.installers.through)
def on_request_installers_added(sender, instance, action, pk_set, **kwargs):
    if action != "post_add" or not pk_set:
        return
    profiles = InstallerProfile.objects.filter(pk__in=pk_set).select_related("user")
    notifs = [
        Notification(
            recipient=profile.user,
            event_type=Notification.EventType.NEW_REQUEST,
            title="New quotation request",
            message=f"New {instance.property_type} request in {instance.city}, {instance.state}.",
        )
        for profile in profiles
    ]
    Notification.objects.bulk_create(notifs)
    _record_activity(
        "quotation_request_created",
        f"Customer {instance.customer.email} sent request #{instance.pk} to {len(notifs)} installer(s).",
        actor=instance.customer,
    )


@receiver(post_save, sender=Quotation)
def on_quotation_saved(sender, instance, created, **kwargs):
    if created:
        Notification.objects.create(
            recipient=instance.quotation_request.customer,
            event_type=Notification.EventType.NEW_QUOTATION,
            title="New quotation received",
            message=f"{instance.installer.company_name} quoted NGN {instance.amount:,}.",
        )
        _record_activity(
            "quotation_submitted",
            f"{instance.installer.company_name} submitted quotation #{instance.pk} (NGN {instance.amount:,}).",
            actor=instance.installer.user,
        )
        return

    if instance.status == Quotation.Status.ACCEPTED:
        Notification.objects.create(
            recipient=instance.installer.user,
            event_type=Notification.EventType.QUOTATION_ACCEPTED,
            title="Quotation accepted",
            message=f"Your quotation of NGN {instance.amount:,} was accepted.",
        )
        _record_activity(
            "quotation_accepted",
            f"Quotation #{instance.pk} from {instance.installer.company_name} was accepted.",
            actor=instance.quotation_request.customer,
        )
    elif instance.status == Quotation.Status.REJECTED:
        Notification.objects.create(
            recipient=instance.installer.user,
            event_type=Notification.EventType.QUOTATION_REJECTED,
            title="Quotation not selected",
            message=f"Your quotation of NGN {instance.amount:,} was not selected.",
        )


@receiver(post_save, sender=InstallerProfile)
def on_installer_profile_saved(sender, instance, created, **kwargs):
    if created:
        _notify_admins(
            Notification.EventType.NEW_APPLICATION,
            "New installer application",
            f"{instance.company_name} ({instance.state}) applied for verification.",
        )
        _record_activity(
            "installer_profile_created",
            f"Installer profile '{instance.company_name}' submitted for review.",
            actor=instance.user,
        )
        return

    if instance.verification_status == InstallerProfile.VerificationStatus.APPROVED:
        Notification.objects.create(
            recipient=instance.user,
            event_type=Notification.EventType.PROFILE_APPROVED,
            title="Installer profile approved",
            message=f"{instance.company_name} is now approved in the directory.",
        )
        _record_activity(
            "installer_verified",
            f"Installer '{instance.company_name}' was approved.",
        )
    elif instance.verification_status == InstallerProfile.VerificationStatus.REJECTED:
        Notification.objects.create(
            recipient=instance.user,
            event_type=Notification.EventType.PROFILE_REJECTED,
            title="Installer profile rejected",
            message=f"{instance.company_name} was rejected: {instance.rejection_reason}",
        )
        _record_activity(
            "installer_rejected",
            f"Installer '{instance.company_name}' was rejected.",
        )


@receiver(post_save, sender=Review)
def on_review_created(sender, instance, created, **kwargs):
    if not created:
        return
    Notification.objects.create(
        recipient=instance.installer.user,
        event_type=Notification.EventType.NEW_REVIEW,
        title="New customer review",
        message=f"You received a {instance.rating}/5 review.",
    )
    _record_activity(
        "review_created",
        f"Customer left a {instance.rating}/5 review for {instance.installer.company_name}.",
        actor=instance.customer,
    )


@receiver(post_save, sender=Report)
def on_report_created(sender, instance, created, **kwargs):
    if not created:
        return
    _notify_admins(
        Notification.EventType.NEW_REPORT,
        "New user report",
        f"Report #{instance.pk} ({instance.reason}) filed against {instance.reported_user.email}.",
    )
    _record_activity(
        "report_created",
        f"Report #{instance.pk} ({instance.reason}) filed against {instance.reported_user.email}.",
        actor=instance.reporter,
    )
