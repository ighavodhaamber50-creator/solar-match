# Live end-to-end check of the Solar Match API. Run from the backend folder:  .\scripts\walkthrough.ps1
# Starts the server itself, uses throwaway @walkthrough.test accounts, and deletes them afterwards.
Set-Location (Split-Path $PSScriptRoot -Parent)

$base = "http://127.0.0.1:8000/api"
$pw = "Wk9!mNx2#qZt"
$newPw = "Hq7#rVb4!nLs"
$expected = 43
$script:passed = 0
$script:failed = 0
$script:server = $null

function Call([string]$Method, [string]$Path, $Body = $null, [string]$Token = "") {
    $headers = @{}
    if ($Token) { $headers["Authorization"] = "Bearer $Token" }
    $req = @{ Uri = "$base$Path"; Method = $Method; Headers = $headers; ContentType = "application/json"; UseBasicParsing = $true }
    if ($null -ne $Body) { $req.Body = ($Body | ConvertTo-Json -Depth 6) }
    try {
        $r = Invoke-WebRequest @req
        $data = $null
        if ($r.Content) { $data = $r.Content | ConvertFrom-Json }
        return [pscustomobject]@{ Status = [int]$r.StatusCode; Data = $data }
    } catch {
        $code = 0
        if ($_.Exception.Response) { $code = [int]$_.Exception.Response.StatusCode }
        return [pscustomobject]@{ Status = $code; Data = $_.ErrorDetails.Message }
    }
}

function Check([string]$Name, [bool]$Ok, $Info = "") {
    if ($Ok) { $script:passed++; Write-Host ("  PASS  " + $Name) -ForegroundColor Green }
    else { $script:failed++; Write-Host ("  FAIL  " + $Name + "   -> " + $Info) -ForegroundColor Red }
}

function Num($items) { return ($items | Measure-Object).Count }

function PyOut([string]$code) { return ((python manage.py shell -c $code | Select-Object -Last 1) + "").Trim() }

function Start-Api {
    $script:server = Start-Process python -ArgumentList "manage.py","runserver","8000","--noreload" -NoNewWindow -PassThru -RedirectStandardOutput "$env:TEMP\solarmatch_server.log" -RedirectStandardError "$env:TEMP\solarmatch_server.err"
    for ($i = 0; $i -lt 30; $i++) {
        Start-Sleep -Seconds 1
        try { Invoke-WebRequest "$base/installers/" -UseBasicParsing | Out-Null; return $true } catch { }
    }
    return $false
}

function Stop-Api {
    if ($script:server -and -not $script:server.HasExited) { Stop-Process -Id $script:server.Id -Force; Start-Sleep -Seconds 2 }
}

