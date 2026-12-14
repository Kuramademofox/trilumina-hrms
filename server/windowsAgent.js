export function buildWindowsTrackerPs1(serverBaseUrl, prefillEmail = '') {
  const cleanUrl = String(serverBaseUrl || 'http://localhost:4000').replace(/\/+$/, '');
  const safeEmail = String(prefillEmail || '').replace(/'/g, "''");

  return `param(
  [string]$ServerUrl = '${cleanUrl.replace(/'/g, "''")}',
  [string]$DefaultEmail = '${safeEmail}'
)

$ErrorActionPreference = 'Continue'
$dataDir = Join-Path $env:LOCALAPPDATA 'TriluminaTracker'
if (-not (Test-Path $dataDir)) { New-Item -ItemType Directory -Path $dataDir -Force | Out-Null }
$sessionPath = Join-Path $dataDir 'session.json'
$logPath = Join-Path $dataDir 'tracker.log'

function Write-TrackerLog($msg) {
  try {
    $line = "[{0}] {1}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $msg
    Add-Content -Path $logPath -Value $line -Encoding UTF8
  } catch {}
}

Write-TrackerLog "Starting Trilumina PC Tracker (ServerUrl=$ServerUrl)"

try {
  Add-Type -AssemblyName System.Windows.Forms
  Add-Type -AssemblyName System.Drawing
} catch {
  Write-TrackerLog "Failed loading WinForms/Drawing: $($_.Exception.Message)"
  exit 1
}

try {
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 -bor 3072 -bor 12288
} catch {
  try { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 } catch {}
}

# Optional native Win32 hooks; automatically falls back to pure .NET/Get-Process if ASR/AppLocker blocks csc.exe
$script:nativeOk = $false
try {
  Add-Type @"
using System;
using System.Runtime.InteropServices;
using System.Text;

namespace TriluminaNative {
  [StructLayout(LayoutKind.Sequential)]
  public struct LASTINPUTINFO {
    public uint cbSize;
    public uint dwTime;
  }

  [StructLayout(LayoutKind.Sequential)]
  public struct POINT {
    public int X;
    public int Y;
  }

  public static class Win32 {
    [DllImport("user32.dll")]
    public static extern bool GetLastInputInfo(ref LASTINPUTINFO plii);

    [DllImport("user32.dll")]
    public static extern IntPtr GetForegroundWindow();

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    public static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);

    [DllImport("user32.dll")]
    public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

    [DllImport("user32.dll")]
    public static extern bool GetCursorPos(out POINT lpPoint);

    [DllImport("user32.dll")]
    public static extern short GetAsyncKeyState(int vKey);

    private static readonly bool[] _prevKeys = new bool[256];
    private static bool _keysInit = false;

    public static int CountNewKeyPresses() {
      int presses = 0;
      for (int vk = 8; vk <= 254; vk++) {
        if (vk == 0x10 || vk == 0x11 || vk == 0x12) continue;
        short state = GetAsyncKeyState(vk);
        bool down = (state & 0x8000) != 0;
        bool pressedSince = (state & 0x0001) != 0;
        if (_keysInit && ((down && !_prevKeys[vk]) || (!down && !_prevKeys[vk] && pressedSince))) {
          presses++;
        }
        _prevKeys[vk] = down;
      }
      _keysInit = true;
      return presses;
    }

    public static uint GetIdleMs() {
      LASTINPUTINFO lii = new LASTINPUTINFO();
      lii.cbSize = (uint)Marshal.SizeOf(typeof(LASTINPUTINFO));
      if (!GetLastInputInfo(ref lii)) return 0;
      uint tick = unchecked((uint)Environment.TickCount);
      return unchecked(tick - lii.dwTime);
    }
  }
}
"@
  $script:nativeOk = $true
  Write-TrackerLog "Native Win32 hooks enabled."
} catch {
  $script:nativeOk = $false
  Write-TrackerLog "Native Win32 Add-Type blocked/unavailable; using .NET fallback: $($_.Exception.Message)"
}

function Get-SavedSession {
  if (Test-Path $sessionPath) {
    try { return Get-Content $sessionPath -Raw | ConvertFrom-Json } catch { return $null }
  }
  return $null
}

function Save-Session($obj) {
  $obj | ConvertTo-Json -Depth 4 | Set-Content -Path $sessionPath -Encoding UTF8
}

function Invoke-Api($method, $path, $bodyObj, $token) {
  $headers = @{ 'Content-Type' = 'application/json' }
  if ($token) { $headers['Authorization'] = "Bearer $token" }
  $uri = "$ServerUrl$path"
  $params = @{
    Method = $method
    Uri = $uri
    Headers = $headers
    TimeoutSec = 12
  }
  if ($PSVersionTable.PSVersion.Major -lt 6) {
    $params['UseBasicParsing'] = $true
  }
  if ($bodyObj) {
    $params['Body'] = ($bodyObj | ConvertTo-Json -Depth 6 -Compress)
  }
  return Invoke-RestMethod @params
}

function Show-LoginDialog($defaultEmail, $statusMsg) {
  $form = New-Object System.Windows.Forms.Form
  $form.Text = 'Trilumina PC Tracker - Sign In'
  $form.Width = 400
  $form.Height = 260
  $form.StartPosition = 'CenterScreen'
  $form.FormBorderStyle = 'FixedDialog'
  $form.MaximizeBox = $false
  $form.TopMost = $true

  $lblInfo = New-Object System.Windows.Forms.Label
  $lblInfo.Text = if ($statusMsg) { $statusMsg } else { "Sign in with your @techinfo.co credentials ($ServerUrl)" }
  $lblInfo.SetBounds(18, 14, 350, 34)
  $form.Controls.Add($lblInfo)

  $lblEmail = New-Object System.Windows.Forms.Label
  $lblEmail.Text = 'Work Email'
  $lblEmail.SetBounds(18, 54, 350, 18)
  $form.Controls.Add($lblEmail)

  $txtEmail = New-Object System.Windows.Forms.TextBox
  $txtEmail.Text = $defaultEmail
  $txtEmail.SetBounds(18, 74, 350, 24)
  $form.Controls.Add($txtEmail)

  $lblPwd = New-Object System.Windows.Forms.Label
  $lblPwd.Text = 'Password'
  $lblPwd.SetBounds(18, 108, 350, 18)
  $form.Controls.Add($lblPwd)

  $txtPwd = New-Object System.Windows.Forms.TextBox
  $txtPwd.UseSystemPasswordChar = $true
  $txtPwd.SetBounds(18, 128, 350, 24)
  $form.Controls.Add($txtPwd)

  $btnOk = New-Object System.Windows.Forms.Button
  $btnOk.Text = 'Sign In & Start PC Tracking'
  $btnOk.SetBounds(18, 170, 226, 32)
  $btnOk.DialogResult = [System.Windows.Forms.DialogResult]::OK
  $form.AcceptButton = $btnOk
  $form.Controls.Add($btnOk)

  $btnCancel = New-Object System.Windows.Forms.Button
  $btnCancel.Text = 'Exit'
  $btnCancel.SetBounds(256, 170, 112, 32)
  $btnCancel.DialogResult = [System.Windows.Forms.DialogResult]::Cancel
  $form.Controls.Add($btnCancel)

  if ($form.ShowDialog() -ne [System.Windows.Forms.DialogResult]::OK) { return $null }
  return @{ email = $txtEmail.Text.Trim(); password = $txtPwd.Text }
}

$session = Get-SavedSession
$token = if ($session) { $session.token } else { $null }
$user = if ($session) { $session.user } else { $null }
if ($session -and $session.serverUrl -and $session.serverUrl -ne $ServerUrl) {
  $token = $null
}
if ($DefaultEmail -and $user -and $user.email -and ($user.email.ToLower() -ne $DefaultEmail.ToLower())) {
  Write-TrackerLog "Account mismatch ($($user.email) != $DefaultEmail); prompting sign-in for $DefaultEmail"
  $token = $null
  $user = $null
}

$valid = $false
if ($token) {
  try {
    $me = Invoke-Api 'GET' '/api/auth/me' $null $token
    if ($me -and $me.user) {
      $user = $me.user
      $valid = $true
    }
  } catch {
    $valid = $false
    Write-TrackerLog "Saved session expired or invalid: $($_.Exception.Message)"
  }
}

$loginPrompt = $null
while (-not $valid) {
  $prefill = if ($user -and $user.email) { $user.email } else { $DefaultEmail }
  $creds = Show-LoginDialog $prefill $loginPrompt
  if (-not $creds) { exit 0 }
  try {
    $auth = Invoke-Api 'POST' '/api/auth/login' $creds $null
    $token = $auth.token
    $user = $auth.user
    Save-Session @{ serverUrl = $ServerUrl; token = $token; user = $user }
    $valid = $true
    Write-TrackerLog "Signed in as $($user.email) ($($user.id))"
  } catch {
    $errMsg = $_.Exception.Message
    Write-TrackerLog "Login failed: $errMsg"
    $loginPrompt = if ($errMsg -match '401|Unauthorized|Invalid') { 'Invalid email or password. Try again.' } else { "Cannot reach $ServerUrl. Check internet/VPN and retry." }
  }
}

$script:activeDelta = 0
$script:idleDelta = 0
$script:mouseDelta = 0
$script:keyDelta = 0
$script:lastCursorX = [System.Windows.Forms.Cursor]::Position.X
$script:lastCursorY = [System.Windows.Forms.Cursor]::Position.Y
$script:lastMoveAt = [DateTime]::UtcNow
$script:tickCount = 0
$script:lastScreen = ''
$script:lastApp = 'Desktop'
$script:lastTitle = ''

$notifyIcon = New-Object System.Windows.Forms.NotifyIcon
$notifyIcon.Icon = [System.Drawing.SystemIcons]::Application
$notifyIcon.Visible = $true
$notifyIcon.Text = "Trilumina PC Tracker - $($user.name)"

$menu = New-Object System.Windows.Forms.ContextMenuStrip
$miStatus = $menu.Items.Add("Signed in: $($user.name) ($($user.id))")
$miStatus.Enabled = $false
$miOpen = $menu.Items.Add('Open Trilumina Portal')
$miOpen.Add_Click({ Start-Process $ServerUrl })
$miClockIn = $menu.Items.Add('Clock In')
$miClockIn.Add_Click({
  try {
    $r = Invoke-Api 'POST' '/api/attendance/clock' @{ action = 'in' } $token
    $notifyIcon.ShowBalloonTip(3000, 'Trilumina Clock-In', "Clocked in at $($r.clockInTime) EST", [System.Windows.Forms.ToolTipIcon]::Info)
  } catch {
    $notifyIcon.ShowBalloonTip(3000, 'Trilumina', $_.Exception.Message, [System.Windows.Forms.ToolTipIcon]::Warning)
  }
})
$miClockOut = $menu.Items.Add('Clock Out')
$miClockOut.Add_Click({
  try {
    $r = Invoke-Api 'POST' '/api/attendance/clock' @{ action = 'out' } $token
    $notifyIcon.ShowBalloonTip(3000, 'Trilumina Clock-Out', "Worked $($r.worked) net", [System.Windows.Forms.ToolTipIcon]::Info)
  } catch {
    $notifyIcon.ShowBalloonTip(3000, 'Trilumina', $_.Exception.Message, [System.Windows.Forms.ToolTipIcon]::Warning)
  }
})
$miSignOut = $menu.Items.Add('Switch Account / Sign Out')
$miSignOut.Add_Click({
  if (Test-Path $sessionPath) { Remove-Item $sessionPath -Force }
  $notifyIcon.Visible = $false
  $launchArgs = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', $PSCommandPath)
  Start-Process -FilePath 'powershell.exe' -ArgumentList $launchArgs -WorkingDirectory $dataDir
  [System.Windows.Forms.Application]::Exit()
})
$miExit = $menu.Items.Add('Exit Tracker')
$miExit.Add_Click({
  $notifyIcon.Visible = $false
  [System.Windows.Forms.Application]::Exit()
})
$notifyIcon.ContextMenuStrip = $menu
$notifyIcon.ShowBalloonTip(3500, 'Trilumina PC Tracker Active', "Tracking whole-PC screen & activity for $($user.name)", [System.Windows.Forms.ToolTipIcon]::Info)

$keyTimer = New-Object System.Windows.Forms.Timer
$keyTimer.Interval = 60
$keyTimer.Add_Tick({
  if ($script:nativeOk) {
    try {
      $kp = [TriluminaNative.Win32]::CountNewKeyPresses()
      if ($kp -gt 0) { $script:keyDelta += $kp }
    } catch {}
  }
})
$keyTimer.Start()

$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 2000
$timer.Add_Tick({
  $curPt = [System.Windows.Forms.Cursor]::Position
  $moved = ([Math]::Abs($curPt.X - $script:lastCursorX) -gt 4 -or [Math]::Abs($curPt.Y - $script:lastCursorY) -gt 4)
  if ($moved) {
    $script:mouseDelta += 1
    $script:lastCursorX = $curPt.X
    $script:lastCursorY = $curPt.Y
    $script:lastMoveAt = [DateTime]::UtcNow
  }

  $idleMs = if ($script:nativeOk) {
    [TriluminaNative.Win32]::GetIdleMs()
  } else {
    ([DateTime]::UtcNow - $script:lastMoveAt).TotalMilliseconds
  }

  if ($idleMs -gt 45000) {
    $script:idleDelta += 2
    $curStatus = 'Idle'
  } else {
    $script:activeDelta += 2
    $curStatus = 'Active'
  }

  $appName = 'Desktop'
  $winTitle = ''

  if ($script:nativeOk) {
    $hwnd = [TriluminaNative.Win32]::GetForegroundWindow()
    if ($hwnd -ne [IntPtr]::Zero) {
      $sb = New-Object System.Text.StringBuilder 256
      [TriluminaNative.Win32]::GetWindowText($hwnd, $sb, 256) | Out-Null
      $winTitle = $sb.ToString().Trim()
      [uint32]$procId = 0
      [TriluminaNative.Win32]::GetWindowThreadProcessId($hwnd, [ref]$procId) | Out-Null
      if ($procId -gt 0) {
        $proc = Get-Process -Id $procId -ErrorAction SilentlyContinue
        if ($proc) { $appName = $proc.ProcessName }
      }
      $scr = [System.Windows.Forms.Screen]::FromHandle($hwnd)
      $all = [System.Windows.Forms.Screen]::AllScreens
      $idx = [Array]::IndexOf($all, $scr) + 1
      if ($idx -lt 1) { $idx = 1 }
      $devClean = ($scr.DeviceName -replace '[^A-Za-z0-9_-]', '')
      $prim = if ($scr.Primary) { ' Primary' } else { '' }
      $script:lastScreen = "Screen $idx/$($all.Length) ($devClean $($scr.Bounds.Width)x$($scr.Bounds.Height)$prim)"
    } else {
      $all = [System.Windows.Forms.Screen]::AllScreens
      $script:lastScreen = "Monitors: $($all.Length)"
    }
  } else {
    $scr = [System.Windows.Forms.Screen]::FromPoint($curPt)
    $all = [System.Windows.Forms.Screen]::AllScreens
    $idx = [Array]::IndexOf($all, $scr) + 1
    if ($idx -lt 1) { $idx = 1 }
    $devClean = ($scr.DeviceName -replace '[^A-Za-z0-9_-]', '')
    $prim = if ($scr.Primary) { ' Primary' } else { '' }
    $script:lastScreen = "Screen $idx/$($all.Length) ($devClean $($scr.Bounds.Width)x$($scr.Bounds.Height)$prim)"
    $fgProc = Get-Process | Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero -and $_.MainWindowTitle } | Select-Object -First 1
    if ($fgProc) {
      $appName = $fgProc.ProcessName
      $winTitle = $fgProc.MainWindowTitle.Trim()
    }
  }

  $script:lastApp = $appName
  $script:lastTitle = if ($winTitle.Length -gt 110) { $winTitle.Substring(0, 110) } else { $winTitle }
  $trayStr = "Trilumina | $curStatus | $appName"
  $notifyIcon.Text = $trayStr.Substring(0, [Math]::Min(62, $trayStr.Length))

  $script:tickCount += 1
  if ($script:tickCount -ge 2) {
    $script:tickCount = 0
    $payload = @{
      employeeId = $user.id
      activeSecondsDelta = $script:activeDelta
      idleSecondsDelta = $script:idleDelta
      mouseEventsDelta = $script:mouseDelta
      keyEventsDelta = $script:keyDelta
      status = $curStatus
      activeApp = $script:lastApp
      windowTitle = $script:lastTitle
      screenInfo = $script:lastScreen
      deviceHost = "$($env:COMPUTERNAME) ($($env:USERNAME))"
      trackerSource = 'PC Agent'
    }
    try {
      $res = Invoke-Api 'POST' '/api/wfh/heartbeat' $payload $token
      $script:activeDelta = 0
      $script:idleDelta = 0
      $script:mouseDelta = 0
      $script:keyDelta = 0
      if ($res -and $res.reason) {
        $miStatus.Text = "$($user.name) | $($res.reason)"
      } else {
        $miStatus.Text = "$($user.name) | $curStatus | $($script:lastApp)"
      }
    } catch {
      Write-TrackerLog "Heartbeat post error: $($_.Exception.Message)"
    }
  }
})
$timer.Start()
[System.Windows.Forms.Application]::Run()
`.replace(/\r?\n/g, '\r\n');
}

export function buildWindowsInstallerPs1(serverBaseUrl, prefillEmail = '') {
  const cleanUrl = String(serverBaseUrl || 'http://localhost:4000').replace(/\/+$/, '');
  const safeEmail = String(prefillEmail || '').replace(/'/g, "''");
  const emailQuery = safeEmail ? `&email=${encodeURIComponent(prefillEmail)}` : '';

  return `$ErrorActionPreference = 'Stop'
try {
$ServerUrl = '${cleanUrl.replace(/'/g, "''")}'
$DefaultEmail = '${safeEmail}'

Write-Host ""
Write-Host "=== Installing Trilumina PC Tracker ===" -ForegroundColor Cyan

try {
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 -bor 3072 -bor 12288
} catch {
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
}

$dataDir = Join-Path $env:LOCALAPPDATA 'TriluminaTracker'
if (-not (Test-Path $dataDir)) {
  New-Item -ItemType Directory -Path $dataDir -Force | Out-Null
}
$agentPath = Join-Path $dataDir 'agent.ps1'

# Stop any running tracker from an older install before updating
Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -like '*TriluminaTracker\\agent.ps1*' } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }

$scriptUrl = "$ServerUrl/api/agent/tracker.ps1?server=$([Uri]::EscapeDataString($ServerUrl))${emailQuery}"
Write-Host "Downloading tracker script from $ServerUrl ..."
Invoke-WebRequest -Uri $scriptUrl -OutFile $agentPath -UseBasicParsing -TimeoutSec 20
Unblock-File -Path $agentPath -ErrorAction SilentlyContinue

# Create Desktop & Start Menu shortcuts for one-click launch anytime
try {
  $wsh = New-Object -ComObject WScript.Shell
  $args = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \`"$agentPath\`""
  $desktopLnk = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Trilumina PC Tracker.lnk'
  $startMenuDir = Join-Path ([Environment]::GetFolderPath('Programs')) 'Trilumina'
  if (-not (Test-Path $startMenuDir)) { New-Item -ItemType Directory -Path $startMenuDir -Force | Out-Null }
  $startLnk = Join-Path $startMenuDir 'Trilumina PC Tracker.lnk'

  foreach ($lnkPath in @($desktopLnk, $startLnk)) {
    $sc = $wsh.CreateShortcut($lnkPath)
    $sc.TargetPath = 'powershell.exe'
    $sc.Arguments = $args
    $sc.WorkingDirectory = $dataDir
    $sc.Description = 'Trilumina Whole-PC Screen Time & Activity Tracker'
    $sc.Save()
  }
  Write-Host "Created Desktop & Start Menu shortcut: Trilumina PC Tracker" -ForegroundColor Green
} catch {
  Write-Host "Note: Shortcut creation skipped ($($_.Exception.Message))" -ForegroundColor Yellow
}

Write-Host "Launching Trilumina PC Tracker..." -ForegroundColor Green
$launchArgs = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', $agentPath)
Start-Process -FilePath 'powershell.exe' -ArgumentList $launchArgs -WorkingDirectory $dataDir
Write-Host "Done! Look for the Trilumina tray icon near your Windows clock (and Desktop shortcut)." -ForegroundColor Cyan
Start-Sleep -Seconds 2
} catch {
  Write-Host ""
  Write-Host "Install error: $($_.Exception.Message)" -ForegroundColor Red
  Read-Host "Press Enter to close"
  exit 1
}
`.replace(/\r?\n/g, '\r\n');
}
