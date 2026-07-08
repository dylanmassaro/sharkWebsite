# 🦈 Sharkpedia — for Ryann

A deep-ocean, cinematic field guide to the sharks of the world, made with love for
Ryann. Dive from the sunlit shallows into the abyss and meet every order of shark
plus 50+ notable species — from the mighty great white to the glowing dwarf
lanternshark, with a featured spotlight on Ryann's favourite: the hammerheads.

**Live site:** https://dylanmassaro.github.io/sharkWebsite/

## Features

- 🔦 **Hammerhead spotlight** — the cephalofoil, 360° vision, electroreception & schooling
- 🌊 **The 8 orders of sharks**, explained in plain language
- 🔎 **Species explorer** — search, filter (by order, size, danger, conservation
  status) and sort 50+ sharks; tap any card for a full profile
- 🧬 **Anatomy, myths vs. facts, conservation and a glossary**
- 📱 Fully responsive & keyboard-accessible, with a drifting marine-snow atmosphere

## Tech

Pure static site — HTML, CSS and vanilla JavaScript, no build step. All shark data
lives in [`data/sharks.js`](data/sharks.js) and the UI renders from it. Facts were
generated and fact-checked against marine science and the IUCN Red List.

## Running locally

```bash
python3 -m http.server 4173
# then open http://localhost:4173
```

## Structure

```
index.html        # page structure & SVG shark artwork
css/styles.css    # deep-ocean theme
js/app.js         # rendering, search/filter, modal, atmosphere
data/sharks.js    # all species + section content
```

Made for a shark lover, by someone who thinks she's pretty great. 💙
