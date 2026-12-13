// PROJECT CHIATURA v2 — world layout single source of truth.
// Units: meters. +X = east, +Z = south. Origin = stadium centre circle.
//
// Ground truth (photos 2022-07-30 + satellite + StadiumDB/Merseburg/wander-lush):
//   · Flat VALLEY FLOOR site; Kvirila river along the NORTH edge only (shallow,
//     braided, silt-grey, ~3 m below bank); road + railway belt along the SOUTH.
//   · Pitch axis E-W. SOUTH stand = main stand: arched passage (arcade)
//     UNDERNEATH, concrete shell roof above, hanging press box, clerestory band.
//     NORTH stand = open terraces "im Berghang", steel skeleton on the crest.
//   · Sports building faces the pitch from the WEST apron (portico towards the
//     goal); its long wing behind holds the pool (1F, murals on BOTH end walls)
//     and the basketball hall (2F). Empty ruined building at the apron's NW.
//   · Manganese washing plant + rail yard + rooftop ropeway start right west
//     of the sports complex. Entrance road crosses the railway (level crossing).

export const HALL_Y = 8;
export const WALK = {gate:[-197,80],width:5.8,car:[194,22],gateRest:-1.495};
export const ENTRANCE = { x:172, z:17, clearWidth:4.8, post:.88, sideWidth:1.34 };
export const WORLD = {
  size: 1500,
  terraceY: 0,
  riverBedY: -4.6,
  riverWaterY: -3.0,
  riverHalfWidth: 13,
  bankOuter: 34,
};

// Kvirila: enters NE, hugs the NORTH edge, bends around the west end and
// leaves to the south-west (industrial corridor follows it out of scene).
export const RIVER_POINTS = [
  [360, -200], [200, -138], [60, -112], [-80, -108], [-220, -118],
  [-360, -112], [-470, -85], [-540, -18], [-544, 75], [-498, 155],
  [-415, 210], [-315, 248], [-195, 285], [-55, 325], [90, 380],
];

// Road: from the NE river road, over the level crossing, through the gate,
// then west along the south side of the stadium into the plant yard.
export const ROAD_POINTS = [
  [300, -75], [262, -28], [225, 8], [190, 14.6], [172, 17], [150, 25], [110, 55],
  [60, 76], [0, 84], [-90, 85], [-180, 82], [-241, 76], [-268, 80], [-293, 81.6], [-338, 81.6], [-378, 81.8], [-419, 62],
];

// Railway: through the whole valley along the south belt (Zestafoni line);
// the entrance road crosses it NE of the gate.
export const RAIL_POINTS = [
  [320, -60], [270, -10], [225, 35], [175, 68], [110, 90], [30, 97],
  [-70, 99], [-170, 94], [-250, 88], [-282, 90.6], [-318, 90.6], [-343, 90.6], [-380, 96], [-417, 79], [-470, 56],
];

// Siding branch into the loco line (built in industrial.js from these).
export const SIDING_POINTS = [
  [-170, 94], [-226, 86.6], [-252, 75], [-276, 72], [-296, 72], [-322, 72], [-364, 72], [-388, 71], [-417, 65],
];
export const SPUR_POINTS = [
  [-250, 88], [-279, 94.1], [-303, 96.7], [-322, 96.7], [-340, 96.7], [-373, 104],
];

// Rail-end relationships from the 17:31–17:38 photographs. The coordinate
// frame is the game's survey approximation. Nodes are shared with both maps.
export const MINE = {
  loader: { west:-374, east:-332, centerZ:72, depth:10.8, bays:7, deck:17.25, roof:21.65 },
  flyways: [
    { from:[-358.7,64.6], to:[-411,-268], separation:4.36, sag:8.4, speed:2.35, count:11 },
    { from:[-345.9,64.6], to:[-282,-247], separation:4.08, sag:7.9, speed:0, count:3 }
  ],
  stockRail: [[-247,76.5],[-265,67.3],[-280,63.6],[-302,63.2],[-350,63.2],[-381,63.1],[-406,65.7]],
  sidings: [SIDING_POINTS, SPUR_POINTS],
  stockpiles: [
    // x, z, length, width, peak height, seed
    [-308,43.6,46,29,9.1,512],[-273.6,45,27,24,5.85,910],
    [-379,31.4,38,24,7.36,431],[-322,23.5,26,14,3.45,617],
    [-286.8,57,14,5.6,1.53,311],[-252,60,12,7.4,1.88,221],
    [-404,47,19,11,2.7,71]
  ],
  wagons: [[-322,90.6],[-318,96.7],[-341,96.7]],
  locomotives:[[-296,72],[-322,72]],
  oreWall: [[-330,-292.6,59.1],[-287,-258.6,58.75],[-397,-362,44.5]],
  overlook: [-347.7, 41.4],
};
MINE.sidings.push(MINE.stockRail);

