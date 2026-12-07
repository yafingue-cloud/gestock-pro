# GeStock Pro — Serveur HTTP & Base de Données Partagée Réseau Local (LAN)
# Sans dépendance externe (TCP Socket PowerShell natif, compatible Windows 10/11)
param(
  [int]$Port = 8765,
  [switch]$NoBrowser,
  [switch]$LocalOnly
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$DataDir = Join-Path $Root "data"
$BackupDir = Join-Path $DataDir "backups"
$DbFile = Join-Path $DataDir "gestock-db.json"
$MetaFile = Join-Path $DataDir "gestock-meta.json"

if (-not (Test-Path $DataDir)) { New-Item -ItemType Directory -Path $DataDir -Force | Out-Null }
if (-not (Test-Path $BackupDir)) { New-Item -ItemType Directory -Path $BackupDir -Force | Out-Null }

# Chargement / initialisation des métadonnées de version
$script:DbMeta = @{
  version   = 0
  updatedAt = ""
  updatedBy = ""
}
if (Test-Path $MetaFile) {
  try {
    $loadedMeta = Get-Content -Path $MetaFile -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($loadedMeta) {
      $script:DbMeta.version = [int]$loadedMeta.version
      $script:DbMeta.updatedAt = [string]$loadedMeta.updatedAt
      $script:DbMeta.updatedBy = [string]$loadedMeta.updatedBy
    }
  } catch { }
} elseif (Test-Path $DbFile) {
  $script:DbMeta.version = 1
  $script:DbMeta.updatedAt = (Get-Item $DbFile).LastWriteTimeUtc.ToString("o")
}

function Get-LanUrls {
  param([int]$ListenPort)
  $urls = @()
  try {
    $ips = [System.Net.Dns]::GetHostAddresses([System.Net.Dns]::GetHostName()) |
      Where-Object {
        $_.AddressFamily -eq [System.Net.Sockets.AddressFamily]::InterNetwork -and
        -not [System.Net.IPAddress]::IsLoopback($_) -and
        -not $_.IPAddressToString.StartsWith("169.254.")
      } | Select-Object -ExpandProperty IPAddressToString -Unique
    foreach ($ip in $ips) {
      $urls += "http://${ip}:${ListenPort}/"
    }
  } catch { }
  return $urls
}

function Save-DbMeta {
  $json = $script:DbMeta | ConvertTo-Json -Compress
  [System.IO.File]::WriteAllText($MetaFile, $json, [System.Text.UTF8Encoding]::new($false))
}

function Write-HttpResponse {
  param(
    [System.IO.Stream]$Stream,
    [string]$StatusLine,
    [string]$ContentType,
    [byte[]]$BodyBytes,
    [string]$ExtraHeaders = ""
  )
  if ($null -eq $BodyBytes) { $BodyBytes = [byte[]]@() }
  $cors = "Access-Control-Allow-Origin: *`r`nAccess-Control-Allow-Methods: GET, POST, OPTIONS`r`nAccess-Control-Allow-Headers: Content-Type, X-Gestock-User`r`n"
  $header = "HTTP/1.1 $StatusLine`r`nContent-Type: $ContentType`r`nContent-Length: $($BodyBytes.Length)`r`nCache-Control: no-cache, no-store, must-revalidate`r`n$cors$ExtraHeaders" + "Connection: close`r`n`r`n"
  $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($header)
  $Stream.Write($headerBytes, 0, $headerBytes.Length)
  if ($BodyBytes.Length -gt 0) {
    $Stream.Write($BodyBytes, 0, $BodyBytes.Length)
  }
  $Stream.Flush()
}

function Write-JsonResponse {
  param(
    [System.IO.Stream]$Stream,
    [string]$JsonText,
    [string]$StatusLine = "200 OK"
  )
  $bytes = [System.Text.Encoding]::UTF8.GetBytes($JsonText)
  Write-HttpResponse -Stream $Stream -StatusLine $StatusLine -ContentType "application/json; charset=utf-8" -BodyBytes $bytes
}

function Read-HttpRequest {
  param([System.Net.Sockets.NetworkStream]$Stream)
  $ms = New-Object System.IO.MemoryStream
  $buf = New-Object byte[] 8192
  $headerEndIndex = -1

  # 1. Lire jusqu'au séparateur \r\n\r\n
  while ($headerEndIndex -lt 0) {
    $read = $Stream.Read($buf, 0, $buf.Length)
    if ($read -le 0) { break }
    $ms.Write($buf, 0, $read)
    $arr = $ms.ToArray()
    for ($i = [Math]::Max(0, $arr.Length - $read - 3); $i -le $arr.Length - 4; $i++) {
      if ($arr[$i] -eq 13 -and $arr[$i + 1] -eq 10 -and $arr[$i + 2] -eq 13 -and $arr[$i + 3] -eq 10) {
        $headerEndIndex = $i
        break
      }
    }
    if ($ms.Length -gt 65536 -and $headerEndIndex -lt 0) {
      throw "En-tete HTTP trop volumineux"
    }
  }

  if ($headerEndIndex -lt 0) { return $null }

  $allBytes = $ms.ToArray()
  $headerText = [System.Text.Encoding]::ASCII.GetString($allBytes, 0, $headerEndIndex)
  $lines = $headerText -split "`r`n"
  if ($lines.Length -eq 0) { return $null }

  $reqParts = $lines[0].Split(' ')
  $method = if ($reqParts.Length -ge 1) { $reqParts[0].ToUpperInvariant() } else { "GET" }
  $rawPath = if ($reqParts.Length -ge 2) { $reqParts[1] } else { "/" }

  $headers = @{}
  for ($i = 1; $i -lt $lines.Length; $i++) {
    $colon = $lines[$i].IndexOf(':')
    if ($colon -gt 0) {
      $k = $lines[$i].Substring(0, $colon).Trim().ToLowerInvariant()
      $v = $lines[$i].Substring($colon + 1).Trim()
      $headers[$k] = $v
    }
  }

  $contentLength = 0
  if ($headers.ContainsKey("content-length")) {
    [void][int]::TryParse($headers["content-length"], [ref]$contentLength)
  }
  if ($contentLength -gt 25000000) {
    throw "Corps de requete trop volumineux (>25 Mo)"
  }

  $bodyStart = $headerEndIndex + 4
  $alreadyReadBody = $allBytes.Length - $bodyStart
  $bodyBytes = New-Object byte[] $contentLength

  if ($contentLength -gt 0) {
    $toCopy = [Math]::Min($alreadyReadBody, $contentLength)
    if ($toCopy -gt 0) {
      [Array]::Copy($allBytes, $bodyStart, $bodyBytes, 0, $toCopy)
    }
    $offset = $toCopy
    while ($offset -lt $contentLength) {
      $r = $Stream.Read($bodyBytes, $offset, $contentLength - $offset)
      if ($r -le 0) { break }
      $offset += $r
    }
  }

  return @{
    Method  = $method
    RawPath = $rawPath
    Headers = $headers
    Body    = $bodyBytes
  }
}

$MimeTypes = @{
  ".html" = "text/html; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".json"        = "application/json; charset=utf-8"
  ".webmanifest" = "application/manifest+json; charset=utf-8"
  ".svg"         = "image/svg+xml"
  ".png"  = "image/png"
  ".jpg"  = "image/jpeg"
  ".jpeg" = "image/jpeg"
  ".ico"  = "image/x-icon"
  ".md"   = "text/markdown; charset=utf-8"
  ".csv"  = "text/csv; charset=utf-8"
  ".sql"  = "text/plain; charset=utf-8"
}

$BindIp = if ($LocalOnly) { [System.Net.IPAddress]::Loopback } else { [System.Net.IPAddress]::Any }
$Listener = New-Object System.Net.Sockets.TcpListener($BindIp, $Port)
$Listener.Start()

$LocalUrl = "http://127.0.0.1:$Port/"
$LanUrls = if ($LocalOnly) { @() } else { Get-LanUrls -ListenPort $Port }

Write-Host "=================================================================" -ForegroundColor Cyan
Write-Host "  GeStock Pro — Serveur Multi-Postes & Base Partagee LAN" -ForegroundColor Green
Write-Host "=================================================================" -ForegroundColor Cyan
Write-Host "  Acces sur ce PC          : $LocalUrl" -ForegroundColor White
if ($LanUrls.Count -gt 0) {
  foreach ($u in $LanUrls) {
    Write-Host "  Acces Postes Clients LAN : $u" -ForegroundColor Yellow
  }
} else {
  Write-Host "  Mode                     : Local uniquement (Loopback)" -ForegroundColor DarkYellow
}
Write-Host "  Base de donnees partagee : $DbFile" -ForegroundColor Gray
Write-Host "  Sauvegardes journalieres : $BackupDir" -ForegroundColor Gray
Write-Host "  (Fermez cette fenetre ou appuyez sur Ctrl+C pour arreter)" -ForegroundColor DarkGray
Write-Host "=================================================================" -ForegroundColor Cyan

if (-not $NoBrowser) {
  Start-Process $LocalUrl
}

try {
  while ($true) {
    $Client = $Listener.AcceptTcpClient()
    try {
      $Stream = $Client.GetStream()
      $Stream.ReadTimeout = 10000
      $Stream.WriteTimeout = 10000

      $Req = Read-HttpRequest -Stream $Stream
      if ($null -eq $Req) { continue }

      $Method = $Req.Method
      $CleanPath = ($Req.RawPath -split '\?')[0]

      # Pré-requête CORS OPTIONS
      if ($Method -eq "OPTIONS") {
        Write-HttpResponse -Stream $Stream -StatusLine "204 No Content" -ContentType "text/plain" -BodyBytes ([byte[]]@())
        continue
      }

      # ── API Réseau Local Partagé (/api/*) ────────────────────────────
      if ($CleanPath -eq "/api/health" -and $Method -eq "GET") {
        $payload = @{
          ok         = $true
          mode       = "lan-server"
          serverName = $env:COMPUTERNAME
          port       = $Port
          lanUrls    = @($LanUrls)
          version    = [int]$script:DbMeta.version
          hasState   = (Test-Path $DbFile)
          updatedAt  = $script:DbMeta.updatedAt
          updatedBy  = $script:DbMeta.updatedBy
          dbFile     = "data\gestock-db.json"
        } | ConvertTo-Json -Compress
        Write-JsonResponse -Stream $Stream -JsonText $payload
        continue
      }

      if ($CleanPath -eq "/api/version" -and $Method -eq "GET") {
        $payload = @{
          ok        = $true
          version   = [int]$script:DbMeta.version
          hasState  = (Test-Path $DbFile)
          updatedAt = $script:DbMeta.updatedAt
          updatedBy = $script:DbMeta.updatedBy
        } | ConvertTo-Json -Compress
        Write-JsonResponse -Stream $Stream -JsonText $payload
        continue
      }

      if ($CleanPath -eq "/api/state" -and $Method -eq "GET") {
        if (Test-Path $DbFile) {
          $rawState = [System.IO.File]::ReadAllText($DbFile, [System.Text.Encoding]::UTF8)
          $safeUpdatedAt = ($script:DbMeta.updatedAt -replace '"', '\"')
          $safeUpdatedBy = ($script:DbMeta.updatedBy -replace '"', '\"')
          $json = "{`"ok`":true,`"exists`":true,`"version`":$($script:DbMeta.version),`"updatedAt`":`"$safeUpdatedAt`",`"updatedBy`":`"$safeUpdatedBy`",`"state`":$rawState}"
          Write-JsonResponse -Stream $Stream -JsonText $json
        } else {
          Write-JsonResponse -Stream $Stream -JsonText '{"ok":true,"exists":false,"version":0,"state":null}'
        }
        continue
      }

      if ($CleanPath -eq "/api/state" -and $Method -eq "POST") {
        $bodyText = [System.Text.Encoding]::UTF8.GetString($Req.Body)
        if ([string]::IsNullOrWhiteSpace($bodyText)) {
          Write-JsonResponse -Stream $Stream -JsonText '{"ok":false,"error":"Corps JSON vide"}' -StatusLine "400 Bad Request"
          continue
        }

        # Validation légère + extraction de updatedBy si enveloppe { state, updatedBy }
        $updatedBy = ""
        $stateJsonToWrite = $bodyText.Trim()
        if ($stateJsonToWrite.StartsWith('{"__envelope":true')) {
          $parsedEnv = $stateJsonToWrite | ConvertFrom-Json
          $updatedBy = [string]$parsedEnv.updatedBy
          $stateJsonToWrite = $parsedEnv.state | ConvertTo-Json -Depth 100 -Compress
        } elseif ($Req.Headers.ContainsKey("x-gestock-user")) {
          $updatedBy = [Uri]::UnescapeDataString($Req.Headers["x-gestock-user"])
        }

        if (-not ($stateJsonToWrite.StartsWith('{') -and $stateJsonToWrite.Contains('"settings"') -and $stateJsonToWrite.Contains('"products"'))) {
          Write-JsonResponse -Stream $Stream -JsonText '{"ok":false,"error":"Format etat GeStock invalide"}' -StatusLine "400 Bad Request"
          continue
        }

        # Écriture atomique dans data\gestock-db.json
        $tmpFile = "$DbFile.tmp"
        [System.IO.File]::WriteAllText($tmpFile, $stateJsonToWrite, [System.Text.UTF8Encoding]::new($false))
        [System.IO.File]::Copy($tmpFile, $DbFile, $true)
        Remove-Item -Path $tmpFile -Force -ErrorAction SilentlyContinue

        # Sauvegarde journalière automatique (1 fichier / jour)
        $todaySnap = Join-Path $BackupDir ("gestock-db-" + (Get-Date -Format "yyyy-MM-dd") + ".json")
        if (-not (Test-Path $todaySnap)) {
          [System.IO.File]::Copy($DbFile, $todaySnap, $true)
        }

        $script:DbMeta.version = [int]$script:DbMeta.version + 1
        $script:DbMeta.updatedAt = (Get-Date).ToUniversalTime().ToString("o")
        $script:DbMeta.updatedBy = $updatedBy
        Save-DbMeta

        $resp = @{
          ok        = $true
          version   = [int]$script:DbMeta.version
          updatedAt = $script:DbMeta.updatedAt
        } | ConvertTo-Json -Compress
        Write-JsonResponse -Stream $Stream -JsonText $resp
        continue
      }

      if ($CleanPath -eq "/api/config" -and $Method -eq "GET") {
        # En mode serveur LAN local, pas de config Vercel env — renvoie { configured: false }
        Write-JsonResponse -Stream $Stream -JsonText '{"ok":true,"configured":false,"platform":"lan-server"}'
        continue
      }

      # ── Fichiers statiques de l'application ──────────────────────────
      $RelPath = [Uri]::UnescapeDataString($CleanPath.TrimStart('/'))
      if ([string]::IsNullOrWhiteSpace($RelPath)) { $RelPath = "index.html" }

      # Protection des dossiers/scripts sensibles
      $LowerRel = $RelPath.ToLowerInvariant().Replace('/', '\')
      if ($LowerRel.StartsWith("data\") -or $LowerRel.StartsWith("api\") -or $LowerRel -eq "cloud-config.json" -or $LowerRel.EndsWith(".ps1") -or $LowerRel.EndsWith(".bat")) {
        $b403 = [System.Text.Encoding]::UTF8.GetBytes("403 Forbidden")
        Write-HttpResponse -Stream $Stream -StatusLine "403 Forbidden" -ContentType "text/plain; charset=utf-8" -BodyBytes $b403
        continue
      }

      $FullPath = [System.IO.Path]::GetFullPath((Join-Path $Root $RelPath))
      $InRoot = $FullPath.StartsWith($Root, [System.StringComparison]::OrdinalIgnoreCase)

      if ($InRoot -and (Test-Path $FullPath -PathType Leaf)) {
        $Ext = [System.IO.Path]::GetExtension($FullPath).ToLowerInvariant()
        $ContentType = if ($MimeTypes.ContainsKey($Ext)) { $MimeTypes[$Ext] } else { "application/octet-stream" }
        $Body = [System.IO.File]::ReadAllBytes($FullPath)
        Write-HttpResponse -Stream $Stream -StatusLine "200 OK" -ContentType $ContentType -BodyBytes $Body
      } else {
        $Body = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found")
        Write-HttpResponse -Stream $Stream -StatusLine "404 Not Found" -ContentType "text/plain; charset=utf-8" -BodyBytes $Body
      }
    } catch {
      # Ignorer les connexions fermées prématurément par le navigateur
    } finally {
      $Client.Close()
    }
  }
} finally {
  $Listener.Stop()
}
