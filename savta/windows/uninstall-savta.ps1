# מבטל את כל מה ש-install-savta.ps1 עשה. הקבצים של סבתא עצמם לא נמחקים!
$root = (Get-ItemProperty -Path 'HKCU:\Software\Savta' -ErrorAction SilentlyContinue).Root
$name = if ($root) { Split-Path $root -Leaf } else { 'הקבצים של סבתא' }

$desktop = [Environment]::GetFolderPath('Desktop')
$startup = [Environment]::GetFolderPath('Startup')
foreach ($p in @((Join-Path $desktop 'המחשב של סבתא.lnk'), (Join-Path $desktop "$name.lnk"), (Join-Path $startup 'המחשב של סבתא.lnk'))) {
    Remove-Item -LiteralPath $p -ErrorAction SilentlyContinue
}
Remove-Item -Path 'HKCU:\Software\Classes\savta' -Recurse -ErrorAction SilentlyContinue
Remove-Item -Path (Join-Path $env:LOCALAPPDATA 'Savta') -Recurse -ErrorAction SilentlyContinue
Remove-ItemProperty -Path 'HKCU:\Software\Microsoft\Office\16.0\Word\Options' -Name 'DOC-PATH' -ErrorAction SilentlyContinue
Remove-ItemProperty -Path 'HKCU:\Software\Microsoft\Office\16.0\Common\General' -Name 'PreferCloudSaveLocations' -ErrorAction SilentlyContinue
Remove-Item -Path 'HKCU:\Software\Savta' -Recurse -ErrorAction SilentlyContinue
Write-Host "הוסר. התיקייה $root נשארה במקום עם כל הקבצים." -ForegroundColor Green
