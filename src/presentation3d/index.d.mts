export type Vec3 = [number, number, number];
export type Archetype = 'wayfarer' | 'raider' | 'drone' | 'interceptor' | 'salvager' | 'sentinel';
export type Mode = 'ship' | 'terrestrial' | 'moon' | 'gas' | 'system' | 'station' | 'asteroids' | 'abandoned' | 'derelict' | 'mining' | 'nebula' | 'interior' | 'combat' | 'navigation' | 'orbital' | 'jump' | 'narrative' | 'camera';
export interface ShipDescriptor { id:string; archetype:Archetype; name?:string; }
export interface Geometry { positions:number[]; normals:number[]; colors:number[]; emission:number[]; parts:number; profile?:{family:string;[key:string]:unknown}; }
export interface SceneDescriptor { seed:number|string; mode:Mode; objects:{name:string;geometry:Geometry;position:Vec3;rotation:Vec3;scale:number}[]; stars:{positions:number[];colors:number[];sizes:number[]};nebula?:Nebula;camera:{eye:Vec3;target:Vec3;height:number};description:string;profile:{family:string;[key:string]:unknown};composition:string; interior?:InteriorDescriptor; combat?:CombatDescriptor; navigation?:NavigationDescriptor; jump?:JumpDescriptor; narrative?:NarrativeDescriptor; }
export interface Renderer { backend:string; setScene(scene:SceneDescriptor):void;setAngle(radians:number):void;setCamera(camera:CameraPose|null,redraw?:boolean):void;setTransforms(transforms:Transform[],redraw?:boolean):void;draw():void;dispose():void; }
export const VERSION:string;
export const roster:ShipDescriptor[];
export function buildShip(options?:{seed?:number|string;id?:string;archetype?:Archetype}):Geometry;
export function buildCelestial(options?:{seed?:number|string;id?:string;kind?:'terrestrial'|'moon'|'gas'|'star';radius?:number;detail?:number}):Geometry;
export function buildRings(radius:number,seed:number|string,bands?:number):Geometry;
export function starfield(seed:number|string,count?:number):SceneDescriptor['stars'];
export function createScene(options?:{seed?:number|string;mode?:Exclude<Mode,'combat'|'navigation'|'orbital'|'jump'|'narrative'|'camera'>;ship?:ShipDescriptor;state?:InteriorState;highlight?:string|null}):SceneDescriptor;
export function createThreeRenderer(THREE:unknown,canvas:HTMLCanvasElement,quality?:import('../access/graphics').GraphicsQuality):Renderer;
export function createWebGLRenderer(canvas:HTMLCanvasElement,quality?:import('../access/graphics').GraphicsQuality):Renderer;
export function createSoftwareRenderer(canvas:HTMLCanvasElement,quality?:import('../access/graphics').GraphicsQuality):Renderer;

export function shipProfile(options?:{seed?:number|string;id?:string;archetype?:Archetype}):{family:string;palette:number[];condition:string;asymmetry:number;auxThrusters:number};
export function bodyProfile(options?:{seed?:number|string;id?:string;kind?:'terrestrial'|'moon'|'gas'|'star'}):{family:string;rings:number;tilt:number;roughness:number;moonCount:number};
export function buildStation(seed:number|string,options?:{abandoned?:boolean}):Geometry;
export function buildAsteroid(seed:number|string,radius?:number):Geometry;

export interface Nebula {family:string;positions:number[];colors:number[];sizes:number[];opacity:number[]}
export function buildNebula(seed:number|string):Nebula;
export function buildDerelict(seed:number|string):Geometry;
export function buildDebris(seed:number|string):Geometry;
export function buildMiningRig(seed:number|string):Geometry;

export interface InteriorState {ship:{systems:Record<string,{integrity:number;power:number}>;fires?:string[];breaches?:string[]};crew:{id:string;name?:string;status:'ok'|'down'|'dead';station?:string|null;hp?:number}[]}
export interface InteriorDescriptor {objects:SceneDescriptor['objects'];labels:{id:string;text:string;position:Vec3;status:string;integrity?:number;power?:number;fire?:boolean;breach?:boolean}[];rooms:{id:string;name:string;integrity:number;power:number;status:string;fire:boolean;breach:boolean;crew:string[]}[];crew:{id:string;name:string;status:string;station:string|null;hp?:number}[];deceased:string[]}
export const INTERIOR_ROOMS:string[];
export function interiorPreset(name?:'normal'|'damage'|'expanded'|'blackout'):InteriorState;
export function buildInterior(options?:{seed?:number|string;state?:InteriorState;highlight?:string|null}):InteriorDescriptor;

