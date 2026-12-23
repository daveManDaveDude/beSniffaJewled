# Rotunda's Rush on Android TV

Version **10.4.0** runs on Android TV 12 and newer. The [signed build](BUILD.md#build-a-release) produces `android/build/beSinffaJewled-TV.apk` and its SHA-256 checksum. The APK keeps the original filename. Choose **Update** to keep the board and settings on each TV.

## PS5 controller

Pair the DualSense directly with the TV. The game reads controls locally. No extra app, account or debugging connection is needed to play.

1. Update the controller on the PS5. Keep the existing PS5 pairing and choose a **free slot** for the TV. If the PS5 is the only pairing, it normally uses slot 1.
2. On the TV, open **Settings → Remotes & accessories → Pair accessory**. Unplug the controller. If the lights are on, hold PS until they go out.
3. If slot 2 is free, hold Circle, then hold PS as well for **over five seconds**. When the lights flash twice, release the buttons and confirm only that controller on the TV.
4. To switch later, turn on the destination device and hold **Circle + PS** for the TV in slot 2 or **Triangle + PS** for the PS5 in slot 1. Release at the blink after **about three seconds**. If your slots differ, use [Sony’s button chart](https://www.playstation.com/en-gb/support/hardware/pair-dualsense-controller-bluetooth/).

[Printable pairing and controls guide for all three games](https://github.com/daveManDaveDude/amazingSniffioSisters/blob/main/output/pdf/DualSense-on-BRAVIA.pdf)

Use the left stick or D-pad to move. Select two neighbouring jewels with Cross, or flick the right stick once to swap. Let the stick return to centre between swaps. Circle cancels or goes back. Square shows a hint, Triangle toggles sound, L1 opens powers and R1 opens scores. Options opens the TV game menu. Create opens the guide. If the controller disconnects, the cursor stops. Reconnect with the sticks centred or carry on using the remote. Your board stays in place.

## Open Settings or start a new game

1. Wait for the jewels to settle, then press **Back** on the remote. If a jewel, hint or power was active, Back cancels it first. Press Back again to open the game menu.
2. **Settings** is highlighted. Press **OK** to open it. For a fresh board instead, press **Down** once to **New game**, then **OK**.
3. The confirmation starts on **Keep playing**. Press **Up** to highlight **Start over** and **OK** to begin at level 1.

Starting over replaces this TV’s board, score and starlight. It keeps your settings. To post or remove the old score first, choose **High scores** before starting over. Other devices keep their own boards.

## When the board runs out of moves

Levels 1–16 give you a free shuffle. From level 17 the count beside your level shows the swaps available on the current board. Save a pair of neighbouring specials for tight spots. The wand can make one by placing a Star next to a special.

If no swap remains after the cascades and heart reward, **Game over** opens with **High scores** selected. Press **OK** to open the table. To start again from Game over, press **Down → OK** for **New game**, then **Up → OK** to confirm. **View board** lets you inspect the last layout. Press **OK** on the board to return to the results. The result stays on this TV until you start over.

## Install or update over the home network

For an existing signed installation on a supported BRAVIA, close the game and use the [verified update script](BUILD.md#updating-an-existing-tv). It checks the model, power state, version, app identity and installed file. For a first installation using Android Platform Tools, follow the steps below. Use only the intended TV’s address.

1. On the TV, choose **Settings → System → About → Android TV OS build**. Press OK seven times if developer options are still hidden. Under **System → Developer options** temporarily enable **USB debugging**. Find the TV’s IPv4 address in **About → Status**.
2. On the build PC, open PowerShell in the game’s Git checkout. Run the following commands. Enter the address without a port. Accept the TV’s authorisation prompt for this PC.

```powershell
. .\android\env.ps1
$tv = (Read-Host 'TV IPv4 address') + ':5555'
adb.exe connect $tv
adb.exe -s $tv shell getprop ro.product.model
```

3. Check that the returned model matches the TV in front of you. If the connection failed or the model is wrong, stop. Otherwise install the signed release from the checkout.

```powershell
adb.exe -s $tv install .\android\build\beSinffaJewled-TV.apk
adb.exe disconnect $tv
```

4. Once you see **Success**, turn off USB debugging and open **Home → Apps → Rotunda's Rush**. No cable or ongoing PC connection is needed. If the TV does not offer this connection, use the USB method below.

## Install from a USB stick

1. On the PC, copy **beSinffaJewled-TV.apk** to an ordinary USB stick. Only the APK goes on the stick. Eject it.
2. On the TV, press **Home → Apps**. Open a file manager that can install APKs from USB. If needed, search Google Play on the TV for [X-plore File Manager](https://play.google.com/store/apps/details?id=com.lonelycatgames.Xplore) or another compatible file manager. App availability varies.
3. Insert the stick. If the TV offers to format it for recording or device storage, **cancel**. In the file manager, open the USB drive, select the APK and choose **Install**. If offered a choice, use the Android package installer.
4. If Android asks for permission, choose **Settings** and allow installation from **only that file manager**. Press Back and open the APK again if needed. Confirm **Install**. Keep [Google Play Protect](https://support.google.com/androidtv/answer/12188351?hl=en-GB) on.
5. Select **Open**, or go to **Home → Apps → Rotunda's Rush**. Once installed, switch the file manager’s installation permission back off. Eject the stick. Repeat on the other Sony.

### Where to find the permission
Try [Settings → Privacy → Security and restrictions → Unknown sources → Install unknown apps](https://helpguide.sony.net/tv/iga1/v1/en-142/01-02_05.html). Some Sony menus use [Settings → Apps → Security & Restrictions](https://helpguide.sony.net/tv/kusltnr2/v1/en-003/01-02_05.html). If it is unavailable, check the TV’s owner profile and the exact message. Leave other security settings alone. You don't need network debugging for USB installation.

## Play with the Sony remote

| Button | What happens |
| --- | --- |
| Arrows | The blue outline moves one jewel at a time. Hold an arrow to keep moving. |
| Centre OK | Select the jewel in gold. Move to a neighbour and press OK to swap. OK on the same jewel cancels. |
| Back on the board | Open the game menu. Back first cancels a selection, hint or power if one is active. |
| Left from the first column | When nothing is selected, this opens the controls at Hint. Right moves to the wand and Down from the wand reaches the Settings gear. Move across the lower row with Left and Right. Back returns to play. |
| Inside a menu | Up and Down move between controls. Left and Right adjust settings. OK activates a button or switch. Back returns to the previous menu or the board. |
| Exit game | Press Back on the board and choose **Exit game** with OK to leave the app. |
| OK or Back during a level flight | Skip the flight. |

To hear the cartoon voices without playing a turn, open **Settings**, choose **Cheeky crew** under **Announcer**, then press OK on **Preview**. Each press plays a different reaction. The title badge opens the dedication and presentation credit.

### Switch between Full 3D and Hybrid

**Full 3D** lights all 64 jewels. For **Hybrid**, press **Back → OK** on the board for Settings. Press Down once to **Jewel graphics**, then Left or Right to change it. Choose **Back to game** to resume. Each device remembers the choice.

Hybrid uses 3D for moving or selected ordinary jewels and draws the rest as flat tiles. If WebGL is unavailable, the game shows **2D fallback** and disables the selector until 3D is available again.

### First move on a fresh board
Every new game deals a different layout. From the top left, press **Left → OK** for **Hint**. Press **OK** on the first highlighted jewel, move to the other highlighted jewel and press **OK** again. You can also open **Show hint** from the Back menu. Reopening the app keeps the same board, even before the first move.

## Power-ups and high scores

Press Back and choose **Power-ups**, or move Left past the first column and Right from Hint to the **wand**. It shows your level goal and starlight. Choose a power, then use the arrows and OK to turn a plain jewel into a special. Back cancels for free.

Select the **trophy** to open High scores. Choose the name field with OK and use the on-screen letters. Choose **Done** and then **Post score**. This shares your chosen name, date and score publicly. **Update** lets you change your name. **Remove mine** withdraws the entry and stops automatic updates.

The trophy above your score shows the leading player’s nickname and the best posted score across all devices. Both refresh during play and stay visible offline after the first successful check. A dash means there is no record yet. You can play offline and post when connected again.

Beat the displayed record for fireworks and a special announcement after the last cascade. Press **OK** or **Back** to skip the animation. The letter pad opens automatically. Select letters with the arrows and **OK**. If a name is highlighted, the first letter replaces it. Choose **Done** to post your name, score and date publicly in one step. Press **Back** at the letter pad to skip posting. If the network fails, choose **Done** again when connected or post later from the trophy.

Once you’ve posted, your score updates automatically after each turn. You won’t see more fireworks or name prompts for that entry, even if you regain the lead. You can resume on this TV or reconnect after playing offline. Starting a new game leaves the old entry as posted and waits for a new player to post.

To try the show, open **How to play** and select **Fireworks** beside **Level tunnel**. The preview leaves your board and score alone and skips the name prompt.

## Saves and updates

The app includes the artwork, voices and music. The PC and internet can be off while you play. Each TV has its own board. Browser saves stay separate. If animation feels slow, try **Settings → Gentle motion**.

For a newer signed APK, open it the same way and choose **Update**. Keep the existing app installed to retain its saves. If Android reports a conflicting package or a signature mismatch, stop and check the build. Uninstalling or clearing storage can erase the board.
