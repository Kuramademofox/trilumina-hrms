export function buildWindowsTrackerBat(serverBaseUrl) {
  const cleanUrl = String(serverBaseUrl || 'http://localhost:4000').replace(/\/+$/, '');

  const psScript = `
param([string]$ServerUrl = '${cleanUrl.replace(/'/g, "''")}')

$ErrorActionPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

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

$dataDir = Join-Path $env:LOCALAPPDATA 'TriluminaTracker'
if (-not (Test-Path $dataDir)) { New-Item -ItemType Directory -Path $dataDir -Force | Out-Null }
$sessionPath = Join-Path $dataDir 'session.json'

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
  if ($bodyObj) {
    $json = $bodyObj | ConvertTo-Json -Depth 6 -Compress
    return Invoke-RestMethod -Method $method -Uri $uri -Headers $headers -Body $json -TimeoutSec 10
  } else {
    return Invoke-RestMethod -Method $method -Uri $uri -Headers $headers -TimeoutSec 10
  }
}

function Show-LoginDialog($defaultEmail, $statusMsg) {
  $form = New-Object System.Windows.Forms.Form
  $form.Text = 'Trilumina PC Tracker - Sign In'
  $form.Width = 390
  $form.Height = 250
  $form.StartPosition = 'CenterScreen'
  $form.FormBorderStyle = 'FixedDialog'
  $form.MaximizeBox = $false
  $form.TopMost = $true

  $lblInfo = New-Object System.Windows.Forms.Label
  $lblInfo.Text = if ($statusMsg) { $statusMsg } else { "Sign in with your @techinfo.co credentials ($ServerUrl)" }
  $lblInfo.SetBounds(18, 14, 340, 32)
  $form.Controls.Add($lblInfo)

  $lblEmail = New-Object System.Windows.Forms.Label
  $lblEmail.Text = 'Work Email'
  $lblEmail.SetBounds(18, 52, 340, 18)
  $form.Controls.Add($lblEmail)

  $txtEmail = New-Object System.Windows.Forms.TextBox
  $txtEmail.Text = $defaultEmail
  $txtEmail.SetBounds(18, 72, 340, 24)
  $form.Controls.Add($txtEmail)

  $lblPwd = New-Object System.Windows.Forms.Label
  $lblPwd.Text = 'Password'
  $lblPwd.SetBounds(18, 106, 340, 18)
  $form.Controls.Add($lblPwd)

  $txtPwd = New-Object System.Windows.Forms.TextBox
  $txtPwd.UseSystemPasswordChar = $true
  $txtPwd.SetBounds(18, 126, 340, 24)
  $form.Controls.Add($txtPwd)

  $btnOk = New-Object System.Windows.Forms.Button
  $btnOk.Text = 'Sign In & Start PC Tracking'
  $btnOk.SetBounds(18, 166, 220, 32)
  $btnOk.DialogResult = [System.Windows.Forms.DialogResult]::OK
  $form.AcceptButton = $btnOk
  $form.Controls.Add($btnOk)

  $btnCancel = New-Object System.Windows.Forms.Button
  $btnCancel.Text = 'Exit'
  $btnCancel.SetBounds(250, 166, 108, 32)
  $btnCancel.DialogResult = [System.Windows.Forms.DialogResult]::Cancel
  $form.Controls.Add($btnCancel)

  if ($form.ShowDialog() -ne [System.Windows.Forms.DialogResult]::OK) { return $null }
  return @{ email = $txtEmail.Text.Trim(); password = $txtPwd.Text }
}

$session = Get-SavedSession
$token = if ($session) { $session.token } else { $null }
$user = if ($session) { $session.user } else { $null }

$valid = $false
if ($token) {
  try {
    $me = Invoke-Api 'GET' '/api/auth/me' $null $token
    if ($me -and $me.user) {
      $user = $me.user
      $valid = $true
    }
  } catch { $valid = $false }
}

$loginPrompt = $null
while (-not $valid) {
  $creds = Show-LoginDialog $(if ($user) { $user.email } else { '' }) $loginPrompt
  if (-not $creds) { exit 0 }
  try {
    $auth = Invoke-Api 'POST' '/api/auth/login' $creds $null
    $token = $auth.token
    $user = $auth.user
    Save-Session @{ serverUrl = $ServerUrl; token = $token; user = $user }
    $valid = $true
  } catch {
    $loginPrompt = 'Invalid email or password. Try again.'
  }
}

$script:activeDelta = 0
$script:idleDelta = 0
$script:mouseDelta = 0
$script:lastPt = New-Object TriluminaNative.POINT
[TriluminaNative.Win32]::GetCursorPos([ref]$script:lastPt) | Out-Null
$script:tickCount = 0
$script:lastScreen = ''
$script:lastApp = ''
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
    $notifyIcon.ShowBalloonTip(3000, 'Trilumina Clock-In', "Clocked in at $($r.clockInTime) IST", [System.Windows.Forms.ToolTipIcon]::Info)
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
$miSignOut = $menu.Items.Add('Sign Out & Exit')
$miSignOut.Add_Click({
  if (Test-Path $sessionPath) { Remove-Item $sessionPath -Force }
  $notifyIcon.Visible = $false
  [System.Windows.Forms.Application]::Exit()
})
$miExit = $menu.Items.Add('Exit Tracker')
$miExit.Add_Click({
  $notifyIcon.Visible = $false
  [System.Windows.Forms.Application]::Exit()
})
$notifyIcon.ContextMenuStrip = $menu
$notifyIcon.ShowBalloonTip(3500, 'Trilumina PC Tracker Active', "Tracking whole-PC screen & activity for $($user.name)", [System.Windows.Forms.ToolTipIcon]::Info)

$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 2000
$timer.Add_Tick({
  $idleMs = [TriluminaNative.Win32]::GetIdleMs()
  if ($idleMs -gt 45000) {
    $script:idleDelta += 2
    $curStatus = 'Idle'
  } else {
    $script:activeDelta += 2
    $curStatus = 'Active'
  }

  $pt = New-Object TriluminaNative.POINT
  if ([TriluminaNative.Win32]::GetCursorPos([ref]$pt)) {
    if ([Math]::Abs($pt.X - $script:lastPt.X) -gt 4 -or [Math]::Abs($pt.Y - $script:lastPt.Y) -gt 4) {
      $script:mouseDelta += 1
      $script:lastPt = $pt
    }
  }

  $hwnd = [TriluminaNative.Win32]::GetForegroundWindow()
  $appName = 'Desktop'
  $winTitle = ''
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

  $script:lastApp = $appName
  $script:lastTitle = if ($winTitle.Length -gt 110) { $winTitle.Substring(0, 110) } else { $winTitle }
  $trayStr = "Trilumina | $curStatus | $appName"
  $notifyIcon.Text = $trayStr.Substring(0, [Math]::Min(62, $trayStr.Length))

  $script:tickCount += 1
  if ($script:tickCount -ge 7) {
    $script:tickCount = 0
    $payload = @{
      activeSecondsDelta = $script:activeDelta
      idleSecondsDelta = $script:idleDelta
      mouseEventsDelta = $script:mouseDelta
      keyEventsDelta = 0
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
      if ($res -and $res.reason) {
        $miStatus.Text = "$($user.name) | $($res.reason)"
      } else {
        $miStatus.Text = "$($user.name) | $curStatus | $($script:lastApp)"
      }
    } catch {
      # Keep deltas for next flush
    }
  }
})
$timer.Start()
[System.Windows.Forms.Application]::Run()
`.trim();

  const headerLines = [
    '@echo off',
    'setlocal',
    'set "DIR=%LOCALAPPDATA%\\TriluminaTracker"',
    'if not exist "%DIR%" mkdir "%DIR%"',
    'more +8 "%~f0" > "%DIR%\\agent.ps1"',
    'start "" powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%DIR%\\agent.ps1"',
    'echo Trilumina PC Tracker launched in your system tray (bottom-right clock area).',
    'exit /b 0',
  ];

  return `${headerLines.join('\r\n')}\r\n${psScript.replace(/\r?\n/g, '\r\n')}\r\n`;
}