// Direct links for inspecting a particular detail. These are alternate
// starting points only. The map and story retain their usual spawns.
export const VIEWPOINTS={
  '#scatter':{id:'B',label:'踏過鬆動的碎石',english:'Stones in motion',tp:[-43,63.378],floor:5.6,tpLook:[.667463,-.983,-.744643]},
  '#grit':{id:'B',label:'走過碎石與玻璃',english:'Loose stones',tp:[-11,63.378],floor:5.6,tpLook:[1,-.946,0]},
  '#stairs':{id:'B',label:'沿看臺向上走',english:'Climb the stand',tp:[-17.85,-53.15],floor:2.55,tpLook:[.64,-.733,-.86]},
  '#descent':{id:'B',label:'從南看臺下行',english:'Down the stand',tp:[-40.21,57.87],floor:3.92,tpLook:[.448,-.856,-.894]},
  '#together':{id:'F',label:'一同散步',english:'Walk together',tp:[-224.07,78.42],floor:0,tpLook:[1,-.527,-.74]},
  '#riverside':{id:'E',label:'河邊投籃',english:'Outdoor court',tp:[-68,-32],floor:.13,tpLook:[-1,-.205,0]},
  '#shoot':{id:'C',label:'撿球投籃',english:'Shoot hoops',tp:[-144.34,0],floor:HALL_Y,tpLook:[-1,-.205,0]},
  '#reception':{id:'D',label:'走進泳池前廳',english:'Reception',tp:[-101.07,.18],floor:.15,tpLook:[-3.77,-.039,2.67]},
  '#passage':{id:'G',label:'從長廊上看臺',english:'Stairs to the stand',tp:[23.864,71.51],floor:.22,tpLook:[0,.106,-1]},
  '#taxi':{id:'A',label:'走近接送車',english:'Waiting car',tp:[198.83,17.41],floor:.222,tpLook:[-4.83,-.122,4.59]},
  '#ore':{id:'F',label:'從機車間看礦堆',english:'Stockpiles',tp:[-308.69,71.48],floor:0,tpLook:[-1.58,.104,-23.5]},
  '#glass':{id:'B',label:'走上碎石台階',english:'Broken steps',tp:[47.01,54.825],floor:3.08,tpLook:[-1.66,-.724,.395]},
  '#train':{id:'F',label:'走到機車旁',english:'Locomotive',tp:[-307.82,76.95],floor:0,tpLook:[5.85,.138,-4.63]},
  '#shutters':{id:'G',label:'走近木窗',english:'Shutters',tp:[32.38,70.48],floor:.22,tpLook:[-1.29,-.092,-2.56]},
  '#tiers':{id:'B',label:'走上看台',english:'Terraces',tp:[47.11,54.777],floor:3.08,tpLook:[-2.58,-.358,1.36]},
  '#lockers':{id:'G',label:'走入看臺下的側室',english:'Under the stand',tp:[-9.27,63.36],floor:.215,tpLook:[2.34,-.176,-1.68]}
};

