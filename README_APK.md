# CHAOS PLANET — Build & Install Android APK from GitHub

1. **Push this project to GitHub** using the **GitHub** button in AI Studio.
2. Open your repository on GitHub and go to the **Actions** tab.
3. Click the running **Build Android APK** workflow (or click **Run workflow** manually if needed).
4. Once it completes with a green checkmark, scroll to **Artifacts** and download **`CHAOS-PLANET-APK`**.
5. Unzip it on your Android phone and tap **`CHAOS-PLANET-debug.apk`** to install! (Allow *"Install unknown apps"* when Android prompts.)

### Notes
- The workflow automatically runs `npm run lint` (`tsc --noEmit`) and `npm run build` before compiling the APK so broken builds fail early.
- Hardware acceleration is enabled for smooth 3D WebGL graphics.
- All game files are bundled locally inside the APK so **Crazy Race** runs completely **offline**.