export interface Transform {position:Vec3;rotation:Vec3;scale:number}
export type CombatSide = 'player'|'enemy';
export interface CombatHealth {hull:number;hullMax:number;shield:number;shieldMax:number;status:'active'|'destroyed'|'retreated'}
export type CombatSnapshot=Record<CombatSide,CombatHealth>;
export type CombatEventKind='scan'|'shot'|'evade'|'brace'|'repair'|'recharge'|'interrupt'|'destroy'|'retreat'|'message';
export interface CombatEvent {kind:CombatEventKind;actor:CombatSide;text:string;after?:CombatSnapshot;weapon?:'laser'|'pulse'|'ion'|'rail'|'torpedo'|'energy';weaponId?:string;targetSystem?:'weapons'|'engines'|'shields'|'bridge'|'reactor'|'life_support'|'medbay'|'cargo';systemDisabled?:boolean;outcome?:'hit'|'miss'|'absorbed'}
export interface WeaponStyle {shape:string;colour:number;lanes:number;spread:number;projectile:boolean}
export const WEAPON_STYLES:Readonly<Record<string,WeaponStyle>>;
export function buildWeaponEffect(shape:string,colour:number):Geometry;
export function buildWearEffect(kind:'scorch'|'outage'):Geometry;
export function wearLevel(hull:number,hullMax:number):number;
export function impactRecoil(beat:CombatBeat,p:number,side:CombatSide):{x:number;y:number;roll:number;scale:number}|null;
export interface CombatReplay {initial:CombatSnapshot;events:CombatEvent[]}
export interface CombatBeat extends CombatEvent {index:number;start:number;end:number;duration:number;impact:number;before:CombatSnapshot;after:CombatSnapshot}
export interface CompiledReplay {initial:CombatSnapshot;beats:CombatBeat[];duration:number;final:CombatSnapshot}
export interface CombatDescriptor {compiled:CompiledReplay;slots:Record<string,number>;directions:Vec3[];enemyName:string}
export interface CombatFrame {time:number;progress:number;index:number;kind:CombatEventKind;text:string;state:CombatSnapshot;transforms:Transform[];finished:boolean}
export function compileReplay(input:CombatReplay):CompiledReplay;
export function createCombatScene(options:{seed?:number|string;enemy?:ShipDescriptor;replay:CombatReplay}):SceneDescriptor & {combat:CombatDescriptor};
export function sampleCombat(scene:SceneDescriptor & {combat:CombatDescriptor},time:number):CombatFrame;
export function combatPreset(name?:'victory'|'defence'|'retreat'|'enemy-flee'|'defeat'|'repair'):CombatReplay;

export interface ChartNode {id:string;name?:string;kind?:string;discovered:boolean;position:[number,number]}
export interface ChartEdge {from:string;to:string;fuel:number;supplies:number;visible:boolean;available:boolean;reason?:string}
export interface SectorChart {id:string;name:string;current:string;visited:string[];nodes:ChartNode[];edges:ChartEdge[]}
export interface ChartLabel {id:string;text:string;position:Vec3;status:string;selected?:boolean}
export interface ChartRoute {id:string;name:string;fuel:number;supplies:number;available:boolean;reason?:string}
export interface NavigationDescriptor {sectorId:string;name:string;current?:string;labels:ChartLabel[];routes:ChartRoute[];selected:string|null}
export interface JumpDescriptor {from:string;to:string;name:string;duration:number;directions:Vec3[]}
export interface JumpFrame {progress:number;finished:boolean;transforms:Transform[];text:string}
export const JUMP_DURATION:number;
export function navigationPreset(index?:number):SectorChart;
export function createNavigationScene(options:{seed?:number|string;sector:SectorChart;selected?:string|null}):SceneDescriptor & {navigation:NavigationDescriptor};
export function createOrbitalSurvey(options:{seed?:number|string;sector:SectorChart;nodeId:string}):SceneDescriptor & {navigation:NavigationDescriptor};
export function createJumpPreview(options:{seed?:number|string;sector:SectorChart;to:string}):SceneDescriptor & {jump:JumpDescriptor};
export function sampleJump(scene:SceneDescriptor & {jump:JumpDescriptor},elapsed:number):JumpFrame;

export interface NarrativeCast {id:string;status:'ok'|'down'|'dead'}
export interface NarrativeBeat {speakerId:string;visualDirection:string;text:string;stage:string}
export interface NarrativeRecord {id:string;title?:string;beats:NarrativeBeat[]}
export interface NarrativeDescriptor {stage:string;title:string;text:string;encounterId:string|null;sceneId:string|null;cast:string[];cinematic?:{recordId:string;beatIndex:number;total:number;speakerId:string;visualDirection:string}}
export const NARRATIVE_STAGES:string[];
export const encounterStages:Record<string,{stage:string;category:string}>;
export const narrativeSamples:{id:string;sceneId:string;title:string;text:string}[];
export const cinematicSamples:NarrativeRecord[];
export function createNarrativeScene(options:{seed?:number|string;stage?:string;encounterId?:string;sceneId?:string;title:string;text:string;cast?:NarrativeCast[]}):SceneDescriptor;
export function createCinematicBeat(options:{seed?:number|string;record:NarrativeRecord;beatIndex:number;crew?:NarrativeCast[]}):SceneDescriptor;

