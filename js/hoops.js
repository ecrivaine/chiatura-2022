// Shared dimensions in metres. Both the scene and the ball's collision
// solver use these values, including the thickness of the steel rim.
import { HALL_Y } from './config.js';
export const goals=[[-151,1],[-123,-1]].map(([board,side])=>({
  board,side,x:board+side*.36,y:HALL_Y+3.05,z:0,radius:.225,tube:.023,
  low:HALL_Y+2.87,high:HALL_Y+3.966,halfWidth:.913,halfDepth:.033
}));
// The playing surface and the underside of the plaster ceiling also bound the ball.
export const hall={goals,floor:HALL_Y,ceiling:HALL_Y+7.19,
  bounds:{x0:-153.11,x1:-114.6,z0:-9.28,z1:9.28}};
// The west touchline barrier sits at x = -57. Keep the entire play
// area and both uprights on the same side of it.
const bounds={x0:-76,x1:-57.4,z0:-38.2,z1:-25.8};
export const outside={bounds,floor:.13,ceiling:Infinity,
  goals:[1,-1].map(side=>{
    const pole=side===1?bounds.x0+1.2:bounds.x1-1.2;
    return {pole,board:pole+side*.35,side,x:pole+side*.65,y:2.7,z:(bounds.z0+bounds.z1)/2,
      radius:.22,tube:.02,low:2.525,high:3.475,halfWidth:.8,halfDepth:.04};
  })};
export const gravity=9.81;
