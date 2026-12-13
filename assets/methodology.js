import { banner, shell } from './ui.js';

export function methodology() {
  shell(
    banner('Data sources', 'How SkiNC calculates snowfall and where to check mountain conditions.') +
      `
 <article class="wrap foreground panel pad method">
 <section><h2>Weather & snow forecasts</h2>
 <p><a href="https://open-meteo.com/en/docs">Open-Meteo</a> provides weather model data at each location’s target elevation. A summit can have very different conditions from the base area. Temperatures are in °F, wind speeds in mph and snow in inches. All times are Eastern.</p>
 <p>Daily forecasts cover midnight to midnight, including hours that have already passed today. Rolling forecasts start at the last full hour and extend 24, 72 or 168 hours. These time windows differ, so the seven daily values may add up to a different amount than the next seven days.</p>
 <p>We group snowy hours into an event when six or fewer dry hours separate them. A partial event can extend past our forecast window or have missing data. The wintry visual effect starts at three inches forecast in 72 hours at any tracked location and intensifies at six. The winter panorama is illustrative artwork.</p></section>
 <section><h2>What fell recently</h2>
 <p>Recent totals use weather models for the hours ending at the last full hour. These estimates cover natural snow and exclude snowmaking. Snow depth measures the snow still on the ground, which can change with melting and settling.</p>
 <p>A season starts October 1 and ends April 30. We combine historical and recent hourly model data, counting each hour once. A dash means missing or incomplete data. A displayed zero requires a complete time window.</p></section>
 <section><h2>Snowfall history</h2>
 <p>The <a href="/snowfall/">archive</a> offers two separate sources. <a href="https://open-meteo.com/en/docs/historical-weather-api">ERA5</a> provides modeled history from 1940, with an approximately 25 km grid and a nine-day publication buffer here. Recent hourly values use newer weather models.</p>
 <p><a href="https://www.ncei.noaa.gov/products/land-based-station/global-historical-climatology-network-daily">NOAA GHCN-Daily</a> provides measurements at individual stations. Reporting dates and coverage vary. We exclude missing and quality-flagged readings, keep trace reports labeled, and require complete months for totals. Check the station name and elevation when comparing nearby mountains.</p></section>
 <section><h2>Resort conditions</h2><p>SkiNC checks the <a href="https://www.goskinc.com/snow-reports/">North Carolina Ski Areas Association</a> for dated reports. We show operating details only for recent reports. Season listings from <a href="https://www.skisoutheast.com/snow-reports/">SkiSoutheast</a> are third-party figures. Verify open trails, snowmaking, hours and ticket availability with each resort before traveling.</p></section>
 <section id="maps"><h2>Maps & terrain</h2>
 <p>The snow map compares 32 selected points. Group markers show the largest available amount, or the number of locations for groups without snow. The map uses U.S. Census boundaries via <a href="https://github.com/topojson/us-atlas">US Atlas</a> and <a href="https://registry.opendata.aws/terrain-tiles/">AWS Terrain Tiles</a>. Terrain shading shows elevation and slope.</p>
 <p>Trail lines are community contributions and can be incomplete. Local extracts include mapped runs and lifts from <a href="https://openskidata.org/">OpenSkiData</a> / <a href="https://openskimap.org/">OpenSkiMap.org</a>, © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, <a href="https://skimap.org/">Skimap.org</a>, <a href="https://whosonfirst.org/">Who’s On First</a> and © <a href="https://mapterhorn.com/attribution">Mapterhorn</a>. Extracts are available under the <a href="https://opendatacommons.org/licenses/odbl/1-0/">Open Database License</a> in the <a href="https://github.com/Teddyj000/SkiNC/tree/main/assets/trails">public repository</a>. Follow posted signs on the mountain.</p>
 </section>
 <section><h2>Saved places</h2><p>Your favorites and last forecast location are saved in this browser. Select a filled star to remove a favorite.</p></section>
 </article>`,
  );
}
