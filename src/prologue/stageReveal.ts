/** Ease the camera between the normal stage and a memory tableau. */
export function revealEase(value:number){
 const t=Math.max(0,Math.min(1,value));
 return t*t*(3-2*t);
}
