import secrets
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.utils import timezone

from installers.models import InstallerProfile, InstallerService
from learning.models import Article
from quotations.models import Quotation, QuotationRequest
from reviews.models import Review

User = get_user_model()

DEMO_USERS = [
    {
        "email": "demo.customer@solarmatch.ng",
        "first_name": "Tunde",
        "last_name": "Adeyemi",
        "phone_number": "+2348011110001",
        "role": User.Role.CUSTOMER,
    },
    {
        "email": "demo.installer@solarmatch.ng",
        "first_name": "Chidi",
        "last_name": "Okafor",
        "phone_number": "+2348022220002",
        "role": User.Role.INSTALLER,
    },
    {
        "email": "demo.admin@solarmatch.ng",
        "first_name": "Amina",
        "last_name": "Bello",
        "phone_number": "+2348033330003",
        "role": User.Role.ADMIN,
    },
]

INSTALLERS_DATA = [
    {
        "email": "demo.installer@solarmatch.ng",
        "first_name": "Chidi",
        "last_name": "Okafor",
        "phone_number": "+2348022220002",
        "company_name": "Lagos SunGrid Systems",
        "state": "Lagos",
        "city": "Ikeja",
        "years_in_business": 6,
        "website": "https://lagossungrid.example.ng",
        "description": "Hybrid solar inverters, LiFePO4 battery banks, and residential/commercial installations across Lagos.",
        "services": [
            ("5kVA Hybrid Inverter Setup", InstallerService.Category.INSTALLATION, "Full inverter, battery, and changeover wiring.", 2450000),
            ("LiFePO4 Battery Upgrade", InstallerService.Category.BATTERY_INVERTER, "Deep-cycle lithium battery bank integration.", 1350000),
            ("Quarterly Solar Maintenance", InstallerService.Category.MAINTENANCE, "Panel cleaning, torque check, and battery health test.", 45000),
        ],
        "review": (5, "Clean wiring in Ikeja and steady backup through evening grid outages."),
    },
    {
        "email": "inst.abuja@solarmatch.ng",
        "first_name": "Musa",
        "last_name": "Danladi",
        "phone_number": "+2348022220004",
        "company_name": "Capital Volt Energy",
        "state": "FCT",
        "city": "Abuja",
        "years_in_business": 5,
        "website": "https://capitalvolt.example.ng",
        "description": "Reliable solar backup and off-grid design for homes, clinics, and offices in Abuja.",
        "services": [
            ("10kVA Three-Phase Solar System", InstallerService.Category.INSTALLATION, "High-capacity backup for duplexes and small offices.", 4900000),
            ("Load Audit & System Design", InstallerService.Category.CONSULTATION, "On-site load assessment and sizing plan.", 35000),
        ],
        "review": (5, "Clear sizing explanation and delivered right on schedule in Wuse II."),
    },
    {
        "email": "inst.ibadan@solarmatch.ng",
        "first_name": "Femi",
        "last_name": "Alabi",
        "phone_number": "+2348022220005",
        "company_name": "Oyo Ray Power Ltd",
        "state": "Oyo",
        "city": "Ibadan",
        "years_in_business": 4,
        "website": "https://oyoray.example.ng",
        "description": "Cost-effective solar backup systems built for high daytime sun hours in Ibadan.",
        "services": [
            ("3.5kVA Home Backup Package", InstallerService.Category.INSTALLATION, "Ideal for lighting, fans, TV, fridge, and router.", 1550000),
            ("Inverter & MPPT Repair", InstallerService.Category.REPAIR, "Diagnostics and component-level repair.", 50000),
        ],
        "review": (4, "Solid 3.5kVA setup and helpful support after installation."),
    },
    {
        "email": "inst.ph@solarmatch.ng",
        "first_name": "Tamuno",
        "last_name": " Briggs".strip(),
        "phone_number": "+2348022220006",
        "company_name": "Delta Horizon Solar",
        "state": "Rivers",
        "city": "Port Harcourt",
        "years_in_business": 7,
        "website": "https://deltahorizon.example.ng",
        "description": "Corrosion-resistant mounting and dependable solar backup for Port Harcourt properties.",
        "services": [
            ("7.5kVA Hybrid Solar Package", InstallerService.Category.INSTALLATION, "Heavy-duty solar array and lithium storage.", 3650000),
            ("Annual Panel & Roof Check", InstallerService.Category.MAINTENANCE, "Inspection for coastal humidity and dust.", 55000),
        ],
        "review": (5, "Sturdy mounting hardware and responsive technician team."),
    },
    {
        "email": "inst.kano@solarmatch.ng",
        "first_name": "Sani",
        "last_name": "Garba",
        "phone_number": "+2348022220007",
        "company_name": "Arewa SunWorks",
        "state": "Kano",
        "city": "Kano",
        "years_in_business": 5,
        "website": "https://arewasunworks.example.ng",
        "description": "Solar pumping, home backup, and commercial arrays tailored for Northern Nigeria.",
        "services": [
            ("5kVA Off-Grid Starter System", InstallerService.Category.INSTALLATION, "Monocrystalline panels, MPPT charge control, and battery bank.", 2600000),
            ("Battery Bank Expansion", InstallerService.Category.BATTERY_INVERTER, "Add extra storage capacity to existing setups.", 980000),
        ],
        "review": (4, "Strong daytime generation and fair pricing."),
    },
    {
        "email": "inst.enugu@solarmatch.ng",
        "first_name": "Ngozi",
        "last_name": " Eze".strip(),
        "phone_number": "+2348022220008",
        "company_name": "CoalCity GreenGrid",
        "state": "Enugu",
        "city": "Enugu",
        "years_in_business": 3,
        "website": "https://coalcitygreengrid.example.ng",
        "description": "Practical solar installations for households and shops across Enugu.",
        "services": [
            ("2.5kVA Essentials Backup", InstallerService.Category.INSTALLATION, "Budget-friendly backup for essential appliances.", 1120000),
            ("Solar Consultation", InstallerService.Category.CONSULTATION, "Guidance on appliance wattage and battery lifespan.", 25000),
        ],
        "review": (5, "Transparent quote with no hidden extras."),
    },
]

