// Shared lighting coefficients for GPU and Canvas fallback. No gameplay state.
const unit=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)};
const keyDir=unit([.35,.8,.65]),fillDir=unit([-.7,.15,-.3]),rimDir=unit([-.4,.5,-.8]);
export function shadeSurface(col,n,emission){
 const N=unit(n),d=v=>Math.max(0,N.reduce((s,x,i)=>s+x*v[i],0));
 const key=d(keyDir),fill=d(fillDir),rim=d(rimDir)**2,sky=N[1]*.5+.5,e=Math.max(0,Math.min(1,emission));
 return col.map((c,i)=>Math.max(0,Math.min(1,(c*(.24+.65*key+[.12,.18,.25][i]*sky+[.12,.19,.28][i]*fill)+[.055,.09,.14][i]*rim*(.3+.7*c))*(1-e)+c*e)));
}
export const shading=`
vec3 shade(vec3 col, vec3 n, float emission) {
 vec3 N=n/max(length(n),0.00001);
 float key=max(0.0,dot(N,normalize(vec3(0.35,0.8,0.65))));
 float fill=max(0.0,dot(N,normalize(vec3(-0.7,0.15,-0.3))));
 float rim=pow(max(0.0,dot(N,normalize(vec3(-0.4,0.5,-0.8)))),2.0);
 float sky=N.y*0.5+0.5;
 vec3 lit=col*(0.24+0.65*key+vec3(0.12,0.18,0.25)*sky+vec3(0.12,0.19,0.28)*fill)+vec3(0.055,0.09,0.14)*rim*(0.3+0.7*col);
 return clamp(mix(lit,col,clamp(emission,0.,1.)),0.,1.);
}`;
export const threeVertex=`attribute vec3 color; attribute float emissive; varying vec3 vColor; varying vec3 vNormal; varying float vEmissive;
void main(){vColor=color;vNormal=mat3(modelMatrix)*normal;vEmissive=emissive;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
export const threeFragment=`varying vec3 vColor; varying vec3 vNormal; varying float vEmissive;${shading}
void main(){gl_FragColor=vec4(shade(vColor,vNormal,vEmissive),1.);}`;
