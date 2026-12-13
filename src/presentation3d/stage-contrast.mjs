// Flat grayscale material classes preserve silhouette and face boundaries
// without lighting, bloom or changing the underlying geometry.
export function highContrastGeometry(g){
 for(let i=0;i<g.colors.length;i+=3){
  const lum=.2126*g.colors[i]+.7152*g.colors[i+1]+.0722*g.colors[i+2];
  const nx=g.normals[i]??0,ny=g.normals[i+1]??0,nz=g.normals[i+2]??0;
  const face=Math.abs(ny)>.7?1:Math.abs(nx)>Math.abs(nz)?.72:.87;
  const base=lum>.65?1:lum>.36?.82:lum>.15?.58:.34;
  const v=Math.max(.26,Math.min(1,base*face));
  g.colors[i]=g.colors[i+1]=g.colors[i+2]=v;
 }
 g.emission=g.emission.map(()=>1);
 return g;
}
