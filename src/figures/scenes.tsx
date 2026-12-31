import * as core from './core';
import * as legs from './legs';
import { legPress, romanianDeadlift } from './press-and-hinge';
import * as pull from './pull';
import * as push from './push';
import type { Scene } from './scene';

/** Every exercise's animation, by exercise ID. */
export const SCENES: Record<string, Scene> = {
  'leg-press': legPress,
  'goblet-squat': legs.gobletSquat,
  'step-up': legs.stepUp,
  'chest-press': push.chestPress,
  'db-bench': push.benchPress,
  'incline-push-up': push.inclinePushUp,
  'cable-row': pull.cableRow,
  'db-row': pull.dumbbellRow,
  'row-machine': pull.rowMachine,
  'db-rdl': romanianDeadlift,
  'leg-curl': legs.legCurl,
  'glute-bridge': legs.gluteBridge,
  'dead-bug': core.deadBug,
  'reverse-crunch': core.reverseCrunch,
  'bird-dog': core.birdDog,
  plank: core.plank,
  'knee-plank': core.kneePlank,
  'lat-pulldown': pull.pulldown,
  'straight-arm-pulldown': pull.straightArmPulldown,
  'db-shoulder-press': push.dumbbellShoulderPress,
  'shoulder-press': push.machineShoulderPress,
  'kneeling-press': push.kneelingPress,
  'cable-crunch': core.cableCrunch,
  'ab-machine': core.abMachine,
  'pallof-press': core.pallofPress,
  'side-plank': core.sidePlank,
  'lateral-raise': push.lateralRaise,
  'cable-lateral-raise': push.cableLateralRaise,
  'triceps-pushdown': push.pushdown,
  'triceps-extension': push.overheadExtension,
  'db-curl': pull.dumbbellCurl,
  'cable-curl': pull.cableCurl,
};
