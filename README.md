# Powcast

A personal snow forecast PWA for US West resorts. It's free, has no backend, and needs no API keys.

- **Forecast:** [Open-Meteo](https://open-meteo.com) hourly ECMWF, GFS, GEM and HRRR at summit and base elevation, totalled into 6am-to-6am days. Each total is the median across models, with the min–max spread shown.
- **Snow ratio:** by default, liquid precipitation × a temperature-based snow-to-liquid ratio (about 8:1 near freezing, up to 18:1 at -15°C). You can switch to Open-Meteo's raw snowfall (about 7:1) on any resort page.
- **Observed:** NRCS SNOTEL hourly snow depth and SWE (snow water equivalent) from a station near each resort. The 24 h and 72 h new snow are estimated from the rise in depth.

## Run
    npm install
    npm run dev        # serves on your LAN; open the Network URL on your iPhone

## Deploy (GitHub Pages)
1. Create a GitHub repo and push to `main`.
2. In the repo, go to Settings → Pages → Source and choose **GitHub Actions**.
3. Open `https://<you>.github.io/<repo>/` in Safari, then Share → **Add to Home Screen**.

## Add a resort
Add a row to `scripts/resorts-seed.json` and `src/resorts.ts`. For the SNOTEL station, pick the nearest one (see the station list at
`https://wcc.sc.egov.usda.gov/awdbRestApi/services/v1/stations?stationTriplets=*:CO:SNTL`).
