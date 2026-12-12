# Shows the planner's MFD pages (hauling-l.png, hauling-r.png) full width on the MFD screens, and the tray icon.
# Started by app.mjs in MFD mode; ends when the program ends. Never takes the keyboard focus from the game.
#   -Out      the folder with the pages, settings.json (screens: { L: 'auto'|'none'|'X,Y,W,H', R: ... }) and the flags
#   -AppPid   the program; this ends when it does
#   -Icon     a program whose icon the tray shows (Hauling Planner.exe); default: the Windows application icon
# Writes screens.json (the connected screens and which one each MFD uses) for the planner window.
# Tray: Open planner window (writes open.flag), Exit (writes exit.flag; the program then ends).
param([Parameter(Mandatory)][string]$Out, [Parameter(Mandatory)][int]$AppPid, [string]$Icon)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type -ReferencedAssemblies System.Windows.Forms -TypeDefinition @'
using System.Windows.Forms;
public class MfdPageForm : Form {
  protected override bool ShowWithoutActivation { get { return true; } }
  protected override CreateParams CreateParams { get { CreateParams p = base.CreateParams; p.ExStyle |= 0x08000000 | 0x80; return p; } } // no activate, tool window
}
'@
$roles = [ordered]@{ L = @{ Name = 'MFD LEFT'; Png = Join-Path $Out 'hauling-l.png' }; R = @{ Name = 'MFD RIGHT'; Png = Join-Path $Out 'hauling-r.png' } }
$settingsFile = Join-Path $Out 'settings.json'; $screensFile = Join-Path $Out 'screens.json'; $layoutFile = Join-Path $Out 'auto-screens.json'
function Get-Key($s) { '{0},{1},{2},{3}' -f $s.Bounds.X, $s.Bounds.Y, $s.Bounds.Width, $s.Bounds.Height }
function Get-Choice($r) {
  try { $c = (Get-Content $settingsFile -Raw | ConvertFrom-Json).screens.$r; if ($c) { return [string]$c } } catch { }
  'auto'
}

# Screens chosen in the window, else (Auto) the portrait screens left to right; one portrait screen keeps its last role.
function Get-Targets {
  $all = [System.Windows.Forms.Screen]::AllScreens
  $t = @{}; $taken = @(); $auto = @()
  foreach ($r in $roles.Keys) {
    $c = Get-Choice $r
    if ($c -eq 'none') { continue }
    if ($c -eq 'auto') { $auto += $r; continue }
    $s = $all | Where-Object { (Get-Key $_) -eq $c } | Select-Object -First 1
    if ($s -and $taken -notcontains $s.DeviceName) { $t[$r] = $s; $taken += $s.DeviceName }
  }
  $portrait = @($all | Where-Object { $_.Bounds.Height -gt $_.Bounds.Width -and $taken -notcontains $_.DeviceName } | Sort-Object { $_.Bounds.X }, { $_.Bounds.Y })
  if ($auto.Count -eq 1) { if ($portrait.Count) { $t[$auto[0]] = if ($auto[0] -eq 'L') { $portrait[0] } else { $portrait[-1] } } }
  elseif ($auto.Count -eq 2) {
    if ($portrait.Count -ge 2) {
      $t.L = $portrait[0]; $t.R = $portrait[1]
      $saved = @{ L = (Get-Key $t.L); R = (Get-Key $t.R) } | ConvertTo-Json -Compress
      if (-not (Test-Path $layoutFile) -or (Get-Content $layoutFile -Raw) -ne $saved) { Set-Content $layoutFile $saved -NoNewline }
    } elseif ($portrait.Count -eq 1 -and (Test-Path $layoutFile)) {
      $saved = Get-Content $layoutFile -Raw | ConvertFrom-Json
      foreach ($r in 'L', 'R') { if ($saved.$r -eq (Get-Key $portrait[0])) { $t[$r] = $portrait[0] } }
    }
  }
  $t
}

