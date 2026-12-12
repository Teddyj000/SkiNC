import {LOCATIONS, STATIONS} from './data.js';
const city=(id,name,lat,lon,elevation,region,station=null)=>({id,name,lat,lon,elevation,region,station,type:'town'});
export const SNOW_PLACES=[...LOCATIONS.map(p=>({...p,type:['boone','asheville'].includes(p.id)?'town':p.type,region:'Mountains'})),
 city('waynesville','Waynesville',35.488,-82.988,810,'Mountains'),
 city('brevard','Brevard',35.233,-82.734,681,'Mountains'),
 city('banner-elk','Banner Elk',36.163,-81.871,1130,'Mountains'),
 city('west-jefferson','West Jefferson',36.403,-81.493,900,'Mountains'),
 city('murphy','Murphy',35.087,-84.034,490,'Mountains'),
 city('hickory','Hickory',35.734,-81.344,362,'Piedmont'),
 city('charlotte','Charlotte',35.227,-80.843,229,'Piedmont','charlotte-airport'),
 city('winston-salem','Winston-Salem',36.099,-80.244,293,'Piedmont'),
 city('greensboro','Greensboro',36.073,-79.792,272,'Piedmont','greensboro-airport'),
 city('durham','Durham',35.994,-78.899,123,'Piedmont','rdu-airport'),
 city('raleigh','Raleigh',35.780,-78.639,96,'Piedmont','rdu-airport'),
 city('fayetteville','Fayetteville',35.053,-78.878,32,'Coastal Plain'),
 city('rocky-mount','Rocky Mount',35.938,-77.790,30,'Coastal Plain'),
 city('greenville','Greenville',35.612,-77.366,17,'Coastal Plain'),
 city('elizabeth-city','Elizabeth City',36.295,-76.224,4,'Coastal Plain'),
 city('new-bern','New Bern',35.108,-77.044,5,'Coastal Plain'),
 city('wilmington','Wilmington',34.226,-77.945,9,'Coast','wilmington-airport'),
 city('oak-island','Oak Island',33.916,-78.161,3,'Coast'),
 city('nags-head','Nags Head',35.957,-75.624,3,'Coast')
].map(p=>p.id==='asheville'?{...p,station:'asheville-airport'}:p);
const airport=(id,name,ghcn,lat,lon,elevation)=>({id,name,ghcn,lat,lon,elevation,url:'https://www.ncei.noaa.gov/cdo-web/datasets/GHCND/stations/GHCND%3A'+ghcn+'/detail'});
export const SNOW_STATIONS=[...STATIONS,
 airport('asheville-airport','Asheville Regional Airport','USW00003812',35.43178,-82.53787,645.6),
 airport('charlotte-airport','Charlotte Douglas Airport','USW00013881',35.22254,-80.95433,222.6),
 airport('greensboro-airport','Greensboro Piedmont Triad Airport','USW00013723',36.0969,-79.94316,275),
 airport('rdu-airport','Raleigh–Durham International Airport','USW00013722',35.89227,-78.78194,120.5),
 airport('wilmington-airport','Wilmington International Airport','USW00013748',34.26678,-77.89987,7)
];
export const snowPlace=id=>SNOW_PLACES.find(p=>p.id===id);
export const snowStation=id=>SNOW_STATIONS.find(p=>p.id===id);
