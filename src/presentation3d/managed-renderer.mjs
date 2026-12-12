// Backend failover. A failed WebGL context cannot be reused as Canvas2D.
// Factories are synchronous, and each attempt receives a fresh canvas after failure.
export function createManagedRenderer(initialCanvas, factories, {onStatus=()=>{},replaceCanvas=(old)=>{const fresh=old.cloneNode(false);old.replaceWith(fresh);return fresh}}={}){
 let canvas=initialCanvas,renderer=null,next=0,disposed=false,scene=null,camera=null,angle=0,transforms=null,errors=[],generation=0;
 function status(){onStatus({backend:renderer?.backend??'Graphics offline',canvas,errors:[...errors],generation})}
 function release(){canvas.removeEventListener('webglcontextlost',lost);try{renderer?.dispose()}catch(e){errors.push(String(e))}renderer=null}
 function fresh(){canvas=replaceCanvas(canvas);generation++}
 function restore(){if(!scene)return;renderer.setScene(scene);if(camera)renderer.setCamera(camera,false);else renderer.setAngle(angle);if(transforms)renderer.setTransforms(transforms);else renderer.draw()}
 function choose(){while(!disposed&&next<factories.length){const f=factories[next++];try{renderer=f.create(canvas);restore();canvas.addEventListener('webglcontextlost',lost);status();return}catch(e){errors.push(f.name+': '+String(e));release();fresh()}}status()}
 function fail(error){if(disposed)return;errors.push((renderer?.backend??'Renderer')+': '+String(error));release();fresh();choose()}
 function lost(e){e.preventDefault();fail('graphics context lost')}
 function invoke(name,...args){if(disposed||!renderer)return;try{renderer[name](...args)}catch(e){fail(e)}}
 choose();
 return {get backend(){return renderer?.backend??'Graphics offline'},get canvas(){return canvas},get errors(){return [...errors]},setScene(s){scene=s;camera=null;transforms=null;invoke('setScene',s)},setAngle(a){angle=a;invoke('setAngle',a)},setCamera(c,redraw=true){camera=c;angle=0;invoke('setCamera',c,redraw)},setTransforms(t,redraw=true){transforms=t;invoke('setTransforms',t,redraw)},draw(){invoke('draw')},dispose(){if(disposed)return;disposed=true;release();scene=camera=transforms=null}};
}