ARTICLES_DATA = [
    {
        "slug": "how-solar-backup-works-in-nigeria",
        "title": "How Solar Backup Works Alongside Grid Power in Nigeria",
        "category": Article.Category.BASICS,
        "summary": "Understand how solar panels, a hybrid inverter, and batteries keep appliances running when grid power drops.",
        "body": "Solar panels generate DC electricity during daylight. A charge controller or hybrid inverter converts and manages power to charge your battery bank and supply AC power to your appliances. When grid power or generator power is available, a hybrid inverter can also recharge batteries while supplying loads.",
    },
    {
        "slug": "calculating-daily-watt-hours-and-inverter-size",
        "title": "Sizing Your Inverter and Battery Without Guessing",
        "category": Article.Category.SIZING,
        "summary": "Learn the difference between continuous appliance wattage, surge loads, and daily watt-hours before buying.",
        "body": "List every appliance you plan to run, its wattage, and how many hours a day it operates. Multiply watts by hours to get watt-hours (Wh). Also check peak startup surge?motors in refrigerators and water pumps draw extra power briefly when starting.",
    },
    {
        "slug": "lifepo4-vs-tubular-batteries-nigerian-heat",
        "title": "LiFePO4 vs. Tubular Batteries: What Fits Your Budget?",
        "category": Article.Category.COSTS,
        "summary": "Compare upfront cost, cycle life, maintenance needs, and usable capacity between lithium and tubular batteries.",
        "body": "Tubular lead-acid batteries usually cost less upfront and require periodic distilled water checks and good ventilation. Lithium iron phosphate (LiFePO4) batteries cost more initially, weigh less, charge faster, and generally deliver more usable depth of discharge and longer cycle life.",
    },
    {
        "slug": "checklist-before-paying-a-solar-installer",
        "title": "7 Questions to Ask Before Hiring a Solar Installer",
        "category": Article.Category.BUYING,
        "summary": "Compare itemized quotations, warranty terms, cable sizing, and surge protection before accepting a bid.",
        "body": "Always compare at least two or three itemized quotes rather than picking solely on the lowest price. Confirm exact inverter rating, battery chemistry and capacity, panel wattage, DC/AC protection devices, installation timeline, and warranty coverage.",
    },
    {
        "slug": "keeping-panels-and-batteries-healthy-in-harmattan",
        "title": "Panel Cleaning and Battery Care During Harmattan & Rainy Months",
        "category": Article.Category.MAINTENANCE,
        "summary": "Harmattan dust reduces panel output fast?simple routine checks keep your system efficient all year.",
        "body": "Fine dust during harmattan can coat solar panels and cut generation noticeably. Clean panels gently early in the morning or late afternoon when cool, keep inverter vents clear of dust and clutter, and avoid deep battery discharge where possible.",
    },
    {
        "slug": "reducing-monthly-generator-fuel-spend",
        "title": "Cutting Generator Fuel Costs With a Right-Sized Solar Plan",
        "category": Article.Category.COSTS,
        "summary": "See how daytime solar generation and night backup trim frequent generator runtime and fuel expenses.",
        "body": "Running a generator for several hours every evening adds up quickly in fuel and servicing costs. Even a modest solar setup sized for essential loads can cover daily light loads and quiet night hours, lowering recurring fuel spend over time.",
    },
]


