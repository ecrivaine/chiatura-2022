// 17:09:28 shows a chipped flight opening straight onto daylight.
// Its exact bay is inferred. This axis lines up with an existing door.
export const passage={
  x:-75+14.5*150/22, half:1.33, start:65.96,
  exit:46+8*1.36, sky:46+12*1.36,
  top:.35+7.5*.42, bottom:.215, count:20
};
export function inPassage(x,z,margin=0){
  const a=passage;
  return Math.abs(x-a.x)<a.half+margin&&z>=a.exit&&z<a.start;
}
export function passageHeight(z,smooth=false){
  const a=passage,ratio=Math.min(1,Math.max(0,(a.start-z)/(a.start-a.exit)));
  return a.bottom+(a.top-a.bottom)*(smooth?ratio:Math.ceil(ratio*a.count)/a.count);
}
