# Holdover for iPhone

This folder is a native shell around the existing Holdover web app. The GitHub Pages site is unchanged. On each Xcode build, `index.html` and `scan.js` are copied from the repo root into the app, so the phone runs the same pages with no network for the core flow.

The shell is plain Swift and `WKWebView`. The app is two web files, and a small local server is enough to give those files a secure origin. `WKWebView` leaves the ES module in `index.html` unloaded when the page is opened from a `file://` URL, and the camera needs a secure page. The app serves the bundled files at `http://127.0.0.1:18765`. That address is a secure context, and the fixed port keeps favorites and the last target and load in `localStorage` across launches.

Get Wind and ammo-box reading still need the network. Offline, Get Wind falls back to no wind, and a scan tells you to enter the load by hand.

## Put it on your iPhone

You need a Mac with Xcode. This does not require a paid Apple Developer account.

1. Clone this repo and open `ios/Holdover.xcodeproj` in Xcode.
2. Plug in the iPhone, unlock it, and trust the Mac if asked.
3. Select the Holdover target, open Signing & Capabilities, and choose your Personal Team (your Apple ID).
4. Choose the iPhone as the run destination and press Run.
5. On the phone, open Settings → General → VPN & Device Management and trust the developer app if iOS asks.

A free Apple ID can install the app this way. The install expires after 7 days, and you run it again from Xcode to renew it.

A free Apple ID is enough to install this demo from Xcode. TestFlight and the App Store need the paid Apple Developer Program.

## What the shell turns on

- Camera and photo library, for Scan ammo box and Choose a photo.
- Motion and compass, for the Live button on the aim screen.
- Portrait only, a `#111` launch screen, and the Plain Mark icon.
- The web page already pads for the notch and the home indicator. The web view is edge to edge so that padding still applies.
