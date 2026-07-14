/**
 * Remove Attached Sounds When Dead
 *
 * Controls Ambient Sounds attached to tokens through Token Attacher.
 *
 * Behaviour:
 * - HP above 0 and not Dead: sound is enabled.
 * - HP at 0 or Dead status applied: sound is disabled.
 * - Dead status removed or creature healed: sound is restored.
 * - World startup: every scene is synchronised.
 */

const MODULE_ID = "remove-attached-sounds-when-dead";

/**
 * Prevent multiple connected GM clients from processing the same updates.
 */
function isActiveGM() {
  if (!game.user.isGM) return false;

  const activeGM = game.users.activeGM;

  // Permit the current GM if Foundry has not yet assigned activeGM.
  return !activeGM || activeGM.id === game.user.id;
}

/**
 * Accept either a canvas Token or a TokenDocument.
 */
function getTokenDocument(tokenEntry) {
  return tokenEntry?.document ?? tokenEntry;
}

/**
 * Determine whether an actor should be treated as dead.
 */
function actorIsDead(actor) {
  if (!actor) return false;

  const hp = Number(actor.system?.attributes?.hp?.value ?? 0);

  const hasDeadStatus = actor.effects?.some(effect => {
    return (
      effect.statuses?.has("dead") ||
      effect.name?.trim().toLowerCase() === "dead"
    );
  });

  return hp <= 0 || Boolean(hasDeadStatus);
}

/**
 * Retrieve the Ambient Sound IDs stored by Token Attacher.
 */
function getAttachedSoundIds(tokenDocument) {
  const soundIds =
    tokenDocument?.flags?.["token-attacher"]?.attached?.AmbientSound;

  return Array.isArray(soundIds) ? soundIds : [];
}

/**
 * Hide or restore every Ambient Sound attached to one token.
 */
async function setAttachedSoundsForToken(tokenEntry, hidden) {
  const tokenDocument = getTokenDocument(tokenEntry);
  if (!tokenDocument) return;

  const soundIds = getAttachedSoundIds(tokenDocument);
  if (!soundIds.length) return;

  const scene = tokenDocument.parent;

  if (!scene?.sounds) {
    console.warn(
      `${MODULE_ID} | Could not resolve the scene for token "${tokenDocument.name}".`
    );
    return;
  }

  for (const soundId of soundIds) {
    const sound = scene.sounds.get(soundId);

    if (!sound) {
      console.warn(
        `${MODULE_ID} | Attached Ambient Sound "${soundId}" was not found for token "${tokenDocument.name}".`
      );
      continue;
    }

    // Avoid unnecessary document updates.
    if (sound.hidden === hidden) continue;

    try {
      await sound.update({ hidden });

      console.log(
        `${MODULE_ID} | ${hidden ? "Stopped" : "Restored"} attached sound for "${tokenDocument.name}".`
      );
    } catch (error) {
      console.error(
        `${MODULE_ID} | Failed to update attached sound "${soundId}" for "${tokenDocument.name}".`,
        error
      );
    }
  }
}

/**
 * Synchronise all active tokens belonging to an actor.
 */
async function synchroniseActorSounds(actor) {
  if (!actor) return;

  const hidden = actorIsDead(actor);
  const tokens = actor.getActiveTokens(true, true);

  for (const tokenEntry of tokens) {
    await setAttachedSoundsForToken(tokenEntry, hidden);
  }
}

/**
 * Synchronise every token on a scene.
 */
async function synchroniseSceneSounds(scene) {
  if (!scene) return;

  for (const tokenDocument of scene.tokens) {
    const actor = tokenDocument.actor;
    if (!actor) continue;

    await setAttachedSoundsForToken(
      tokenDocument,
      actorIsDead(actor)
    );
  }
}

/**
 * Midi-QOL normally creates the Dead status when an NPC reaches 0 HP.
 */
Hooks.on("createActiveEffect", async effect => {
  if (!isActiveGM()) return;

  const isDeadEffect =
    effect.statuses?.has("dead") ||
    effect.name?.trim().toLowerCase() === "dead";

  if (!isDeadEffect) return;

  const actor = effect.parent;
  if (!actor) return;

  await synchroniseActorSounds(actor);
});

/**
 * Restore the sound when the Dead effect is removed and HP is above 0.
 */
Hooks.on("deleteActiveEffect", async effect => {
  if (!isActiveGM()) return;

  const wasDeadEffect =
    effect.statuses?.has("dead") ||
    effect.name?.trim().toLowerCase() === "dead";

  if (!wasDeadEffect) return;

  const actor = effect.parent;
  if (!actor) return;

  // Allow the actor effects collection to finish updating.
  await new Promise(resolve => setTimeout(resolve, 100));

  await synchroniseActorSounds(actor);
});

/**
 * Covers normal damage, healing, manual HP edits and effects that do not
 * create or remove the Dead status in the expected order.
 */
Hooks.on("updateActor", async (actor, changes) => {
  if (!isActiveGM()) return;

  const hpChanged = foundry.utils.hasProperty(
    changes,
    "system.attributes.hp.value"
  );

  if (!hpChanged) return;

  await synchroniseActorSounds(actor);
});

/**
 * Synchronise all scenes after the world has loaded.
 */
Hooks.once("ready", async () => {
  if (!isActiveGM()) return;

  console.log(`${MODULE_ID} | Starting attached-sound synchronisation.`);

  for (const scene of game.scenes) {
    await synchroniseSceneSounds(scene);
  }

  console.log(`${MODULE_ID} | Attached-sound synchronisation complete.`);
});