export const ZONES = [
  {
    id: 'A', key: 'gate', color: '#c94f3d',
    name: '入口大門', nameEn: 'Main Gate',
    pos: [ENTRANCE.x, ENTRANCE.z], radius: 24,
    tp: [181, 12.35], tpLook: [-1, 0.051, 0.57],
    desc: '體育場區的正門：石砌方柱與鏽蝕鐵柵，碎石路兩旁是高大喬木。進場的路要先跨過一個無欄木的鐵路道口——礦區鐵路就從門外經過。門外東北方是白色蘇式公寓樓，路沿著 Kvirila 河通向奇阿圖拉市中心。',
    descEn: 'Stone pillars and rusty iron gates stand among the trees. The mine railway crosses the gravel road just outside the stadium. The road follows the Kvirila towards the town centre.',
    photos: [],
  },
  {
    id: 'B', key: 'stadium', color: '#3d7ac9',
    name: 'Temur Maghradze 體育場', nameEn: 'Temur Maghradze Stadium',
    pos: [0, 0], radius: 95,
    tp: [20, -19], tpLook: [-0.33, 0.06, 1],
    desc: '建於 1964 年，容量 11,650，FC Chiatura（Magaroeli）主場。河在北、鐵路在南，把球場逼成正東西向。南看台是主看台：座席上方是弧形混凝土殼頂、中段懸著殘破的記者席，下方藏著一條拱廊；北看台是依山而建的無頂階梯，頂沿只剩一排細鋼骨架。四角立著鏽紅色格構燈塔，東南角還飄著喬治亞國旗。1991 年地震後長期失修。',
    descEn: 'Built in 1964, the stadium seats 11,650 and is home to FC Chiatura. The river and railway leave just enough room for the pitch to run east to west. A ruined press box hangs from the concrete roof of the south stand. An arcade runs underneath. Across the pitch, bare terraces rise up the hill.',
    photos: ['stadium-pano.jpg', 'stand-roof.jpg', 'north-stand.jpg', 'vomitory.jpg'],
  },
  {
    id: 'G', key: 'arcade', color: '#b98a4a',
    name: '南看台拱廊', nameEn: 'Arcade under the South Stand',
    pos: [0, 72], radius: 38,
    tp: [53, 71.75], floor: 0.22, tpLook: [-1, 0, 0.04],
    desc: '南看台底下藏著整條拱廊通道：一側是連續圓拱，開向碎石路和鐵路；另一側是帶牛眼窗和雙扇木窗板的內牆，還能看到當年混凝土 VIP 包廂的隔間。奶油色灰泥風化剝落，牆裙殘留著藍漆。長廊東段有一扇門直通看臺階梯。',
    descEn: 'An arched passageway runs the full length beneath the south stand: open arches towards the road and railway on one side; oculus windows, timber shutters and the old concrete VIP boxes on the other. Weathered cream plaster with traces of blue paint below. A doorway leads up to the seating.',
    photos: ['arcade.jpg', 'arcade-2.jpg'],
  },
  {
    id: 'C', key: 'hall', color: '#c9873d',
    name: '籃球館（二樓）', nameEn: 'Basketball Hall (2F)',
    pos: [-137, -2], radius: 26, mapNudge: [-52, -40],
    tp: [-127.22, .07], floor: HALL_Y, tpLook: [-1, .069, .008],
    desc: '體育樓仍在使用。走上二樓是籃球館：淺藍牆面、白色花格鐵窗、黃色天花裝飾帶、淺色木地板紅白場線，三面環繞著紅藍黃三色鐵管欄杆的參觀迴廊。靠近籃球可以撿起來，兩端球框都能投籃。窗外就是球場邊的高大雪松。',
    descEn: 'The sports building is still in use. Upstairs is a basketball hall with light-blue walls, ornate white grilles, a yellow cornice, parquet court and a spectator gallery with red, blue and yellow railings on three sides. Pick up the basketball to practise at either end.',
    photos: ['hall.jpg', 'hall-2.jpg', 'building-front.jpg'],
  },
  {
    id: 'D', key: 'pool', color: '#3dbdc9',
    name: '游泳池（一樓）', nameEn: 'Swimming Pool (1F)',
    pos: [-137, 4], radius: 26, mapNudge: [-60, 26],
    tp: [-123.35, -1.35], floor: 0.15, tpLook: [-1, 0.042, 0.085],
    desc: '進門是接待登記處，往前走是一樓的室內泳池。兩端牆各有一幅七十年代的馬賽克壁畫：淺水端是「伊阿宋與阿爾戈英雄」的水下場景——美人魚舉著火光、帆船破浪、彩魚穿梭；另一端是放射狀色帶環繞的幾何紅日。北側二樓是帶紅欄杆的參觀廊，玻璃磚拱窗透進日光。',
    descEn: 'A reception desk stands in the entrance hall on the way to the indoor pool. Two 1970s mosaic murals face each other across the water: a "Jason and the Argonauts" underwater scene at the shallow end, and a geometric red sun wrapped in radiating colour bands at the other. A red-railed gallery with glass-brick arches runs along the upper north side.',
    photos: ['pool-mural.jpg', 'pool-mosaic.jpg', 'building-door.jpg'],
  },
  {
    id: 'E', key: 'court', color: '#4ac95d',
    name: '露天球場', nameEn: 'Outdoor Courts',
    pos: [-132, 30], radius: 24, mapNudge: [6, 38],
    tp: [-104, 30], tpLook: [-1, 0, 0],
    desc: '體育樓旁有兩個露天場地：南側是紅色鋼架鐵絲網圍起的綠色人造草小球場，北側靠河一邊還有一片紅土籃球場，可以撿球投籃。高大的柏樹和雪松立在場邊。',
    descEn: 'Two outdoor courts flank the sports building: a green artificial-turf mini pitch in a red chain-link cage on the south side, and a faded red basketball court towards the river. Pick up the ball to shoot at either hoop.',
    photos: [],
  },
  {
    id: 'R', key: 'ropeway', color: '#875232',
    name: '礦運索道', nameEn: 'Ore Ropeway',
    pos: [-351, 62], radius: 32, mapNudge: [-42, 12],
    tp: MINE.overlook, tpLook: [-.245, .567, 1],
    desc: '抬頭看混凝土料倉上方。鋼平台探出牆面，兩組滑輪架把鋼纜引向山坡。再往下看，倒錐形的倉底正對鐵軌。沿矮牆向東，能走到礦砂堆和停放機車的支線。',
    descEn: 'Look above the concrete bins for the projecting steel decks and sheaves. The tapered bin floors sit over the track. Follow the retaining wall east towards the ore banks and the parked shunters.',
    photos: ['mine-loader.jpg','ropeway-wheels.jpg','mine-cables.jpg'],
  },
  {
    id: 'F', key: 'mine', color: '#8a5a3d',
    name: '錳礦選礦廠與鐵路', nameEn: 'Manganese Works & Railway',
    pos: [-296, 66], radius: 130, mapNudge: [18, -134],
    tp: [-277.8, 67], tpLook: [-1, .009, -.32],
    desc: '體育樓再往西就是廢棄的選礦廠：被礦渣染黑的場地上，鐵路股道扇形展開，鏽藍色的 ТЭМ2-2195 和它的同伴停在雜草裡。鐵路旁的灰色翻斗車對著成排的裝載倉，矮牆背後堆著黑褐色的礦砂。沿股道往西走，抬頭可見兩座懸挑平台和索道輪組，鋼纜越過堆場通向對面山坡。圓形濃縮池、鋼骨架廠房和多層廢墟散佈四周。奇阿圖拉曾供應全球一半以上的錳礦。',
    descEn: 'West of the sports building the abandoned washing plant begins: rail sidings fan across ore-blackened ground where TEM2-2195 and its partner rust among the weeds. Grey tipper wagons stand by the gravel lane. Dark ore banks rise behind a low retaining wall. Look up above the rail-side bins to see the two cantilevered sheave decks and the cables climbing towards the ridge. Thickener rings, a steel skeleton hall and hollow ruins complete the yard.',
    photos: ['tem2.jpg', 'ore-piles.jpg', 'mine-3.jpg', 'bunker.jpg', 'mine-wagons.jpg'],
  },
  {
    id: 'H', key: 'empty', color: '#7a7a8a',
    name: '空樓', nameEn: 'The Empty Building',
    pos: [-90, -30], radius: 18, mapNudge: [34, -18],
    tp: [-72, -27], tpLook: [-1, 0, -0.2],
    desc: '西端瀝青場北角的三層空樓：屋頂塌了，木樑外露，藍綠色牆皮成片剝落，滿地瓦礫。它比旁邊仍在使用的體育樓更早被放棄——探索時小心腳下。',
    descEn: 'A three-storey shell at the north corner of the west apron: collapsed roof, exposed joists, teal paint peeling in sheets. Abandoned long before its neighbour.',
    photos: [],
  },
];

