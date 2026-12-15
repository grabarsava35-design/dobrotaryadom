# Заменяет адрес-заглушку https://dobrotaryadom.ru/ на реальный адрес сайта.
# Запуск (после публикации):
#   .\set-site-url.ps1 -NewUrl "https://ваш-логин.github.io/dobrotaryadom"
param(
    [Parameter(Mandatory = $true)]
    [string]$NewUrl
)

$NewUrl = $NewUrl.TrimEnd('/')
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Old = 'https://dobrotaryadom.ru'

$files = @(
    'index.html', 'agreement.html', 'policy.html',
    'sitemap.xml', 'robots.txt', 'README.md', 'js\app.js'
)

foreach ($f in $files) {
    $p = Join-Path $Root $f
    if (-not (Test-Path $p)) { Write-Host "пропущен (нет файла): $f"; continue }
    $text = [System.IO.File]::ReadAllText($p, [System.Text.Encoding]::UTF8)
    $count = ([regex]::Matches($text, [regex]::Escape($Old))).Count
    if ($count -gt 0) {
        $text = $text.Replace($Old, $NewUrl)
        [System.IO.File]::WriteAllText($p, $text, (New-Object System.Text.UTF8Encoding($false)))
        Write-Host ("{0}: заменено {1}" -f $f, $count)
    } else {
        Write-Host ("{0}: адрес уже актуален" -f $f)
    }
}

Write-Host ""
Write-Host "Готово. Новый адрес сайта: $NewUrl"
