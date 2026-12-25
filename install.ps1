# Installs ACPAR for the current user on Windows 10 or 11. In PowerShell:
#
#   irm https://raw.githubusercontent.com/shareweaver/acpar-reference/main/install.ps1 | iex
#
# It needs no administrator rights. It puts the program, your settings and your keys in .acpar in your
# user folder, and adds .acpar\bin to your own PATH so that "acpar" works in new windows.
# It downloads the program from GitHub and, only if you have no Node.js 20 or newer, a private copy
# of Node.js from nodejs.org. Run it again to update: settings and keys stay.
# To remove everything, delete the .acpar folder, and .acpar\bin from your PATH.

function Install-Acpar {
  $ErrorActionPreference = 'Stop'
  $ProgressPreference = 'SilentlyContinue'   # The progress bar makes downloads very slow in Windows PowerShell.
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

  $acparHome = if ($env:ACPAR_HOME) { $env:ACPAR_HOME } else { Join-Path $HOME '.acpar' }
  $source = if ($env:ACPAR_SOURCE) { $env:ACPAR_SOURCE } else { 'https://codeload.github.com/shareweaver/acpar-reference/zip/refs/heads/main' }
  $work = Join-Path $acparHome ('installing-' + [guid]::NewGuid().ToString('N'))
  New-Item -ItemType Directory -Force -Path $work | Out-Null

  function Test-Node($node) {
    try { $version = & $node --version } catch { return $false }
    return ($version -match '^v(\d+)\.') -and ([int]$Matches[1] -ge 20)
  }
  function Move-Into($from, $to) {
    if (Test-Path -LiteralPath $to) { Remove-Item -LiteralPath $to -Recurse -Force }
    Move-Item -LiteralPath $from -Destination $to
  }

  try {
    $ownNode = Join-Path (Join-Path $acparHome 'node') 'node.exe'
    if (Test-Node 'node') { $node = 'node' }
    else {
      $node = $ownNode
      if (-not (Test-Node $ownNode)) {
        $chip = if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64') { 'arm64' } else { 'x64' }
        $from = 'https://nodejs.org/dist/latest-v24.x'
        $sums = Join-Path $work 'sums'
        Invoke-WebRequest -UseBasicParsing "$from/SHASUMS256.txt" -OutFile $sums
        $line = Get-Content -LiteralPath $sums | Where-Object { $_ -match "^[0-9a-f]{64}  node-v[0-9.]+-win-$chip\.zip$" }
        if (-not $line) { throw "nodejs.org has no copy for win-$chip." }
        $sum, $file = $line -split '\s+'
        Write-Host "Downloading a private copy of Node.js ($file)..."
        $zip = Join-Path $work $file
        Invoke-WebRequest -UseBasicParsing "$from/$file" -OutFile $zip
        if ((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne $sum) { throw 'the Node.js download is damaged.' }
        Expand-Archive -LiteralPath $zip -DestinationPath (Join-Path $work 'node')
        $unpacked = @(Get-ChildItem -LiteralPath (Join-Path $work 'node') -Directory)[0].FullName
        Move-Into $unpacked (Join-Path $acparHome 'node')
        if (-not (Test-Node $ownNode)) { throw 'Node.js does not run on this computer.' }
      }
    }

    Write-Host 'Downloading ACPAR...'
    $zip = Join-Path $work 'acpar.zip'
    Invoke-WebRequest -UseBasicParsing $source -OutFile $zip
    Expand-Archive -LiteralPath $zip -DestinationPath (Join-Path $work 'app')
    $app = @(Get-ChildItem -LiteralPath (Join-Path $work 'app') -Directory)[0].FullName
    if (-not (Test-Path -LiteralPath (Join-Path (Join-Path $app 'acpar') 'easy.js'))) { throw 'the ACPAR download is incomplete.' }
    $updating = Test-Path -LiteralPath (Join-Path $acparHome 'app')
    Move-Into $app (Join-Path $acparHome 'app')

    # %~dp0 is the folder of the command itself, so an unusual user name cannot break it.
    $bin = Join-Path $acparHome 'bin'
    New-Item -ItemType Directory -Force -Path $bin | Out-Null
    $program = if ($node -eq 'node') { 'node' } else { '"%~dp0..\node\node.exe"' }
    Set-Content -LiteralPath (Join-Path $bin 'acpar.cmd') -Encoding ASCII -Value @('@echo off', 'setlocal', 'set "ACPAR_HOME=%~dp0.."', "$program `"%~dp0..\app\acpar\easy.js`" %*")

    if ($env:OS -eq 'Windows_NT') {
      # Read and written in raw form, so that entries such as %USERPROFILE%\... stay as they are.
      $key = [Microsoft.Win32.Registry]::CurrentUser.CreateSubKey('Environment')
      $path = [string]$key.GetValue('Path', '', 'DoNotExpandEnvironmentNames')
      if (($path -split ';') -notcontains $bin) {
        $kind = if ($path) { $key.GetValueKind('Path') } else { 'ExpandString' }
        $key.SetValue('Path', ((@($path.TrimEnd(';'), $bin) | Where-Object { $_ }) -join ';'), $kind)
        # Clearing a variable that does not exist tells Windows that the settings changed.
        [Environment]::SetEnvironmentVariable('ACPAR_REFRESH', $null, 'User')
      }
      $key.Close()
    }
    if (($env:Path -split ';') -notcontains $bin) { $env:Path = "$env:Path;$bin" }

    Write-Host ''
    $env:ACPAR_HOME = $acparHome
    & $node (Join-Path (Join-Path (Join-Path $acparHome 'app') 'acpar') 'easy.js') setup
    if ($LASTEXITCODE -ne 0) { throw 'setup did not finish. The reason is above.' }
    Write-Host "`nInstalled. Now run:  acpar start"
    if ($updating) { Write-Host 'If ACPAR is running, stop it first, so that the new version starts.' }
  }
  catch { Write-Host "Not installed: $($_.Exception.Message)" -ForegroundColor Red }
  finally { Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue }
}

Install-Acpar
