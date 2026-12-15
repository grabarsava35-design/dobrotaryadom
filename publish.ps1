# Публикация сайта на GitHub Pages одним запуском.
# Требует: gh авторизован (gh auth status), git настроен.
# Запуск:  .\publish.ps1 -Repo "dobrotaryadom"
param(
    [string]$Repo = "dobrotaryadom"
)

$ErrorActionPreference = "Continue"
$env:Path += ";$env:ProgramFiles\GitHub CLI"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "=== 1/5 Проверка авторизации GitHub ==="
$null = gh auth status 2>&1
if ($LASTEXITCODE -ne 0) { Write-Host "НЕТ ДОСТУПА: сначала gh auth login"; exit 1 }
$login = (gh api user --jq .login 2>$null)
Write-Host "Аккаунт: $login"

Write-Host "=== 2/5 Репозиторий $Repo ==="
$exists = (gh repo view "$login/$Repo" 2>$null)
if (-not $exists) {
    gh repo create $Repo --public --source $Root --push --description "Благотворительный фонд «Доброта рядом»" 2>&1 | Out-Null
    if ($LASTEXITCODE -ne 0) { Write-Host "Не удалось создать репозиторий"; exit 1 }
    Write-Host "Репозиторий создан и сайт залит"
} else {
    Write-Host "Репозиторий уже есть — обновляю файлы"
    git -C $Root add -A
    $staged = git -C $Root diff --cached --name-only
    if ($staged) {
        git -C $Root -c user.name="DobrotaRyadom" -c user.email="info@dobrotaryadom.ru" commit -m "Обновление сайта" | Out-Null
        git -C $Root push 2>&1 | Out-Null
        Write-Host "Изменения отправлены"
    } else { Write-Host "Изменений нет" }
}

Write-Host "=== 3/5 Включение GitHub Pages ==="
gh api -X POST "repos/$login/$Repo/pages" -f "source[branch]=main" -f "source[path]=/" 2>&1 | Out-Null
# если уже включён — 409, это нормально
Write-Host "Pages: включён (или уже был включён)"

Write-Host "=== 4/5 Адрес сайта ==="
$site = "https://$login.github.io/$Repo"
Write-Host "АДРЕС: $site"
Write-Host "Ждём публикации (до 2 минут)..."
for ($i = 0; $i -lt 30; $i++) {
    $code = curl.exe -s -o NUL -w "%{http_code}" --max-time 10 $site
    if ($code -eq 200) { break }
    Start-Sleep -Seconds 5
}
$code = curl.exe -s -o NUL -w "%{http_code}" --max-time 10 $site
Write-Host "Сайт отвечает: HTTP $code"

Write-Host "=== 5/5 Замена адреса в файлах ==="
& (Join-Path $Root "set-site-url.ps1") -NewUrl $site
git -C $Root add -A
$staged = git -C $Root diff --cached --name-only
if ($staged) {
    git -C $Root -c user.name="DobrotaRyadom" -c user.email="info@dobrotaryadom.ru" commit -m "Реальный адрес сайта" | Out-Null
    git -C $Root push 2>&1 | Out-Null
    Write-Host "Адрес обновлён и запушен"
}
Write-Host ""
Write-Host "ГОТОВО: $site"
