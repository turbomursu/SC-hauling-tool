# SC Hauling Planner {{version}}

Plans your Star Citizen hauling contracts: the order of stops for all your accepted contracts, and how to load your
ship's cargo grid at each pickup. It reads the game's `Game.log` while you play and never changes game files.

Use it in one of two ways (the installer asks):

- **Desktop window:** route, cargo plan and contracts in one window on your monitor.
- **MFD screens:** the stops and cargo pages on two MFDs with screens (WinWing MFD1-L and MFD1-R), driven by the MFD
  buttons. A window is still there for setup and fixes.

## Install

1. Download **SC-Hauling-Planner-Setup-{{version}}.exe**.
2. Double-click it. Windows may say *"Windows protected your PC"* because the installer is not signed:
   click **More info**, then **Run anyway**.
3. Choose **Desktop window** or **MFD screens**, then click **Install**. No administrator rights are needed; it installs
   for your Windows account only.

Open **SC Hauling Planner** from the Start menu or the desktop shortcut.

Needs Windows 10 or 11 with Microsoft Edge (both come with Windows). Everything else is included.
The first start needs internet once, to download the Star Citizen place and ship lists (kept for a week).

## First use

1. **Game:** the planner finds the game in the usual place
   (`C:\Program Files\Roberts Space Industries\StarCitizen\LIVE`). If the button at the top says
   *Game.log not found*, click it and choose your game folder (the LIVE folder that holds `Game.log`).
2. **Ship:** type your ship's name and pick it from the list.
3. **Cargo access / off grid…:** tick which sides of each cargo grid have doors, and how many boxes fit outside
   the grids, if you overload.
4. Accept hauling contracts in the game. They appear in the planner on their own.

If a contract shows `? SCU`, open it in the mobiGlas, click **Scan mobiGlas in 5 s** and switch to the game before
the countdown ends. Fix anything else on the **Contracts** tab.

## MFD screens

The MFDs' screens must be connected as Windows displays. The left MFD shows the stops and the right one the cargo
plan. The contracts page lists every contract with its lots, their stops and whether each is to pick up, on board or
done; Prev / Next scroll it. Click **MFDs…** in the window to:

- **Choose the screens.** *Auto* uses the portrait screens, left to right.
- **Assign buttons.** Click an action, then press the MFD button you want for it. Each MFD starts with:

  | Button | Action |
  |---|---|
  | Bottom 1 / Bottom 2 | previous / next stop |
  | Bottom 3 | switch between stops and cargo |
  | Bottom 4 | mark the stop done |
  | Bottom 5 | scan the mobiGlas |
  | Gain rocker | cargo layer up / down |
  | Left 1 | hide / show the planner |
  | Left 2 | contracts page (again: back) |

  A button that is also bound in the game acts in the game too, so pick ones you have not bound.
- **Line up the labels.** Use **Closer** / **Wider** until the labels sit next to the buttons.

The planner keeps running in the tray (notification area) when you close the window. Double-click its icon to open the
window again; to stop the planner, right-click the icon and choose **Exit**.

## Change the mode

Run the installer again and choose the other mode. Your settings and fixes are kept.

## Update

Run the new installer. Your settings and fixes are kept.

## Uninstall

Windows **Settings → Apps**, find **SC Hauling Planner**, **Uninstall**. It asks whether to delete your saved
settings too.

## Portable version (no install)

Unzip **SC-Hauling-Planner-{{version}}-portable.zip** anywhere and run **Hauling Planner.exe**. It opens the desktop
window; for the MFD screens, put a file named `mode.txt` containing `mfd` next to `Hauling Planner.exe`.

## Where things are

- Program: `%LOCALAPPDATA%\Programs\SC Hauling Planner`
- Your settings, fixes and the downloaded lists: `%LOCALAPPDATA%\SC Hauling Planner`
- Log, if something goes wrong: `%LOCALAPPDATA%\SC Hauling Planner\hauling\desktop\app.log`
