param([string]$BaseUrl = "https://solar-match.onrender.com")
# Production smoke test of the live Solar Match API. Run from the backend folder:  .\scripts\live_check.ps1
# Creates throwaway @livecheck.test accounts directly in the production database, runs the journey over
# HTTPS, then deletes everything it created. Real accounts are never touched.
Set-Location (Split-Path $PSScriptRoot -Parent)

Add-Type -AssemblyName System.Net.Http
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$handler = New-Object System.Net.Http.HttpClientHandler
$handler.AutomaticDecompression = [System.Net.DecompressionMethods]::GZip -bor [System.Net.DecompressionMethods]::Deflate
$script:http = New-Object System.Net.Http.HttpClient($handler)
$script:http.Timeout = [TimeSpan]::FromSeconds(90)

$root = $BaseUrl.TrimEnd('/')
$base = "$root/api"
$pw = "Lc" + [guid]::NewGuid().ToString("N").Substring(0, 14) + "!9x"
$expected = 19
$script:passed = 0
$script:failed = 0
$script:dbReady = $false

function Call([string]$Method, [string]$Path, $Body = $null, [string]$Token = "") {
    $msg = New-Object System.Net.Http.HttpRequestMessage((New-Object System.Net.Http.HttpMethod($Method)), "$base$Path")
    if ($Token) { $msg.Headers.Authorization = New-Object System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", $Token) }
    if ($null -ne $Body) { $msg.Content = New-Object System.Net.Http.StringContent(($Body | ConvertTo-Json -Depth 6), [System.Text.Encoding]::UTF8, "application/json") }
    try {
        $resp = $script:http.SendAsync($msg).GetAwaiter().GetResult()
        $text = $resp.Content.ReadAsStringAsync().GetAwaiter().GetResult()
        $data = $text
        if ($text) { try { $data = $text | ConvertFrom-Json } catch { } }
        return [pscustomobject]@{ Status = [int]$resp.StatusCode; Data = $data }
    } catch {
        return [pscustomobject]@{ Status = 0; Data = $_.Exception.Message }
    }
}

function Check([string]$Name, [bool]$Ok, $Info = "") {
    if ($Ok) { $script:passed++; Write-Host ("  PASS  " + $Name) -ForegroundColor Green }
    else { $script:failed++; Write-Host ("  FAIL  " + $Name + "   -> " + ($Info | Out-String).Trim()) -ForegroundColor Red }
}

function Num($items) { return ($items | Measure-Object).Count }

function PyOut([string]$code) {
    $lines = @(python manage.py shell -c $code 2>&1 | ForEach-Object { "$_" })
    return (($lines | Where-Object { $_.Trim() } | Select-Object -Last 1) + "").Trim()
}

function PyMust([string]$code, [string]$marker) {
    $last = ""
    for ($attempt = 1; $attempt -le 3; $attempt++) {
        $lines = @(python manage.py shell -c $code 2>&1 | ForEach-Object { "$_" })
        $last = (($lines | Where-Object { $_.Trim() } | Select-Object -Last 3) -join " | ")
        if ($last -like "*$marker*") { return }
        Start-Sleep -Seconds 6
    }
    throw "A database command failed three times. Last output: $last"
}

try {
    Read-Host "In Neon: Connect, Connection pooling OFF, copy the string. Then press Enter here" | Out-Null
    $url = ((Get-Clipboard -Raw) + "").Trim().Trim('"')
    Set-Clipboard -Value "cleared"
    if ($url -notmatch '^postgres(ql)?://' -or $url -match '-pooler') { throw "The clipboard does not hold the DIRECT Neon connection string. Copy it again and rerun." }
    $env:DATABASE_URL = $url
    $target = PyOut "from django.db import connection; print(connection.settings_dict['HOST'])"
    if ($target -notlike "*neon.tech*") { throw "Django is not pointing at Neon ($target). Stopping before changing anything." }
    $script:dbReady = $true
    Write-Host "Production database: $target"

    Write-Host "Waking the live service (the first request can take about a minute)..."
    $up = $false
    for ($i = 0; $i -lt 18 -and -not $up; $i++) {
        try { $up = ((Invoke-RestMethod "$root/healthz/" -TimeoutSec 20).status -eq "ok") } catch { Start-Sleep -Seconds 5 }
    }
    Check "Live service answers its health check" $up
    if (-not $up) { throw "The live service did not answer. Check the Render Logs tab." }

    PyMust "from accounts.models import User; User.objects.filter(email__endswith='@livecheck.test').delete(); User.objects.create_user(email='admin@livecheck.test', password='$pw', role='admin'); User.objects.create_user(email='installer@livecheck.test', password='$pw', role='installer', first_name='Emeka'); print('demo accounts ready')" "demo accounts ready"

    Write-Host "`n1. Accounts"
    $r = Call POST "/auth/register/" @{ email="customer@livecheck.test"; password=$pw; first_name="Chidi"; last_name="Okafor"; phone_number="08012345678"; role="customer" }
    Check "Customer registers on the live site" ($r.Status -eq 201) $r.Data
    $r = Call POST "/auth/login/" @{ email="customer@livecheck.test"; password=$pw }
    Check "Login is blocked until the email is verified (403 email_not_verified)" ($r.Status -eq 403 -and ([string]$r.Data) -like "*email_not_verified*") ("status " + $r.Status + ": " + $r.Data)
    PyMust "from accounts.models import User; User.objects.filter(email='customer@livecheck.test').update(email_verified=True); print('verified')" "verified"
    $r = Call POST "/auth/login/" @{ email="customer@livecheck.test"; password=$pw }
    Check "Customer logs in after verification" ($r.Status -eq 200 -and [bool]$r.Data.access) $r.Data
    $cTok = $r.Data.access
    $r = Call POST "/auth/login/" @{ email="installer@livecheck.test"; password=$pw }
    Check "Installer logs in" ($r.Status -eq 200 -and [bool]$r.Data.access) $r.Data
    $iTok = $r.Data.access
    $r = Call POST "/auth/login/" @{ email="admin@livecheck.test"; password=$pw }
    Check "Admin logs in" ($r.Status -eq 200 -and [bool]$r.Data.access) $r.Data
    $aTok = $r.Data.access

    Write-Host "`n2. Installer onboarding"
    $r = Call POST "/installers/me/" @{ company_name="Livecheck Solar Ltd"; description="Rooftop installs"; state="Oyo"; city="Ibadan"; years_in_business=6 } $iTok
    Check "Installer creates a profile (pending)" ($r.Status -eq 201 -and $r.Data.verification_status -eq "pending") $r.Data
    $profileId = $r.Data.id
    $r = Call GET "/installers/?q=Livecheck"
    Check "A pending installer is not in the public directory" ((Num $r.Data.results) -eq 0)
    $r = Call POST "/installers/admin/$profileId/verify/" @{ status="approved" } $aTok
    Check "Admin approves the installer" ($r.Status -eq 200 -and $r.Data.verification_status -eq "approved") $r.Data
    $r = Call GET "/installers/?q=Livecheck"
    Check "Approved installer appears in the public directory" ((Num $r.Data.results) -eq 1)

    Write-Host "`n3. Assessment and quotations"
    $assessment = @{ property_type="residential"; objective="backup_power"; state="Oyo"; city="Ibadan"; budget=3000000; appliances=@(
        @{ name="LED bulb"; watts=10; quantity=10; hours_per_day=5 },
        @{ name="TV"; watts=100; quantity=1; hours_per_day=5 },
        @{ name="Ceiling fan"; watts=60; quantity=3; hours_per_day=8 },
        @{ name="Refrigerator"; watts=150; quantity=1; hours_per_day=8 }) }
    $r = Call POST "/assessments/" $assessment $cTok
    Check "Customer gets a sizing estimate (3640 Wh/day)" ($r.Status -eq 201 -and $r.Data.daily_energy_wh -eq 3640) $r.Data
    $r = Call POST "/quotations/requests/" @{ property_type="residential"; state="Oyo"; city="Ibadan"; description="3-bedroom flat"; budget_min=1500000; budget_max=3000000; installer_ids=@($profileId) } $cTok
    Check "Customer sends a quotation request" ($r.Status -eq 201 -and $r.Data.status -eq "open") $r.Data
    $requestId = $r.Data.id
    $r = Call GET "/quotations/inbox/" $null $iTok
    Check "Installer sees the request without the customer's contact details" ((Num $r.Data.results) -eq 1 -and $null -eq ($r.Data.results | Select-Object -First 1).customer_contact -and -not (($r.Data | ConvertTo-Json -Depth 8) -like "*customer@livecheck.test*"))
    $r = Call POST "/quotations/inbox/$requestId/quote/" @{ amount=2400000; system_description="5kVA inverter, 10 panels, 2 batteries"; estimated_duration_days=5; valid_until=(Get-Date).AddDays(14).ToString("yyyy-MM-dd") } $iTok
    Check "Installer submits a quotation" ($r.Status -eq 201) $r.Data
    $quotationId = $r.Data.id
    $r = Call POST "/quotations/$quotationId/accept/" $null $cTok
    Check "Customer accepts the quotation" ($r.Status -eq 200 -and $r.Data.status -eq "accepted") $r.Data
    $r = Call GET "/quotations/inbox/" $null $iTok
    Check "Winning installer now sees the customer's contact details" ((($r.Data.results | Select-Object -First 1).customer_contact.email) -eq "customer@livecheck.test")

    Write-Host "`n4. Reviews and admin"
    $r = Call POST "/reviews/" @{ quotation_id=$quotationId; rating=5; comment="Neat work" } $cTok
    Check "Customer reviews the installer" ($r.Status -eq 201) $r.Data
    $r = Call GET "/installers/?q=Livecheck"
    Check "Directory shows the average rating" ((($r.Data.results | Select-Object -First 1).average_rating) -eq 5)
    $r = Call GET "/admin-panel/stats/" $null $aTok
    Check "Admin statistics are available" ($r.Status -eq 200 -and $r.Data.users.total -ge 4) $r.Data
}
catch {
    $script:failed++
    Write-Host ("`nERROR: " + $_.Exception.Message) -ForegroundColor Red
}
finally {
    if ($script:dbReady) {
        Write-Host "`nCleaning up the demo data in the production database..."
        Write-Host (PyOut "from accounts.models import User; print('removed demo rows:', User.objects.filter(email__endswith='@livecheck.test').delete()[0])")
    }
    Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue
    Write-Host "DATABASE_URL cleared from this terminal."
    Write-Host ("`nRESULT: {0} checks passed, {1} failed (expected {2} passes)" -f $script:passed, $script:failed, $expected)
    if ($script:failed -gt 0 -or $script:passed -ne $expected) { exit 1 } else { exit 0 }
}