class Command(BaseCommand):
    help = "Seed rerun-safe demo accounts, installers, learning articles, and sample quotations."

    def add_arguments(self, parser):
        parser.add_argument(
            "--reset-passwords",
            action="store_true",
            help="Generate and print fresh passwords for existing demo accounts too.",
        )

    def handle(self, *args, **options):
        reset_pw = options["reset_passwords"]
        printed_creds = []

        def ensure_user(email, first_name, last_name, phone_number, role):
            user, created = User.objects.get_or_create(
                email=email.lower(),
                defaults={
                    "first_name": first_name,
                    "last_name": last_name,
                    "phone_number": phone_number,
                    "role": role,
                    "email_verified": True,
                    "is_active": True,
                },
            )
            updated = False
            if not user.email_verified:
                user.email_verified = True
                updated = True
            if not user.first_name and first_name:
                user.first_name = first_name
                updated = True
            if not user.last_name and last_name:
                user.last_name = last_name
                updated = True
            if not user.phone_number and phone_number:
                user.phone_number = phone_number
                updated = True

            raw_pw = None
            if created or reset_pw:
                raw_pw = secrets.token_urlsafe(12)
                user.set_password(raw_pw)
                updated = True
                printed_creds.append((email, role, raw_pw))

            if updated:
                user.save()
            return user

        customer_user = ensure_user(
            "demo.customer@solarmatch.ng",
            "Tunde",
            "Adeyemi",
            "+2348011110001",
            User.Role.CUSTOMER,
        )
        ensure_user(
            "demo.admin@solarmatch.ng",
            "Amina",
            "Bello",
            "+2348033330003",
            User.Role.ADMIN,
        )

        profiles = []
        for item in INSTALLERS_DATA:
            inst_user = ensure_user(
                item["email"],
                item["first_name"],
                item["last_name"],
                item["phone_number"],
                User.Role.INSTALLER,
            )
            profile, _ = InstallerProfile.objects.get_or_create(
                user=inst_user,
                defaults={
                    "company_name": item["company_name"],
                    "state": item["state"],
                    "city": item["city"],
                    "years_in_business": item["years_in_business"],
                    "website": item["website"],
                    "description": item["description"],
                    "verification_status": InstallerProfile.VerificationStatus.APPROVED,
                    "verified_at": timezone.now(),
                },
            )
            if profile.verification_status != InstallerProfile.VerificationStatus.APPROVED:
                profile.verification_status = InstallerProfile.VerificationStatus.APPROVED
                profile.verified_at = timezone.now()
                profile.rejection_reason = ""
                profile.save(update_fields=["verification_status", "verified_at", "rejection_reason"])

            for svc_name, svc_cat, svc_desc, svc_price in item["services"]:
                InstallerService.objects.get_or_create(
                    installer=profile,
                    name=svc_name,
                    defaults={
                        "category": svc_cat,
                        "description": svc_desc,
                        "starting_price": svc_price,
                    },
                )

            profiles.append((profile, item["review"]))

        now = timezone.now()
        for art in ARTICLES_DATA:
            Article.objects.get_or_create(
                slug=art["slug"],
                defaults={
                    "title": art["title"],
                    "category": art["category"],
                    "summary": art["summary"],
                    "body": art["body"],
                    "published": True,
                    "published_at": now,
                },
            )

        # Sample quotation request + quotations + review for demo flow
        req, req_created = QuotationRequest.objects.get_or_create(
            customer=customer_user,
            description="Demo request: reliable solar backup for home office and evening appliances in Ikeja.",
            defaults={
                "property_type": QuotationRequest.PropertyType.RESIDENTIAL,
                "state": "Lagos",
                "city": "Ikeja",
                "budget_min": 2000000,
                "budget_max": 3500000,
                "status": QuotationRequest.Status.OPEN,
            },
        )
        target_profiles = [p for p, _ in profiles[:2]]
        if req_created:
            req.installers.set(target_profiles)

        if len(profiles) >= 2:
            p1, rev1 = profiles[0]
            p2, rev2 = profiles[1]
            q1, _ = Quotation.objects.get_or_create(
                quotation_request=req,
                installer=p1,
                defaults={
                    "amount": 2450000,
                    "system_description": "5kVA hybrid inverter, 5kWh LiFePO4 battery, 6x 450W panels",
                    "estimated_duration_days": 3,
                    "valid_until": timezone.localdate() + timedelta(days=21),
                    "notes": "Includes surge protection and 1-year workmanship warranty.",
                    "status": Quotation.Status.SUBMITTED,
                },
            )
            Quotation.objects.get_or_create(
                quotation_request=req,
                installer=p2,
                defaults={
                    "amount": 2680000,
                    "system_description": "5kVA inverter, 5.12kWh wall battery, 6x 550W panels",
                    "estimated_duration_days": 4,
                    "valid_until": timezone.localdate() + timedelta(days=21),
                    "notes": "Includes full load distribution audit.",
                    "status": Quotation.Status.SUBMITTED,
                },
            )

            # Create an accepted historical quotation + review on p1 so directory rating is populated
            hist_req, hist_created = QuotationRequest.objects.get_or_create(
                customer=customer_user,
                description="Completed demo installation: living room, kitchen, and home office backup.",
                defaults={
                    "property_type": QuotationRequest.PropertyType.RESIDENTIAL,
                    "state": "Lagos",
                    "city": "Ikeja",
                    "budget_min": 2200000,
                    "budget_max": 2800000,
                    "status": QuotationRequest.Status.ACCEPTED,
                },
            )
            if hist_created:
                hist_req.installers.add(p1)
            acc_q, _ = Quotation.objects.get_or_create(
                quotation_request=hist_req,
                installer=p1,
                defaults={
                    "amount": 2400000,
                    "system_description": "5kVA solar hybrid system with lithium storage",
                    "estimated_duration_days": 3,
                    "valid_until": timezone.localdate() + timedelta(days=30),
                    "status": Quotation.Status.ACCEPTED,
                },
            )
            Review.objects.get_or_create(
                quotation=acc_q,
                defaults={
                    "customer": customer_user,
                    "installer": p1,
                    "rating": rev1[0],
                    "comment": rev1[1],
                    "status": Review.Status.VISIBLE,
                },
            )

        self.stdout.write(self.style.SUCCESS("Demo seed completed."))
        if printed_creds:
            self.stdout.write("Generated demo credentials (shown once):")
            for email, role, pw in printed_creds:
                self.stdout.write(f"  [{role}] {email}  password: {pw}")
        else:
            self.stdout.write("Existing demo users kept their passwords (pass --reset-passwords to rotate).")
