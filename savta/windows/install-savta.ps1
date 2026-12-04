param(
    [Parameter(Mandatory = $true)][string]$Url,     # הכתובת של מסך הבית, למשל https://savta-matan.netlify.app/
    [string]$FolderName = 'הקבצים של סבתא',
    [switch]$NoStartup                                # בלי פתיחה אוטומטית כשהמחשב נדלק
)
# התקנת "המחשב של סבתא". רץ רק על המשתמש הנוכחי (בלי הרשאות מנהל).
# אפשר להריץ שוב בלי בעיה. להסרה: uninstall-savta.ps1
$ErrorActionPreference = 'Stop'
function Step($t) { Write-Host "`n>> $t" -ForegroundColor Cyan }

# 1. התיקייה של סבתא
Step 'יוצר את התיקייה'
$root = Join-Path $env:USERPROFILE $FolderName
New-Item -ItemType Directory -Force -Path $root | Out-Null
New-Item -Path 'HKCU:\Software\Savta' -Force | Out-Null
Set-ItemProperty -Path 'HKCU:\Software\Savta' -Name 'Root' -Value $root
Set-ItemProperty -Path 'HKCU:\Software\Savta' -Name 'Url'  -Value $Url
Write-Host "   $root"

# 2. קישור savta: כדי שמסך הבית יוכל לפתוח מסמכים ב-Word
Step 'רושם את הקישור savta:'
$appDir = Join-Path $env:LOCALAPPDATA 'Savta'
New-Item -ItemType Directory -Force -Path $appDir | Out-Null
Copy-Item -Force (Join-Path $PSScriptRoot 'savta-open.ps1') (Join-Path $appDir 'savta-open.ps1')
$cmd = "powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$appDir\savta-open.ps1`" `"%1`""
$k = 'HKCU:\Software\Classes\savta'
New-Item -Path "$k\shell\open\command" -Force | Out-Null
Set-Item -Path $k -Value 'URL:Savta'
Set-ItemProperty -Path $k -Name 'URL Protocol' -Value ''
Set-Item -Path "$k\shell\open\command" -Value $cmd

# 3. קיצורי דרך (שולחן עבודה + הפעלה אוטומטית)
Step 'יוצר קיצורי דרך'
$edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
          "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { throw 'לא מצאתי את Microsoft Edge' }
$sh = New-Object -ComObject WScript.Shell
function Link($path, $target, $arguments, $icon) {
    $l = $sh.CreateShortcut($path); $l.TargetPath = $target
    if ($arguments) { $l.Arguments = $arguments }
    if ($icon) { $l.IconLocation = $icon }
    $l.Save(); Write-Host "   $path"
}
$desktop = [Environment]::GetFolderPath('Desktop')
$appArgs = "--app=`"$Url`" --start-maximized"
Link (Join-Path $desktop 'המחשב של סבתא.lnk') $edge $appArgs "$edge,0"
Link (Join-Path $desktop "$FolderName.lnk") $root $null 'shell32.dll,3'
$startup = [Environment]::GetFolderPath('Startup')
$startLink = Join-Path $startup 'המחשב של סבתא.lnk'
if ($NoStartup) { Remove-Item -LiteralPath $startLink -ErrorAction SilentlyContinue }
else { Link $startLink $edge $appArgs "$edge,0" }

# 4. Word שומר תמיד לתיקייה של סבתא, ולמחשב ולא לענן
Step 'מגדיר את Word'
$w = 'HKCU:\Software\Microsoft\Office\16.0\Word\Options'
New-Item -Path $w -Force | Out-Null
New-ItemProperty -Path $w -Name 'DOC-PATH' -Value $root -PropertyType ExpandString -Force | Out-Null
$g = 'HKCU:\Software\Microsoft\Office\16.0\Common\General'
New-Item -Path $g -Force | Out-Null
New-ItemProperty -Path $g -Name 'PreferCloudSaveLocations' -Value 0 -PropertyType DWord -Force | Out-Null

Write-Host "`nהכל מוכן! עכשיו ממשיכים במדריך (README.md), משלב 3." -ForegroundColor Green
