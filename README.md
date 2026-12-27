# Crumb

A mobile, offline-capable practice sampler for the PO-33 K.O! This is an unofficial project.

[Open the sampler](https://po33.vercel.app/) · [Start Beat school](https://po33.vercel.app/#learn)

Tap the display for the control guide and audio import. Tap **learn** for 16 hands-on lessons on sampling, sequencing, effects and sound design. Lessons use a temporary song. To practice a two-button combination with one finger, open the hint and enable **One-finger mode**.

## Run locally

The app is static. It needs no build step, dependencies or API keys. From the project root, run

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Open [localhost:8080](http://localhost:8080/) and tap a pad to start audio. For testing on a phone, use the HTTPS deployment so the microphone, audio worklet and offline cache are available.

## Storage and updates

The browser saves the song and recordings in IndexedDB and lesson progress in local storage. Each browser and site address has its own data. The starter sounds are synthesized on the device.

When shipping changes, update the cache version in `sw.js` and include new runtime assets in `FILES`. Vercel serves the project root. After deploying, open the site online, reload, then check that the sampler and a lesson work offline.
