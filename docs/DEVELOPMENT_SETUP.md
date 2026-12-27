# Development Setup (Windows + Android)

## Supported workflow

Use Windows as the primary development machine. Use an Android device for installation, layout, network, accessibility and real-device testing.

The actual application framework and dependency versions will be pinned in the relevant project files when Stage 1 begins. Do not install arbitrary global versions as a substitute for project lockfiles.

## Windows prerequisites

Install and verify:
- Git
- Visual Studio Code
- Python version selected by the backend project
- Node.js LTS selected by the web project
- Flutter SDK and Android SDK when Android implementation begins
- Android Studio or Android SDK command-line tools for emulator/device tooling

Use official vendor installation instructions. Avoid committing local configuration files or credentials.

## Clone and inspect

```powershell
git clone https://github.com/sliderides4-boop/FLIXIO.git
cd FLIXIO
git fetch origin
git branch -a
git checkout chore/foundation-docs
code .
```

If the branch is not yet available locally, use:

```powershell
git switch --track origin/chore/foundation-docs
```

## Android device testing

1. Enable Developer options and USB debugging only on a device you own or are authorized to test.
2. Connect the device and verify it is visible to the Android tooling.
3. Build and install a debug build only after the Flutter app is added.
4. Test on mobile data and Wi-Fi, including interrupted connections.
5. Verify permission prompts, notifications, keyboard behavior, screen sizes and accessibility.
6. Do not use real personal data in development fixtures.

## Secrets

- Keep local secrets in ignored environment files.
- Commit only a template file with placeholder names and no real values.
- Never paste tokens, passwords or private keys into issues, chats, screenshots or commits.
- Rotate any credential that is accidentally exposed.

## Pull request workflow

```powershell
git switch -c feat/short-description
git status
git add .
git commit -m "feat: describe the change"
git push -u origin feat/short-description
```

Open a pull request into `main`. Include tests, known limitations, security/privacy impact and rollback notes. Do not push directly to `main`.

## Current limitation

This repository currently contains foundation documentation only. No backend, web or Android app can be run yet. Setup commands for those applications will be added with Stage 1.
