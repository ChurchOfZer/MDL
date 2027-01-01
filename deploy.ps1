# Builds the site and publishes it to SiteGround over SSH.
#
# Site in a subfolder of another site (current setup):
#   .\deploy.ps1 -SshHost ssh.example.com -SshUser u123-abc `
#       -RemoteDir www/example.com/public_html/libertarien.net -BasePath /libertarien.net/ -Key C:\path\to\key
#
# Site at the root of its own domain:
#   .\deploy.ps1 -SshHost ssh.libertarien.net -SshUser u123-abc -RemoteDir www/libertarien.net/public_html -BasePath /
#
# SSH details: Site Tools > Devs > SSH Keys Manager > (key) > SSH Credentials. Port is usually 18765.
# On the server it:
#   1. saves the current site folder (without uploads/) to ~/mdl-backups/<folder>-<date>.tar.gz
#   2. unpacks the new build next to the site folder, which stays online meanwhile
#   3. brings the database structure up to date (api/cli/migrate.php adds missing columns, nothing else)
#   4. swaps the new build in. No file is ever missing, even for an instant: a visitor would get an error, and the
#      cache of SiteGround would keep serving it. assets/: the new files join the old ones, which go at the very end;
#      api/: old and new change places in one operation; other files: each is replaced in one operation.
#   5. deletes the copies saved by earlier deployments: only the latest is kept (all stay if a step above fails)
# It never touches uploads/, mdl-config.php or mdl-secrets.php.
param(
    [Parameter(Mandatory = $true)] [string]$SshHost,
    [Parameter(Mandatory = $true)] [string]$SshUser,
    [Parameter(Mandatory = $true)] [string]$RemoteDir,
    [string]$BasePath = '/',
    [int]$Port = 18765,
    [string]$Key = (Join-Path $HOME '.ssh\id_ed25519'),
    [switch]$SkipBuild
)
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$target = "$SshUser@$SshHost"
$common = @('-i', $Key, '-o', 'StrictHostKeyChecking=accept-new', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=20')
$RemoteDir = $RemoteDir.Trim('/')
$name = Split-Path $RemoteDir -Leaf

if (-not $SkipBuild) { & (Join-Path $root 'build.ps1') -BasePath $BasePath }

$tmp = Join-Path ([IO.Path]::GetTempPath()) ('mdl-deploy-' + [guid]::NewGuid())
New-Item -ItemType Directory $tmp | Out-Null
try {
    $release = Join-Path $tmp 'mdl-release.tar.gz'
    & tar -czf $release -C (Join-Path $root 'deploy\public_html') .
    if ($LASTEXITCODE) { throw 'Packing failed' }

    # Server-side steps, written with Unix line endings and no BOM.
    $script = @"
set -e
export LC_ALL=C
cd ~/$RemoteDir
site=`$(pwd)
mkdir -p ~/mdl-backups
stamp=`$(date +%Y%m%d-%H%M%S)
tar -czf ~/mdl-backups/$name-`$stamp.tar.gz --exclude=./uploads .
# On the same disk as the site, so that files move in one operation.
new="`$(dirname "`$site")/.$name-new-`$stamp"
trap 'rm -rf "`$new" "`$new.txt" ~/mdl-release.tar.gz ~/mdl-deploy.sh' EXIT
mkdir "`$new"
tar -xzf ~/mdl-release.tar.gz -C "`$new"
chmod 700 "`$new"
test -f "`$new/index.html"
test -f "`$new/api/index.php"
for config in "`$site/../mdl-config.php" "`$site/mdl-config.php"; do
  if [ -f "`$config" ]; then MDL_CONFIG="`$config" php "`$new/api/cli/migrate.php"; break; fi
done
mkdir -p uploads
(cd "`$new" && find . -type d ! -path ./api ! -path './api/*' -print0) | xargs -0 mkdir -p
(cd "`$new" && find ./assets -type f | sort) > "`$new/assets.txt"
while IFS= read -r f; do mv -f "`$new/`$f" "`$f"; done < "`$new/assets.txt"
if [ ! -d api ]; then
  mv "`$new/api" api
elif ! mv -T --exchange "`$new/api" api 2>/dev/null; then
  # An older server: two renames, a few thousandths of a second apart.
  mv api "`$new/api-old"
  mv "`$new/api" api
fi
(cd "`$new" && find . -type f ! -path './api/*' ! -path './api-old/*' ! -path ./assets.txt ! -path ./index.html && echo ./index.html) > "`$new.txt"
while IFS= read -r f; do mv -f "`$new/`$f" "`$f"; done < "`$new.txt"
find ./assets -type f | sort | comm -23 - "`$new/assets.txt" | while IFS= read -r f; do rm -f "`$f"; done
for old in ~/mdl-backups/$name-[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]-[0-9][0-9][0-9][0-9][0-9][0-9].tar.gz; do
  if [ "`$old" != ~/mdl-backups/$name-`$stamp.tar.gz ]; then rm -f "`$old"; fi
done
echo "Published to ~/$RemoteDir (previous version saved in ~/mdl-backups/$name-`$stamp.tar.gz)"
if [ ! -f mdl-config.php ] && [ ! -f ../mdl-config.php ]; then echo "Reminder: mdl-config.php is missing."; fi
if [ ! -f mdl-secrets.php ] && [ ! -f ../mdl-secrets.php ]; then echo "Reminder: mdl-secrets.php is missing."; fi
"@
    [IO.File]::WriteAllText((Join-Path $tmp 'mdl-deploy.sh'), ($script -replace "`r", ''), (New-Object System.Text.UTF8Encoding($false)))

    Write-Host "Uploading to $target ..."
    & scp @common -P $Port $release (Join-Path $tmp 'mdl-deploy.sh') "${target}:"
    if ($LASTEXITCODE) { throw 'Upload failed' }
    & ssh @common -p $Port $target 'bash ~/mdl-deploy.sh'
    if ($LASTEXITCODE) { throw "Publishing failed on the server (exit $LASTEXITCODE)" }
} finally {
    Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
}
