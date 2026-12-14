export type GraphicsMode='high'|'standard'|'low';
export interface GraphicsQuality {
 ready:Promise<unknown>;
 get():{choice:'hub'|GraphicsMode;mode:GraphicsMode;pendingLaunch:boolean};
 label():string;
 cycle():unknown;
 subscribe(fn:()=>void):()=>void;
 rendererOptions(options:{antialias:boolean}):{antialias:boolean};
 pixelRatio(standard:number,width:number,height:number):number;
}
export function graphicsQuality():GraphicsQuality|undefined {
 return (window as Window & {NarbeGraphics?:{openGame(id:string):GraphicsQuality}}).NarbeGraphics?.openGame('deadsignal');
}
