param([string]$Uri)
# פותח קבצים מתוך "הקבצים של סבתא" בלבד, כשמסך הבית לוחץ על קישור savta:
#   savta:folder          -> פותח את התיקייה בסייר הקבצים
#   savta:open/<נתיב>     -> פותח קובץ בתוכנה הרגילה שלו (Word, נגן וכו')

$root = (Get-ItemProperty -Path 'HKCU:\Software\Savta' -ErrorAction SilentlyContinue).Root
if (-not $root -or -not (Test-Path -LiteralPath $root)) { exit 1 }
$root = [IO.Path]::GetFullPath($root).TrimEnd('\')

$u = ($Uri -replace '^savta:', '').TrimStart('/').TrimEnd('/')

if ($u -eq 'folder') {
    Start-Process -FilePath 'explorer.exe' -ArgumentList "`"$root`""
    exit 0
}

if ($u -like 'open/*') {
    $parts = $u.Substring(5).Split('/') | ForEach-Object { [Uri]::UnescapeDataString($_) }
    if ($parts | Where-Object { $_ -eq '..' -or $_ -match '[\\:]' }) { exit 1 }
    $full = [IO.Path]::GetFullPath((Join-Path $root ($parts -join '\')))
    # רק קבצים שבאמת נמצאים בתוך התיקייה של סבתא
    if (-not $full.StartsWith($root + '\', [StringComparison]::OrdinalIgnoreCase)) { exit 1 }
    if (Test-Path -LiteralPath $full -PathType Leaf) { Start-Process -FilePath $full }
}