$script:forms = @{}
function New-PageForm($role, $screen) {
  $b = $screen.Bounds
  $f = New-Object MfdPageForm
  $f.FormBorderStyle = 'None'; $f.StartPosition = 'Manual'; $f.Bounds = $b; $f.BackColor = 'Black'; $f.ShowInTaskbar = $false
  $f.TopMost = $true; $f.Text = "$($roles[$role].Name) hauling"
  $pic = New-Object System.Windows.Forms.PictureBox
  $pic.SizeMode = 'Zoom'; $pic.SetBounds(0, [Math]::Max(0, $b.Height - $b.Width), $b.Width, [Math]::Min($b.Width, $b.Height)) # square page at the bottom
  $f.Controls.Add($pic)
  $f.Show()
  @{ Form = $f; Pic = $pic; Key = (Get-Key $screen); Stamp = $null }
}
function Update-Image($entry, $png) {
  if (-not (Test-Path $png)) { return }
  $stamp = (Get-Item $png).LastWriteTimeUtc.Ticks
  if ($entry.Stamp -eq $stamp) { return }
  try {
    $bytes = [System.IO.File]::ReadAllBytes($png) # not Image.FromFile, which keeps the file locked
    $img = [System.Drawing.Image]::FromStream((New-Object System.IO.MemoryStream(, $bytes)))
    $old = $entry.Pic.Image; $entry.Pic.Image = $img; if ($old) { $old.Dispose() }
    $entry.Stamp = $stamp
  } catch { } # being replaced; next tick
}
function Update-Screens {
  $t = Get-Targets
  foreach ($r in $roles.Keys) {
    $e = $script:forms[$r]; $s = $t[$r]
    if ($e -and (-not $s -or $e.Key -ne (Get-Key $s))) { $e.Form.Close(); $e.Form.Dispose(); $script:forms.Remove($r) }
    if ($s -and -not $script:forms[$r]) { $script:forms[$r] = New-PageForm $r $s }
  }
  $list = @([System.Windows.Forms.Screen]::AllScreens | ForEach-Object {
      [ordered]@{ key = (Get-Key $_); name = ($_.DeviceName -replace '^\\\\\.\\', ''); width = $_.Bounds.Width; height = $_.Bounds.Height
        x = $_.Bounds.X; y = $_.Bounds.Y; primary = $_.Primary; portrait = ($_.Bounds.Height -gt $_.Bounds.Width) } })
  $json = [ordered]@{ screens = $list; used = [ordered]@{ L = $(if ($t.L) { Get-Key $t.L } else { $null }); R = $(if ($t.R) { Get-Key $t.R } else { $null }) } } | ConvertTo-Json -Depth 4 -Compress
  if (-not (Test-Path $screensFile) -or (Get-Content $screensFile -Raw) -ne $json) { Set-Content $screensFile $json -NoNewline }
}

$script:quitting = $false
function Exit-Screens {
  if ($script:quitting) { return }
  $script:quitting = $true
  $timer.Stop()
  foreach ($e in @($script:forms.Values)) { $e.Form.Close(); $e.Form.Dispose() }
  $tray.Visible = $false; $tray.Dispose()
  [System.Windows.Forms.Application]::ExitThread()
}
$tray = New-Object System.Windows.Forms.NotifyIcon
$tray.Icon = [System.Drawing.SystemIcons]::Application
if ($Icon -and (Test-Path $Icon)) { try { $tray.Icon = [System.Drawing.Icon]::ExtractAssociatedIcon($Icon) } catch { } }
$tray.Text = 'SC Hauling Planner (MFDs)'; $tray.Visible = $true
$menu = New-Object System.Windows.Forms.ContextMenuStrip
$menu.Items.Add('Open planner window', $null, { Set-Content (Join-Path $Out 'open.flag') '' }) | Out-Null
$menu.Items.Add('-') | Out-Null
$menu.Items.Add('Exit', $null, { Set-Content (Join-Path $Out 'exit.flag') ''; Exit-Screens }) | Out-Null
$tray.ContextMenuStrip = $menu
$tray.Add_DoubleClick({ Set-Content (Join-Path $Out 'open.flag') '' })

$script:tick = 0
$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 400
$timer.Add_Tick({
    if ($script:quitting) { return }
    if (-not (Get-Process -Id $AppPid -ErrorAction SilentlyContinue)) { Exit-Screens; return }
    if ($script:tick++ % 5 -eq 0) { try { Update-Screens } catch { } } # screens and choices every 2 s
    foreach ($r in @($script:forms.Keys)) { Update-Image $script:forms[$r] $roles[$r].Png }
  })
Update-Screens
$timer.Start()
[System.Windows.Forms.Application]::Run()
