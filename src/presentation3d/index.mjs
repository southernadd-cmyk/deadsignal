export {INTERIOR_ROOMS,interiorPreset,buildInterior,VERSION,shipProfile,bodyProfile,buildStation,buildAsteroid,buildDerelict,buildDebris,buildMiningRig,buildNebula,buildShip,buildCelestial,buildRings,starfield,createScene} from './geometry.mjs';
export {roster} from './roster.mjs';
export {createThreeRenderer} from './three-renderer.mjs';
export {createWebGLRenderer} from './webgl-renderer.mjs';
export {createSoftwareRenderer} from './software-renderer.mjs';

export {compileReplay,createCombatScene,sampleCombat,combatPreset} from './combat-replay.mjs';
export {createNavigationScene,createOrbitalSurvey,createJumpPreview,sampleJump,navigationPreset,JUMP_DURATION} from './navigation.mjs';
export {NARRATIVE_STAGES,encounterStages,narrativeSamples,cinematicSamples,createNarrativeScene,createCinematicBeat} from './narrative.mjs';

export {CAMERA_SHOTS,createCameraTrack,sampleCamera,narrativeCameraTrack,createCameraDemo,sampleCameraDemo,sampleCombatCamera} from './camera-director.mjs';

export {createManagedRenderer} from './managed-renderer.mjs';

export {createAmbientScene,sampleAmbient,sampleCharacter} from './ambient-motion.mjs';

// DS09-6: exact equipped-weapon geometry and bounded render-only damage reactions.
export {WEAPON_STYLES,buildWeaponEffect,buildWearEffect,wearLevel,impactRecoil} from './weapon-fx.mjs';

export {createCombatPlaybackClock,combatFrameIntervalMs,MAX_REPLAY_FRAME_DELTA_MS} from './replay-timing.mjs';

export {createStage} from './stage.mjs';

export {createTitleStage,createBridgeStage,sampleTitleIdle} from './title-bridge.mjs';

export {createNavigationStage,createJumpStage,createEncounterStage} from './navigation-encounter-stage.mjs';

export {createDockStage,createCrewStage} from './dock-crew-stage.mjs';

export {createCombatPlanningStage,createCombatResolutionStage} from './combat-stage.mjs';

export {createEndingStage} from './ending-stage.mjs';