try {
    $busy = $false
    try { Invoke-WebRequest "$base/installers/" -UseBasicParsing -TimeoutSec 2 | Out-Null; $busy = $true } catch { }
    if ($busy) { throw "Something is already running on port 8000. Stop it (Ctrl+C in its terminal) and rerun." }

    Write-Host "Preparing demo data..."
    python manage.py shell -c "from accounts.models import User; User.objects.filter(email__endswith='@walkthrough.test').delete(); User.objects.create_user(email='admin@walkthrough.test', password='Wk9!mNx2#qZt', role='admin'); User.objects.create_user(email='forgetful@walkthrough.test', password='Wk9!mNx2#qZt'); print('demo accounts ready')" | Select-Object -Last 1

    Write-Host "Starting the API server (relaxed rate limits for the journey)..."
    $env:THROTTLE_AUTH = "1000/min"; $env:THROTTLE_EMAIL = "1000/hour"
    $up = Start-Api
    Remove-Item Env:THROTTLE_AUTH, Env:THROTTLE_EMAIL -ErrorAction SilentlyContinue
    if (-not $up) { throw "Server did not start. See $env:TEMP\solarmatch_server.err" }
    Write-Host "Server is up.`n"

    Write-Host "1. Registration and email verification"
    $r = Call POST "/auth/register/" @{ email="customer@walkthrough.test"; password=$pw; first_name="Chidi"; last_name="Okafor"; phone_number="08012345678"; role="customer" }
    Check "Customer registers" ($r.Status -eq 201) $r.Data
    $customerId = $r.Data.id
    $r = Call POST "/auth/register/" @{ email="installer@walkthrough.test"; password=$pw; first_name="Emeka"; last_name="Eze"; role="installer" }
    Check "Installer registers" ($r.Status -eq 201) $r.Data
    $installerUserId = $r.Data.id
    $r = Call POST "/auth/register/" @{ email="hacker@walkthrough.test"; password=$pw; role="admin" }
    Check "Registering as admin is refused" ($r.Status -eq 400) $r.Status

    $r = Call POST "/auth/login/" @{ email="customer@walkthrough.test"; password=$pw }
    Check "Login is blocked until the email is verified (403 email_not_verified)" ($r.Status -eq 403 -and ([string]$r.Data) -like "*email_not_verified*") $r.Data
    $r = Call POST "/auth/verify-email/" @{ token="garbage" }
    Check "A made-up verification token is refused" ($r.Status -eq 400) $r.Status
    $tok = PyOut "from accounts.emails import make_verification_token; from accounts.models import User; print(make_verification_token(User.objects.get(email='customer@walkthrough.test')))"
    $r = Call POST "/auth/verify-email/" @{ token=$tok }
    Check "Customer verifies their email" ($r.Status -eq 200) $r.Data
    $tok = PyOut "from accounts.emails import make_verification_token; from accounts.models import User; print(make_verification_token(User.objects.get(email='installer@walkthrough.test')))"
    $r = Call POST "/auth/verify-email/" @{ token=$tok }
    Check "Installer verifies their email" ($r.Status -eq 200) $r.Data
    $a = Call POST "/auth/resend-verification/" @{ email="customer@walkthrough.test" }
    $b = Call POST "/auth/resend-verification/" @{ email="nobody@walkthrough.test" }
    Check "Resend gives the same answer for known and unknown emails" ($a.Status -eq 200 -and $b.Status -eq 200 -and $a.Data.detail -eq $b.Data.detail)

    $r = Call POST "/auth/login/" @{ email="customer@walkthrough.test"; password=$pw }
    Check "Customer logs in and gets tokens" ($r.Status -eq 200 -and [bool]$r.Data.access) $r.Status
    $cTok = $r.Data.access
    $r = Call POST "/auth/login/" @{ email="installer@walkthrough.test"; password=$pw }
    Check "Installer logs in and gets tokens" ($r.Status -eq 200 -and [bool]$r.Data.access) $r.Status
    $iTok = $r.Data.access
    $iRefresh = $r.Data.refresh
    $r = Call POST "/auth/login/" @{ email="admin@walkthrough.test"; password=$pw }
    Check "Admin logs in and gets tokens" ($r.Status -eq 200 -and [bool]$r.Data.access) $r.Status
    $aTok = $r.Data.access
    $r = Call GET "/auth/me/" $null $cTok
    Check "/auth/me/ shows the customer role and a verified email" ($r.Data.role -eq "customer" -and $r.Data.email_verified -eq $true) $r.Data

    Write-Host "`n2. Password reset"
    $known = Call POST "/auth/password-reset/" @{ email="forgetful@walkthrough.test" }
    Check "Password reset request is accepted" ($known.Status -eq 200) $known.Data
    $r = Call POST "/auth/password-reset/" @{ email="nobody@walkthrough.test" }
    Check "Unknown email gets the identical response (no account enumeration)" ($r.Status -eq 200 -and $r.Data.detail -eq $known.Data.detail)
    $parts = (PyOut "from django.contrib.auth.tokens import default_token_generator as g; from django.utils.http import urlsafe_base64_encode as e; from django.utils.encoding import force_bytes as f; from accounts.models import User; u=User.objects.get(email='forgetful@walkthrough.test'); print(e(f(u.pk)) + ' ' + g.make_token(u))").Split(" ")
    $uid = $parts[0]; $rtok = $parts[1]
    $r = Call POST "/auth/password-reset/confirm/" @{ uid=$uid; token=$rtok; password="12345678" }
    Check "A weak new password is refused" ($r.Status -eq 400) $r.Status
    $r = Call POST "/auth/password-reset/confirm/" @{ uid=$uid; token=$rtok; password=$newPw }
    Check "A valid reset link changes the password" ($r.Status -eq 200) $r.Data
    $r = Call POST "/auth/login/" @{ email="forgetful@walkthrough.test"; password=$newPw }
    Check "Login works with the new password" ($r.Status -eq 200) $r.Status
    $r = Call POST "/auth/login/" @{ email="forgetful@walkthrough.test"; password=$pw }
    Check "The old password no longer works" ($r.Status -eq 401) $r.Status
    $r = Call POST "/auth/password-reset/confirm/" @{ uid=$uid; token=$rtok; password="Zy5!pQw8#xKd" }
    Check "A used reset link cannot be used again" ($r.Status -eq 400) $r.Status

    Write-Host "`n3. Installer onboarding and verification"
    $profile = @{ company_name="Walkthrough Solar Ltd"; description="Rooftop and inverter installs"; state="Oyo"; city="Ibadan"; years_in_business=6 }
    $r = Call POST "/installers/me/" $profile $iTok
    Check "Installer creates a profile (starts as pending)" ($r.Status -eq 201 -and $r.Data.verification_status -eq "pending") $r.Data
    $profileId = $r.Data.id
    $r = Call GET "/installers/?q=Walkthrough"
    Check "Pending installer is NOT in the public directory" ((Num ($r.Data.results | Where-Object { $_.company_name -like "Walkthrough*" })) -eq 0)
    $r = Call GET "/installers/admin/?status=pending" $null $aTok
    Check "Admin sees the pending application" ((Num ($r.Data.results | Where-Object { $_.id -eq $profileId })) -eq 1)
    $r = Call POST "/installers/admin/$profileId/verify/" @{ status="approved" } $aTok
    Check "Admin approves the installer" ($r.Status -eq 200 -and $r.Data.verification_status -eq "approved") $r.Data
    $r = Call GET "/installers/?state=Oyo&q=Walkthrough"
    Check "Approved installer now appears in the public directory" ((Num $r.Data.results) -eq 1)

    Write-Host "`n4. Solar needs assessment"
    $assessment = @{ property_type="residential"; objective="backup_power"; state="Oyo"; city="Ibadan"; budget=3000000; appliances=@(
        @{ name="LED bulb"; watts=10; quantity=10; hours_per_day=5 },
        @{ name="TV"; watts=100; quantity=1; hours_per_day=5 },
        @{ name="Ceiling fan"; watts=60; quantity=3; hours_per_day=8 },
        @{ name="Refrigerator"; watts=150; quantity=1; hours_per_day=8 }) }
    $r = Call POST "/assessments/" $assessment $cTok
    Check "Customer gets a sizing estimate" ($r.Status -eq 201 -and $r.Data.daily_energy_wh -eq 3640) $r.Data
    Write-Host ("        estimate: {0} Wh/day, inverter {1} VA, battery {2} Wh, {3} panels" -f $r.Data.daily_energy_wh, $r.Data.recommended_inverter_va, $r.Data.recommended_battery_wh, $r.Data.recommended_panels)

    Write-Host "`n5. Quotation flow"
    $reqBody = @{ property_type="residential"; state="Oyo"; city="Ibadan"; description="3-bedroom flat, needs inverter and panels"; budget_min=1500000; budget_max=3000000; installer_ids=@($profileId) }
    $r = Call POST "/quotations/requests/" $reqBody $cTok
    Check "Customer sends a quotation request to the installer" ($r.Status -eq 201 -and $r.Data.status -eq "open") $r.Data
    $requestId = $r.Data.id
    $r = Call GET "/quotations/inbox/" $null $iTok
    $inbox = $r.Data.results | Select-Object -First 1
    Check "Installer sees the request, without the customer's contact details" ((Num $r.Data.results) -eq 1 -and $inbox.customer_first_name -eq "Chidi" -and $null -eq $inbox.customer_contact)
    Check "Customer's email is not leaked anywhere in the inbox" (-not (($r.Data | ConvertTo-Json -Depth 8) -like "*customer@walkthrough.test*"))
    $quote = @{ amount=2400000; system_description="5kVA hybrid inverter, 10 x 550W panels, 2 x 5kWh batteries"; estimated_duration_days=5; valid_until=(Get-Date).AddDays(14).ToString("yyyy-MM-dd"); notes="Includes 1-year workmanship warranty" }
    $r = Call POST "/quotations/inbox/$requestId/quote/" $quote $iTok
    Check "Installer submits a quotation" ($r.Status -eq 201) $r.Data
    $quotationId = $r.Data.id
    $r = Call GET "/quotations/requests/$requestId/" $null $cTok
    Check "Customer can see the quotation to compare" ((Num $r.Data.quotations) -eq 1 -and $r.Data.quotations[0].amount -eq 2400000)
    $r = Call POST "/quotations/$quotationId/accept/" $null $cTok
    Check "Customer accepts the quotation" ($r.Status -eq 200 -and $r.Data.status -eq "accepted") $r.Data
    $r = Call GET "/quotations/inbox/" $null $iTok
    $inbox = $r.Data.results | Select-Object -First 1
    Check "Winning installer now receives the customer's contact details" ($inbox.customer_contact.email -eq "customer@walkthrough.test")

    Write-Host "`n6. Reviews"
    $r = Call POST "/reviews/" @{ quotation_id=$quotationId; rating=5; comment="Neat work, finished on time" } $cTok
    Check "Customer reviews the installer" ($r.Status -eq 201) $r.Data
    $r = Call GET "/reviews/installers/$profileId/"
    Check "Public reviews show the rating summary" ($r.Data.review_count -eq 1 -and $r.Data.average_rating -eq 5)
    $r = Call GET "/installers/?q=Walkthrough"
    Check "Directory card shows the average rating" ((($r.Data.results | Select-Object -First 1).average_rating) -eq 5)

    Write-Host "`n7. Reports, admin tools and logout"
    $r = Call POST "/reports/" @{ reported_user_id=$installerUserId; reason="other"; details="Walkthrough test report" } $cTok
    Check "A user can report an account" ($r.Status -eq 201) $r.Data
    $reportId = $r.Data.id
    $r = Call POST "/reports/admin/$reportId/resolve/" @{ status="dismissed"; note="Walkthrough test" } $aTok
    Check "Admin resolves the report" ($r.Status -eq 200 -and $r.Data.status -eq "dismissed") $r.Data
    $r = Call GET "/admin-panel/stats/" $null $aTok
    Check "Admin stats are available" ($r.Status -eq 200 -and $r.Data.users.total -ge 4) $r.Data
    $r = Call POST "/admin-panel/users/$customerId/active/" @{ is_active=$false } $aTok
    Check "Admin deactivates the customer" ($r.Status -eq 200 -and $r.Data.is_active -eq $false) $r.Data
    $r = Call GET "/auth/me/" $null $cTok
    Check "Deactivated user's token stops working immediately" ($r.Status -eq 401) $r.Status
    $r = Call POST "/auth/logout/" @{ refresh=$iRefresh }
    Check "Installer logs out (refresh token revoked)" ($r.Status -eq 204) $r.Status
    $r = Call POST "/auth/refresh/" @{ refresh=$iRefresh }
    Check "Revoked refresh token is rejected" ($r.Status -eq 401) $r.Status

    Write-Host "`n8. Rate limiting with the real production limits"
    Stop-Api
    $up = Start-Api
    if (-not $up) { throw "Server did not restart. See $env:TEMP\solarmatch_server.err" }
    $codes = @()
    for ($i = 0; $i -lt 12; $i++) {
        $codes += (Call POST "/auth/login/" @{ email="nobody@walkthrough.test"; password="wrong" }).Status
    }
    $firstTen = Num ($codes[0..9] | Where-Object { $_ -eq 401 })
    Check ("Login is limited to 10 attempts a minute (statuses: " + ($codes -join ",") + ")") ($firstTen -eq 10 -and $codes[10] -eq 429 -and $codes[11] -eq 429)
}
catch {
    $script:failed++
    Write-Host ("`nERROR: " + $_.Exception.Message) -ForegroundColor Red
}
finally {
    Remove-Item Env:THROTTLE_AUTH, Env:THROTTLE_EMAIL -ErrorAction SilentlyContinue
    Stop-Api
    Write-Host "`nCleaning up demo data..."
    python manage.py shell -c "from accounts.models import User; print('removed demo rows:', User.objects.filter(email__endswith='@walkthrough.test').delete()[0])" | Select-Object -Last 1
    Write-Host ("`nRESULT: {0} checks passed, {1} failed (expected {2} passes)" -f $script:passed, $script:failed, $expected)
    if ($script:failed -gt 0 -or $script:passed -ne $expected) { exit 1 } else { exit 0 }
}