// Manganese ore collectibles: [x, z], y (-1 = ground), hint
export const ORES = [
  { pos: [0, 0], y: -1, hint: '球場中圓' },
  { pos: [-20, 74.5], y: 9.9, hint: '南看台頂排' },
  { pos: [40, 72], y: 1.0, hint: '拱廊裡' },
  { pos: [-14, -70], y: 8.2, hint: '北看台頂排' },
  { pos: [-146, 6.5], y: 0.9, hint: '泳池池畔' },
  { pos: [-137, -2], y: HALL_Y + 0.9, hint: '籃球館場上' },
  { pos: [-296, 74], y: 2.2, hint: '機車踏板' },
  { pos: [-338, -46], y: -1, hint: '濃縮池邊' },
];

export const SPAWN = { pos: [182, 0.02, 12.18], yaw: Math.PI / 2 + Math.atan(.51) };

export const COLORS = {
  sky: 0xbdd7ee, fogNear: 0xd8e2d8,
  grass: 0x6a8f4d, pitch: 0x5f8f46,
  concrete: 0x9a9284, plaster: 0xcfc3a5,
  asphalt: 0x565452, gravel: 0x9a8f7a,
  ore: 0x2c2a28, rust: 0x8a4a2a,
  river: 0x5c6b60,
};
