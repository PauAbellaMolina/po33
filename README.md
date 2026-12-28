# PO-33

<a href="https://po33.vercel.app/"><img src="docs/po33.jpg" width="480" alt="Open the PO-33 sampler"></a>

I really like teenage engineering pocket operators and I’ve wanted to buy a [PO-33](https://teenage.engineering/store/po-33) for a while. I built my own version over Christmas so I could start practicing on my phone.

[Sampler](https://po33.vercel.app/) · [Tutorials](https://po33.vercel.app/#learn) · [PO-33 manual](https://teenage.engineering/guides/po-33/en)

<details>
<summary>Run locally</summary>

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Open [localhost:8080](http://localhost:8080/) and tap a pad. Samples, patterns and lesson progress stay in your browser.

For offline updates, bump `CACHE` in [sw.js](sw.js) and add any new files to `FILES`.

</details>
