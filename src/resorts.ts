export interface Snotel { triplet: string; name: string; elevFt: number }
export interface Resort {
  id: string; name: string; state: string
  lat: number; lon: number
  baseFt: number; summitFt: number
  snotel: Snotel | null
  cams: string           // official webcam page; OnTheSnow where the resort's own page couldn't be found
}

// Nearest SNOTEL station picked by distance + elevation (scripts/resorts-seed.json).
export const RESORTS: Resort[] = [
  { id: 'vail', name: 'Vail', state: 'CO', lat: 39.6061, lon: -106.355, baseFt: 8120, summitFt: 11570, snotel: { triplet: '842:CO:SNTL', name: 'Vail Mountain', elevFt: 10290 } , cams: 'https://www.vail.com/the-mountain/mountain-conditions/mountain-cams.aspx' },
  { id: 'beaver-creek', name: 'Beaver Creek', state: 'CO', lat: 39.6042, lon: -106.5165, baseFt: 8100, summitFt: 11440, snotel: { triplet: '1040:CO:SNTL', name: 'Mccoy Park', elevFt: 9500 } , cams: 'https://www.beavercreek.com/the-mountain/mountain-conditions/mountain-cams.aspx' },
  { id: 'breckenridge', name: 'Breckenridge', state: 'CO', lat: 39.4817, lon: -106.0384, baseFt: 9600, summitFt: 12998, snotel: { triplet: '937:CO:SNTL', name: 'Michigan Creek', elevFt: 10700 } , cams: 'https://www.breckenridge.com/the-mountain/mountain-conditions/mountain-cams.aspx' },
  { id: 'keystone', name: 'Keystone', state: 'CO', lat: 39.6045, lon: -105.944, baseFt: 9280, summitFt: 12408, snotel: { triplet: '505:CO:SNTL', name: 'Grizzly Peak', elevFt: 11110 } , cams: 'https://www.keystoneresort.com/the-mountain/mountain-conditions/mountain-cams.aspx' },
  { id: 'copper', name: 'Copper Mountain', state: 'CO', lat: 39.5022, lon: -106.1511, baseFt: 9712, summitFt: 12313, snotel: { triplet: '415:CO:SNTL', name: 'Copper Mountain', elevFt: 10500 } , cams: 'https://www.coppercolorado.com/the-mountain/webcams/' },
  { id: 'abasin', name: 'Arapahoe Basin', state: 'CO', lat: 39.6425, lon: -105.8719, baseFt: 10780, summitFt: 13050, snotel: { triplet: '505:CO:SNTL', name: 'Grizzly Peak', elevFt: 11110 } , cams: 'https://www.arapahoebasin.com/mountain-cams/' },
  { id: 'winter-park', name: 'Winter Park', state: 'CO', lat: 39.8868, lon: -105.7625, baseFt: 9000, summitFt: 12060, snotel: { triplet: '1186:CO:SNTL', name: 'Fool Creek', elevFt: 11130 } , cams: 'https://www.winterparkresort.com/the-mountain/mountain-cams' },
  { id: 'steamboat', name: 'Steamboat', state: 'CO', lat: 40.4572, lon: -106.8045, baseFt: 6900, summitFt: 10568, snotel: { triplet: '457:CO:SNTL', name: 'Dry Lake', elevFt: 8240 } , cams: 'https://www.steamboat.com/the-mountain/mountain-cams' },
  { id: 'aspen', name: 'Aspen Snowmass', state: 'CO', lat: 39.2084, lon: -106.949, baseFt: 8104, summitFt: 12510, snotel: { triplet: '669:CO:SNTL', name: 'North Lost Trail', elevFt: 9190 } , cams: 'https://www.aspensnowmass.com/four-mountains/mountain-cams' },
  { id: 'telluride', name: 'Telluride', state: 'CO', lat: 37.9375, lon: -107.8123, baseFt: 8725, summitFt: 13150, snotel: { triplet: '1344:CO:SNTL', name: 'Alta Lakes', elevFt: 11290 } , cams: 'https://tellurideskiresort.com/webcams/' },
  { id: 'crested-butte', name: 'Crested Butte', state: 'CO', lat: 38.8991, lon: -106.9658, baseFt: 9375, summitFt: 12162, snotel: { triplet: '380:CO:SNTL', name: 'Butte', elevFt: 10190 } , cams: 'https://www.skicb.com/the-mountain/mountain-conditions/mountain-cams.aspx' },
  { id: 'wolf-creek', name: 'Wolf Creek', state: 'CO', lat: 37.4722, lon: -106.793, baseFt: 10300, summitFt: 11904, snotel: { triplet: '874:CO:SNTL', name: 'Wolf Creek Summit', elevFt: 10930 } , cams: 'https://wolfcreekski.com/webcams/' },
  { id: 'alta', name: 'Alta', state: 'UT', lat: 40.5884, lon: -111.6386, baseFt: 8530, summitFt: 11068, snotel: { triplet: '1308:UT:SNTL', name: 'Atwater', elevFt: 8750 } , cams: 'https://www.alta.com/weather' },
  { id: 'snowbird', name: 'Snowbird', state: 'UT', lat: 40.583, lon: -111.6508, baseFt: 7760, summitFt: 11000, snotel: { triplet: '766:UT:SNTL', name: 'Snowbird', elevFt: 9170 } , cams: 'https://www.snowbird.com/the-mountain/webcams/view-all-webcams/' },
  { id: 'brighton', name: 'Brighton', state: 'UT', lat: 40.598, lon: -111.5832, baseFt: 8755, summitFt: 10500, snotel: { triplet: '366:UT:SNTL', name: 'Brighton', elevFt: 8790 } , cams: 'https://www.onthesnow.com/utah/brighton-resort/webcams' },
  { id: 'solitude', name: 'Solitude', state: 'UT', lat: 40.6199, lon: -111.5919, baseFt: 7988, summitFt: 10488, snotel: { triplet: '366:UT:SNTL', name: 'Brighton', elevFt: 8790 } , cams: 'https://www.solitudemountain.com/mountain-and-village/webcams' },
  { id: 'park-city', name: 'Park City', state: 'UT', lat: 40.6514, lon: -111.508, baseFt: 6800, summitFt: 10026, snotel: { triplet: '814:UT:SNTL', name: 'Thaynes Canyon', elevFt: 9260 } , cams: 'https://www.parkcitymountain.com/the-mountain/mountain-conditions/mountain-cams.aspx' },
  { id: 'deer-valley', name: 'Deer Valley', state: 'UT', lat: 40.6374, lon: -111.4783, baseFt: 6570, summitFt: 9570, snotel: { triplet: '814:UT:SNTL', name: 'Thaynes Canyon', elevFt: 9260 } , cams: 'https://www.deervalley.com/explore-the-mountain/webcams' },
  { id: 'snowbasin', name: 'Snowbasin', state: 'UT', lat: 41.216, lon: -111.8569, baseFt: 6400, summitFt: 9350, snotel: { triplet: '332:UT:SNTL', name: 'Ben Lomond Peak', elevFt: 7690 } , cams: 'https://www.snowbasin.com/the-mountain/web-cams/' },
  { id: 'powder-mountain', name: 'Powder Mountain', state: 'UT', lat: 41.379, lon: -111.7807, baseFt: 6900, summitFt: 9422, snotel: { triplet: '1300:UT:SNTL', name: 'Powder Mountain', elevFt: 8490 } , cams: 'https://www.onthesnow.com/utah/powder-mountain/webcams' },
  { id: 'palisades', name: 'Palisades Tahoe', state: 'CA', lat: 39.197, lon: -120.2357, baseFt: 6200, summitFt: 9050, snotel: { triplet: '784:CA:SNTL', name: 'Palisades Tahoe', elevFt: 8010 } , cams: 'https://www.palisadestahoe.com/mountain-information/webcams' },
  { id: 'kirkwood', name: 'Kirkwood', state: 'CA', lat: 38.685, lon: -120.065, baseFt: 7800, summitFt: 9800, snotel: { triplet: '1067:CA:SNTL', name: 'Carson Pass', elevFt: 8360 } , cams: 'https://www.kirkwood.com/the-mountain/mountain-conditions/mountain-cams.aspx' },
  { id: 'heavenly', name: 'Heavenly', state: 'CA', lat: 38.9353, lon: -119.94, baseFt: 6540, summitFt: 10067, snotel: { triplet: '518:CA:SNTL', name: 'Heavenly Valley', elevFt: 8540 } , cams: 'https://www.skiheavenly.com/the-mountain/mountain-conditions/mountain-cams.aspx' },
  { id: 'mammoth', name: 'Mammoth', state: 'CA', lat: 37.6308, lon: -119.0326, baseFt: 7953, summitFt: 11053, snotel: null , cams: 'https://www.onthesnow.com/california/mammoth-mountain-ski-area/webcams' },
  { id: 'baker', name: 'Mt. Baker', state: 'WA', lat: 48.857, lon: -121.665, baseFt: 3500, summitFt: 5089, snotel: { triplet: '909:WA:SNTL', name: 'Wells Creek', elevFt: 4040 } , cams: 'https://www.onthesnow.com/washington/mt-baker/webcams' },
  { id: 'stevens', name: 'Stevens Pass', state: 'WA', lat: 47.7448, lon: -121.089, baseFt: 4061, summitFt: 5845, snotel: { triplet: '791:WA:SNTL', name: 'Stevens Pass', elevFt: 3940 } , cams: 'https://www.stevenspass.com/the-mountain/mountain-conditions/mountain-cams.aspx' },
  { id: 'crystal', name: 'Crystal Mountain', state: 'WA', lat: 46.9282, lon: -121.5045, baseFt: 4400, summitFt: 7012, snotel: { triplet: '642:WA:SNTL', name: 'Morse Lake', elevFt: 5400 } , cams: 'https://www.crystalmountainresort.com/the-mountain/mountain-report-and-webcams/webcams' },
  { id: 'meadows', name: 'Mt. Hood Meadows', state: 'OR', lat: 45.3311, lon: -121.665, baseFt: 4523, summitFt: 7300, snotel: { triplet: '651:OR:SNTL', name: 'Mt Hood Test Site', elevFt: 5380 } , cams: 'https://www.onthesnow.com/oregon/mt-hood-meadows/webcams' },
  { id: 'bachelor', name: 'Mt. Bachelor', state: 'OR', lat: 43.9792, lon: -121.6886, baseFt: 5700, summitFt: 9065, snotel: { triplet: '815:OR:SNTL', name: 'Three Creeks Meadow', elevFt: 5680 } , cams: 'https://www.mtbachelor.com/the-mountain/webcams/' },
  { id: 'sun-valley', name: 'Sun Valley', state: 'ID', lat: 43.6973, lon: -114.3517, baseFt: 5750, summitFt: 9150, snotel: { triplet: '895:ID:SNTL', name: 'Chocolate Gulch', elevFt: 6310 } , cams: 'https://www.sunvalley.com/the-mountain/web-cams' },
  { id: 'jackson', name: 'Jackson Hole', state: 'WY', lat: 43.5875, lon: -110.8279, baseFt: 6311, summitFt: 10450, snotel: { triplet: '689:WY:SNTL', name: 'Phillips Bench', elevFt: 8170 } , cams: 'https://www.onthesnow.com/wyoming/jackson-hole/webcams' },
  { id: 'targhee', name: 'Grand Targhee', state: 'WY', lat: 43.7903, lon: -110.958, baseFt: 7851, summitFt: 9862, snotel: { triplet: '1082:WY:SNTL', name: 'Grand Targhee', elevFt: 9260 } , cams: 'https://www.grandtarghee.com/mountain/reports-hours/webcams' },
  { id: 'big-sky', name: 'Big Sky', state: 'MT', lat: 45.2857, lon: -111.4012, baseFt: 6800, summitFt: 11166, snotel: { triplet: '590:MT:SNTL', name: 'Lone Mountain', elevFt: 8820 } , cams: 'https://www.bigskyresort.com/webcams' },
  { id: 'taos', name: 'Taos', state: 'NM', lat: 36.596, lon: -105.4545, baseFt: 9207, summitFt: 12481, snotel: { triplet: '1168:NM:SNTL', name: 'Taos Powderhorn', elevFt: 11020 } , cams: 'https://www.skitaos.com/weather' },
]

export const byId = (id: string) => RESORTS.find(r => r.id === id)
