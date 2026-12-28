# PO-33

<a href="https://pauabella.com/vibecoding/po33/"><img src="docs/po33.jpg" width="480" alt="Open PO-33"></a>

I really like teenage engineering pocket operators and I’ve wanted to buy a [PO-33](https://teenage.engineering/store/po-33) for a while. I built my own version over Christmas so I could start practicing on my phone.

[try it here](https://pauabella.com/vibecoding/po33/)

I also vibecoded a Duolingo-style learning mode. You work through 16 short lessons using the same pads and knobs, with a quick quiz at the end of each one.

[try it here](https://pauabella.com/vibecoding/po33/#learn)

<details>
<summary>Run locally</summary>

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Open [localhost:8080](http://localhost:8080/) and tap a pad. Samples, patterns and lesson progress stay in your browser.

For offline updates, bump `CACHE` in [sw.js](sw.js) and add any new files to `FILES`.

</details>
