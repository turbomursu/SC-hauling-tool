# Starts the read-only HID reader for the MFD buttons (buttons.mjs launches this).
$ErrorActionPreference = 'Stop'
Add-Type -Path (Join-Path $PSScriptRoot 'HidReader.cs')
[ScHidReader]::Run()
