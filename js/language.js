// Keep the selected edition in the URL when explicitly requested. Switching
// languages never resets the player, the chase or a shot in progress.
const words = {
  pageTitle: ["奇阿圖拉，2022 年夏天","Chiatura, Summer 2022"],
  mainTitle: ["奇阿圖拉","Chiatura"],
  summer: ["2022 年夏天","Summer 2022"],
  country: ["格魯吉亞","GEORGIA"],
  valley: ["克維里拉河谷","KVIRILA VALLEY"],
  language: ["語言","Language"],
  chooseStart: ["從大門出發","Start at the gate"],
  freePool: ["自由探索 · 泳池","Explore the pool"],
  intro: ["那天，我們去了一座礦區旁的泳池。回程的車停在大門外。","We came for a swim by the old mine. Our ride was waiting outside the gate."],
  mineIntro: ["沿鐵軌走近右邊的礦砂堆。回程的車停在體育場大門外。","Follow the tracks to the ore on your right. The car is waiting outside the stadium gates."],
  move: ["移動","Move"],
  look: ["環視","Look"],
  mouse: ["滑鼠","Mouse"],
  run: ["跑步","Run"],
  jump: ["跳躍","Jump"],
  use: ["互動","Interact"],
  torch: ["手電筒","Flashlight"],
  map: ["地圖","Map"],
  hud: ["隱藏介面","Hide UI"],
  mobile: ["左側移動　右側滑動環視　從地圖切換語言","Move on the left. Look on the right. Change language on the map."],
  mute: ["靜音","Mute"],
  unmute: ["開啟聲音","Unmute"],
  view: ["查看","Inspect"],
  kick: ["踢球","Kick"],
  fly: ["飛行","Fly"],
  land: ["落地","Land"],
  close: ["關閉","Close"],
  photo: ["實地照片 · 2022 年 7 月 30 日","On-site photographs · 30 July 2022"],
  endLine: ["車門關上了。\n那隻手，從頭到尾都沒有鬆開過。","The car door shut.\nAll that time, you never let go of my hand."],
  continue: ["繼續探索","Keep exploring"],
  revisit: ["重回礦區","Return to the mine"],
  place: ["奇阿圖拉　/　2022.07.30","CHIATURA　/　30 JUL 2022"],
  playHoops: ["投籃練習","Shoot hoops"],
  textures: ["繪製材質","Painting surfaces"],
  terrain: ["塑造克維里拉河谷","Shaping the Kvirila Valley"],
  sky: ["調整日光","Setting the light"],
  stadium: ["建造體育場","Building the stadium"],
  pool: ["打開泳池與球館","Opening the pool and gym"],
  entrance: ["架設大門與圍欄","Hanging the gates"],
  rail: ["鋪設鐵道","Laying the tracks"],
  ropeway: ["掛上纜斗","Hanging the ore buckets"],
  forest: ["種植河谷森林","Planting the valley"],
  wake: ["喚醒場景","Waking the valley"],
  loadFail: ["場景未能載入。請在支援 WebGL 2 的瀏覽器中重新整理。","The scene could not load. Please reload in a browser with WebGL 2 support."],
  gates: ["鐵門又開了。","The gate burst open."],
  gone: ["聽不見牠的腳步了。","I couldn’t hear its footsteps anymore."],
  grit: ["砂石響了幾聲。","Something stirred in the gravel."],
  dogs: ["一隻回去了。另一隻還在看著我。","One turned back. The other kept watching me."],
  gate: ["帶上鐵門","Pull the gate shut"],
  car: ["一起上車","Get in together"],
  arcade: ["腳步聲也跟進了長廊。","The footsteps followed us into the arcade."],
  rooms: ["隔著牆，還聽得見。","I could still hear it through the wall."],
  seat: ["看門人的椅子空了。","The gatekeeper’s chair was empty."],
  here: ["車就在這裡。牠也還在。","There was the car. And there it was, too."],
  waiting: ["等候的車","Waiting car"],
  wayOut: ["礦區出口","Mine exit"],
  standExit: ["看臺出口","Way to the stands"],
  rubble: ["碎石看臺","Broken terraces"],
  longHall: ["長廊","Arcade"],
  passage: ["看臺通道","Stairwell"],
  eastEnd: ["長廊東口","East exit"],
  steps: ["看臺階梯","Terrace steps"],
  nice: ["好球！","Nice kick!"],
  unlock: ["已集齊礦石，按 G 開啟飛行。","All eight collected. Press G to fly."],
  unlockTouch: ["已集齊礦石，輕觸「飛行」。","All eight collected. Tap Fly."],
  flight: ["飛行中 · 空白鍵上升，Ctrl 下降","Flying · Space to climb, Ctrl to descend"],
  glide: ["飛行中","Flying"],
  landed: ["已關閉飛行","Flight off"],
  riverFall: ["你掉進克維里拉河了！","You fell into the Kvirila!"],
  bank: ["擦板命中！","Bank shot!"],
  made: ["命中！","In!"],
  swish: ["空心命中！","Swish!"],
  rim: ["彈筐而出","Rimmed out"],
  miss: ["未命中","Missed"],
  closer: ["靠近一點","Move closer"],
  backUp: ["退到籃圈前方","Step back in front of the hoop"],
  target: ["對準籃圈","Aim at the rim"],
  out: ["出界 · 籃球已放回","Out of bounds · Ball returned"],
  now: ["現在放手","Release now"],
  green: ["綠區放手","Release in the green"],
  aligned: ["已瞄準","On target"],
  holdTouch: ["按住投籃，綠區放手","Hold Shoot. Release in the green."],
  holdMouse: ["按住左鍵或 Q，綠區放手 · E 放下","Hold click or Q. Release in the green. · E to drop"],
  air: ["投籃中…","In flight…"],
  tap: ["輕觸撿球","Tap Pick up"],
  reach: ["E 或左鍵撿球","E or click to pick up"],
  recover: ["走近籃球或點取球","Walk over or tap Retrieve"],
  returnBall: ["靠近按 E 撿球 · R 取回","E to pick up nearby · R to retrieve"],
  shoot: ["投籃","Shoot"],
  pickup: ["撿球","Pick up"],
  getBall: ["取球","Retrieve"],
  river: ["克維里拉河","Kvirila River"],
  north: ["北看臺","North terraces"],
  south: ["主看臺與拱廊","Main stand and arcade"],
  mineGate: ["礦區鐵門","Mine gate"],
  stairs: ["階梯","Stairs"],
  travelWarning: ["傳送會結束這次跟隨。","Fast travel ends the pursuit."],
  legend: ["圖例","Legend"],
  railway: ["礦區鐵路","Mine railway"],
  gravel: ["碎石路","Gravel road"],
  ore: ["錳礦石 ×8","Manganese ore ×8"],
  mapName: ["奇阿圖拉地圖","Map of Chiatura"],
  mapRegion: ["格魯吉亞 · 克維里拉河谷","Kvirila Valley, Georgia"],
  travel: ["點擊區域徽章快速傳送","Select a letter to travel there"],
  walkMap: ["沿碎石路往西，泳池後方就是礦區。","Follow the gravel road west. The mine lies beyond the pool."],
  walkBack: ["長廊在體育場南側，通往看臺。","The south arcade leads up to the stands."],
  exitStory: ["切換到自由探索","Switch to free roam"],
  switchConfirm: ["離開故事，改為自由探索？","Leave the story and explore freely?"],
  switchDone: ["已進入自由探索","Free roam enabled"],
};
const storageKey='chiatura.language';
const requested=new URLSearchParams(location.search).get('lang');
function initial(){
  if(/^zh(?:-|$)/i.test(requested))return 'zh';
  if(/^en(?:-|$)/i.test(requested))return 'en';
  try{
    const saved=localStorage.getItem(storageKey);
    if(saved==='zh'||saved==='en')return saved;
  }catch{}
  return /^zh/i.test(navigator.language)?'zh':'en';
}
export let language=initial();
export const local=(zh,en)=>language==='zh'?zh:en;
export const t=key=>local(...words[key]);
export const nameOf=z=>local(z.name,z.nameEn);
const listeners=new Set();
export function onLanguage(fn){listeners.add(fn);}
function paint(){
  document.documentElement.lang=local('zh-Hant','en');
  document.title=t('pageTitle');
  for(const el of document.querySelectorAll('[data-copy]'))el.textContent=t(el.dataset.copy);
  for(const el of document.querySelectorAll('[data-label]')){
    const text=t(el.dataset.label);
    el.setAttribute('aria-label',text);
    if(el.tagName==='BUTTON')el.title=text;
  }
  for(const button of document.querySelectorAll('[data-lang]')){
    button.setAttribute('aria-pressed',String(language===button.dataset.lang));
  }
  for(const fn of listeners)fn();
}
export function setLanguage(next){
  if(!['zh','en'].includes(next))return;
  language=next;
  try{localStorage.setItem(storageKey,next);}catch{}
  if(requested){
    const url=new URL(location.href);
    url.searchParams.set('lang',next);
    history.replaceState(null,'',url);
  }
  paint();
}
for(const el of document.querySelectorAll('[data-lang]')){
  el.addEventListener('click',()=>setLanguage(el.dataset.lang));
}
addEventListener('keydown',e=>{
  if(e.code==='KeyL'&&!e.repeat&&!e.metaKey&&!e.altKey&&!e.ctrlKey){
    setLanguage(local('en','zh'));
  }
});
paint();