export interface CameraPose {eye:Vec3;target:Vec3;height:number}
export interface CameraTrack {id:string;label:string;duration:number;keys:{at:number;eye:Vec3;target:Vec3}[]}
export interface CameraFrame {camera:CameraPose;progress:number;finished:boolean;label:string}
export const CAMERA_SHOTS:string[];
export function createCameraTrack(scene:SceneDescriptor,id:string,speakerId?:string):CameraTrack;
export function sampleCamera(track:CameraTrack,time:number,options?:{reducedMotion?:boolean}):CameraFrame;
export function narrativeCameraTrack(scene:SceneDescriptor):CameraTrack|null;
export function createCameraDemo(options?:{seed?:number|string;shot?:'flyby'|'dock'|'departure'}):SceneDescriptor & {cameraTrack:CameraTrack};
export function sampleCameraDemo(scene:SceneDescriptor & {cameraTrack:CameraTrack},time:number,options?:{reducedMotion?:boolean}):CameraFrame & {transforms:Transform[]};
export function sampleCombatCamera(scene:SceneDescriptor & {combat:CombatDescriptor},frame:CombatFrame,options?:{reducedMotion?:boolean}):CameraPose;

export function createManagedRenderer(canvas:HTMLCanvasElement,factories:{name:string;create:(canvas:HTMLCanvasElement)=>Renderer}[],options?:{onStatus?:(status:{backend:string;canvas:HTMLCanvasElement;errors:string[];generation:number})=>void;replaceCanvas?:(canvas:HTMLCanvasElement)=>HTMLCanvasElement}):Renderer & {readonly canvas:HTMLCanvasElement;readonly errors:string[]};

export const MAX_REPLAY_FRAME_DELTA_MS:number;
export function combatFrameIntervalMs(backend?:string):number;
export function createCombatPlaybackClock():{sample(now:number,visible?:boolean):number;reset():void};

export type StageQuality='Auto'|'High'|'Standard'|'Low';
export type StageBreakpoint='wide'|'medium'|'narrow';
export interface StageScene extends SceneDescriptor {focusTargets?:Record<string,{object:string;label:string;relatedObjects?:string[];offset?:Vec3;ringScale?:number}>;framing?:Partial<Record<StageBreakpoint,CameraPose>>;staticFallback?:string;background?:Vec3}
export interface StageFocus {cardId:string;object:string;label:string;position:{x:number;y:number}|null}
export interface Stage {setScene(s:StageScene):void;setFocus(id:string|null):void;setBreakpoint(b:StageBreakpoint):void;setQuality(q:StageQuality):void;setReducedMotion(b:boolean):void;setHighContrast(b:boolean):void;resize(w:number,h:number):void;renderStatic():Promise<Blob>;dispose():void;readonly backend:string;readonly canvas:HTMLCanvasElement;readonly focus:StageFocus|null;readonly elapsed:number}
export function createStage(canvas:HTMLCanvasElement,THREE:unknown,options?:{quality?:StageQuality;reducedMotion?:boolean;highContrast?:boolean;onFocus?:(focus:StageFocus|null)=>void;onStatus?:(status:{backend:string;canvas:HTMLCanvasElement;errors:string[];generation:number})=>void}):Stage;

export function createTitleStage(options?:{seed?:number|string}):StageScene & {idleMotion:'title'};
export function sampleTitleIdle(scene:StageScene,elapsed:number,options?:{reducedMotion?:boolean}):Transform[];
export function createBridgeStage(options:{seed?:number|string;state:InteriorState;roomCards?:Record<string,string>;labels?:Record<string,string>}):StageScene & {interior:InteriorDescriptor};

export function createNavigationStage(options:{seed?:number|string;sector:SectorChart;routeCards?:Record<string,string>;labels?:Record<string,string>}):StageScene & {navigation:NavigationDescriptor};
export function createJumpStage(options:{seed?:number|string;sector:SectorChart;to:string}):StageScene & {jump:JumpDescriptor};
export function createEncounterStage(options:{seed?:number|string;stage?:string;encounterId?:string;sceneId?:string;title:string;text:string;cast?:NarrativeCast[];choiceTargets?:Record<string,string>;labels?:Record<string,string>}):StageScene;

export function createDockStage(options?:{seed?:number|string;cards?:Record<string,string>;labels?:Record<string,string>;hireCandidate?:NarrativeCast|null}):StageScene;
export function createCrewStage(options:{seed?:number|string;crew:NarrativeCast[];cards?:Record<string,string>;labels?:Record<string,string>}):StageScene;

export function createCombatPlanningStage(options:{seed?:number|string;enemy:ShipDescriptor;health:CombatSnapshot;playerSystems?:string[];enemySystems?:string[];intent?:{targetSystem:string;text:string}|null;cards?:Record<string,string>;labels?:Record<string,string>}):StageScene;
export function createCombatResolutionStage(options:{seed?:number|string;enemy?:ShipDescriptor;replay:CombatReplay}):StageScene & {combat:CombatDescriptor};

export type EndingTableauId='restore'|'isolate'|'destroy';
export type EndingTableauVariant='restore_verified'|'restore_supervised'|'isolate_cooperative'|'isolate_solitary'|'destroy';
export interface EndingTableau {endingId:EndingTableauId;variantId:EndingTableauVariant;title:string;text:string;cost:string;future:string}
export function createEndingStage(options:EndingTableau & {seed?:number|string}):StageScene & {ending:EndingTableau};
