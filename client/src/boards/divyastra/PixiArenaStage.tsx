import { useEffect, useRef } from "react";
import { Application, Container, FillPattern, Graphics, Sprite, Text } from "pixi.js";
import { DIVYA_ASTRAS } from "@shared/games/divyastra/astras";
import { DIVYA_DT, DIVYA_GRAVITY } from "@shared/games/divyastra/physics";
import {
  DIVYA_TERRAIN_HEIGHT,
  DIVYA_TERRAIN_WIDTH,
  type DivyaAstraId,
  type DivyastraPublicState
} from "@shared/games/divyastra/types";
import {
  loadDivyastraTextures,
  REALM_PRESETS,
  type DivyastraTextureBundle
} from "./assetManifest";
import { playDivyaImpactSound } from "./divyaAudio";

interface PixiArenaStageProps {
  state: DivyastraPublicState;
  viewerId: string;
  myTurn: boolean;
  localAngle: number;
  localPower: number;
  selectedAstra: DivyaAstraId;
  onDragAim?: (angle: number, power: number) => void;
  onReplayComplete?: (seq: number) => void;
}

interface GlowParticle {
  sprite: Sprite;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  startScale: number;
}

function hexToNum(hex: string): number {
  return Number.parseInt(hex.replace("#", ""), 16) || 0x38bdf8;
}

function terrainSlopeAngle(terrain: number[], x: number): number {
  const xi = Math.max(4, Math.min(DIVYA_TERRAIN_WIDTH - 5, Math.round(x)));
  const yL = terrain[xi - 4] ?? terrain[xi] ?? 300;
  const yR = terrain[xi + 4] ?? terrain[xi] ?? 300;
  return Math.max(-0.42, Math.min(0.42, Math.atan2(yR - yL, 8)));
}

export function PixiArenaStage({
  state,
  viewerId,
  myTurn,
  localAngle,
  localPower,
  selectedAstra,
  onDragAim,
  onReplayComplete
}: PixiArenaStageProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);

  const liveRef = useRef({
    state,
    viewerId,
    myTurn,
    localAngle,
    localPower,
    selectedAstra,
    onDragAim,
    onReplayComplete
  });
  liveRef.current = {
    state,
    viewerId,
    myTurn,
    localAngle,
    localPower,
    selectedAstra,
    onDragAim,
    onReplayComplete
  };

  // Drag aiming state for slingshot canvas interaction
  const dragAimRef = useRef<{ active: boolean; chariotX: number; chariotY: number } | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let destroyed = false;
    let app: Application | null = null;

    const anim = {
      activeSeq: 0,
      replayStep: 0,
      impactsTriggered: false,
      hitStopMs: 0,
      shakeAmp: 0,
      camX: 0,
      camZoom: 1,
      eclipseAlpha: 0,
      prevP1X: state.chariots[state.turnOrder[0]]?.x ?? 185,
      prevP2X: state.chariots[state.turnOrder[1]]?.x ?? DIVYA_TERRAIN_WIDTH - 185,
      wheelRot0: 0,
      wheelRot1: 0,
      clock: 0
    };

    const boot = async () => {
      const created = new Application();
      await created.init({
        resizeTo: host,
        antialias: true,
        backgroundColor: 0x09061a,
        backgroundAlpha: 1,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
        autoDensity: true
      });
      if (destroyed) {
        created.destroy(true);
        return;
      }
      app = created;
      host.innerHTML = "";
      created.canvas.style.width = "100%";
      created.canvas.style.height = "100%";
      created.canvas.style.display = "block";
      host.appendChild(created.canvas);

      const textures: DivyastraTextureBundle = await loadDivyastraTextures();
      if (destroyed) return;

      // Layer 0 (Full Viewport): Skybox Nebula + Eclipse Overlay + Rotating Sky Mandala
      const skyLayer = new Container();
      const skySprite = new Sprite(textures.bgSkyNebula);
      skySprite.anchor.set(0.5, 0.5);
      const eclipseDim = new Graphics();
      const skyMandala = new Sprite(textures.vfxMandalaRing);
      skyMandala.anchor.set(0.5);
      skyMandala.blendMode = "add";
      skyMandala.tint = 0xfde047;
      skyMandala.alpha = 0.2;
      skyLayer.addChild(skySprite, eclipseDim, skyMandala);
      created.stage.addChild(skyLayer);

      // World Container scaled horizontally to show full 1050-unit width without clipping chariots
      const worldRoot = new Container();
      created.stage.addChild(worldRoot);

      // Layer 1: Far Misty Mountain Silhouettes (0.15x camera scroll)
      const farLayer = new Container();
      const farSprite = new Sprite(textures.bgFarTemples);
      farSprite.width = DIVYA_TERRAIN_WIDTH * 1.16;
      farSprite.height = 540;
      farSprite.position.set(-DIVYA_TERRAIN_WIDTH * 0.08, -95);
      farLayer.addChild(farSprite);

      // Layer 2: Mid Cliffs, Golden Temple Shrines, Waterfall & Atmospheric Violet Haze (0.40x)
      const midLayer = new Container();
      const midSprite = new Sprite(textures.bgMidCliffs);
      midSprite.width = DIVYA_TERRAIN_WIDTH * 1.18;
      midSprite.height = 560;
      midSprite.position.set(-DIVYA_TERRAIN_WIDTH * 0.09, -110);
      const midHazeGfx = new Graphics();
      midHazeGfx.rect(-120, -250, DIVYA_TERRAIN_WIDTH + 240, 720).fill({ color: 0x16092e, alpha: 0.36 });
      const mistGfx = new Graphics();
      midLayer.addChild(midSprite, midHazeGfx, mistGfx);

      // Layer 3: Sculpted Textured Destructible Terrain + Elemental Surface Veins
      const terrainLayer = new Container();
      const terrainGfx = new Graphics();
      const surfaceGfx = new Graphics();
      terrainLayer.addChild(terrainGfx, surfaceGfx);

      // Layer 4: Modular Chariot + Archer Rigs & Holographic Aim Arc
      const actorLayer = new Container();
      const aimArcGfx = new Graphics();

      const buildRig = (isLeft: boolean) => {
        const root = new Container();
        const groundShadow = new Graphics();
        groundShadow.ellipse(0, 2, 54, 9).fill({ color: 0x05020d, alpha: 0.65 });
        groundShadow.ellipse(0, 2, 36, 5).fill({ color: 0x05020d, alpha: 0.85 });

        const aura = new Sprite(textures.vfxGlowOrb);
        aura.anchor.set(0.5);
        aura.blendMode = "add";
        aura.tint = isLeft ? 0x38bdf8 : 0xfb7185;
        aura.scale.set(1.45);
        aura.position.set(0, -40);
        aura.alpha = 0.42;

        const chassisGroup = new Container();
        const hull = new Sprite(isLeft ? textures.chariotBlue : textures.chariotRed);
        hull.anchor.set(0.5, 0.94);
        hull.scale.set(isLeft ? 0.285 : -0.285, 0.285);

        const torso = new Sprite(isLeft ? textures.archerBody : textures.archerRedBody);
        torso.anchor.set(0.5, 0.96);
        torso.scale.set(isLeft ? 0.165 : -0.165, 0.165);
        torso.position.set(isLeft ? 2 : -2, -30);

        const bowArm = new Sprite(textures.archerBowArm);
        bowArm.anchor.set(0.16, 0.56);
        bowArm.scale.set(0.145);
        bowArm.position.set(isLeft ? 4 : -4, -66);

        const bowGlow = new Sprite(textures.vfxGlowOrb);
        bowGlow.anchor.set(0.5);
        bowGlow.blendMode = "add";
        bowGlow.scale.set(0.45);
        bowGlow.alpha = 0;
        bowGlow.position.set(isLeft ? 20 : -20, -66);

        chassisGroup.addChild(hull, torso, bowArm, bowGlow);

        const wardDome = new Graphics();
        const wardRing = new Sprite(textures.vfxMandalaRing);
        wardRing.anchor.set(0.5);
        wardRing.blendMode = "add";
        wardRing.tint = 0x10b981;
        wardRing.scale.set(0.42);
        wardRing.position.set(0, -52);
        wardRing.visible = false;

        root.addChild(groundShadow, aura, chassisGroup, wardDome, wardRing);
        return { root, chassisGroup, aura, hull, torso, bowArm, bowGlow, wardDome, wardRing };
      };

      const rig0 = buildRig(true);
      const rig1 = buildRig(false);
      const degreeLabel = new Text({
        text: "45°",
        style: {
          fontFamily: "system-ui, sans-serif",
          fontSize: 13,
          fontWeight: "800",
          fill: 0x7dd3fc,
          dropShadow: { color: 0x05020d, distance: 1, blur: 4, alpha: 0.9 }
        }
      });
      degreeLabel.anchor.set(0.5);
      degreeLabel.visible = false;
      actorLayer.addChild(aimArcGfx, degreeLabel, rig0.root, rig1.root);

      // Layer 5: Additive Blending VFX + Active Projectile Streaks + Particle Pool
      const vfxLayer = new Container();
      const boltGfx = new Graphics();
      const projSprites: Sprite[] = [0, 1, 2].map(() => {
        const s = new Sprite(textures.vfxArrowTrail);
        s.anchor.set(0.88, 0.5);
        s.blendMode = "add";
        s.scale.set(0.28, 0.22);
        s.visible = false;
        return s;
      });
      const projOrbs: Sprite[] = [0, 1, 2].map(() => {
        const s = new Sprite(textures.vfxGlowOrb);
        s.anchor.set(0.5);
        s.blendMode = "add";
        s.scale.set(0.32);
        s.visible = false;
        return s;
      });
      const shockMandala = new Sprite(textures.vfxMandalaRing);
      shockMandala.anchor.set(0.5);
      shockMandala.blendMode = "add";
      shockMandala.visible = false;

      vfxLayer.addChild(boltGfx, ...projSprites, ...projOrbs, shockMandala);

      const particles: GlowParticle[] = [];
      const spawnParticle = (
        x: number,
        y: number,
        tintHex: number,
        vx: number,
        vy: number,
        life: number,
        scale: number
      ) => {
        if (particles.length > 140) {
          const oldest = particles.shift()!;
          vfxLayer.removeChild(oldest.sprite);
          oldest.sprite.destroy();
        }
        const s = new Sprite(textures.vfxGlowOrb);
        s.anchor.set(0.5);
        s.blendMode = "add";
        s.tint = tintHex;
        s.position.set(x, y);
        s.scale.set(scale);
        vfxLayer.addChild(s);
        particles.push({ sprite: s, vx, vy, life, maxLife: life, startScale: scale });
      };

      // Ambient floating cosmic ember sparks across the sky
      const ambientSparks = Array.from({ length: 24 }, (_, idx) => {
        const s = new Sprite(textures.vfxGlowOrb);
        s.anchor.set(0.5);
        s.blendMode = "add";
        s.tint = idx % 3 === 0 ? 0xfde047 : idx % 3 === 1 ? 0x38bdf8 : 0xe879f9;
        s.scale.set(0.08 + (idx % 4) * 0.03);
        s.position.set((idx * 47) % DIVYA_TERRAIN_WIDTH, 30 + ((idx * 67) % 280));
        vfxLayer.addChild(s);
        return { s, phase: idx * 0.65, speedY: 6 + (idx % 5) * 3, speedX: 4 + (idx % 3) * 2 };
      });

      worldRoot.addChild(farLayer, midLayer, terrainLayer, actorLayer, vfxLayer);

      let cachedTerrainHash = "";
      let rockPattern: FillPattern | null = null;

      const rebuildTerrain = (cur: DivyastraPublicState) => {
        const hash = `${cur.config.realm}|${cur.shotSeq}|${cur.terrainSurface.join(",")}`;
        if (hash === cachedTerrainHash) return;
        cachedTerrainHash = hash;

        const realm = REALM_PRESETS[cur.config.realm] ?? REALM_PRESETS.devaloka_sky;
        skySprite.tint = realm.skyTint;

        if (!rockPattern) {
          rockPattern = new FillPattern(textures.texRockCliff, "repeat");
        }

        const pts: number[] = [-40, DIVYA_TERRAIN_HEIGHT + 60, -40, cur.terrain[0]!];
        for (let x = 0; x < cur.terrain.length; x += 4) {
          pts.push(x, cur.terrain[x]!);
        }
        pts.push(DIVYA_TERRAIN_WIDTH + 40, cur.terrain[DIVYA_TERRAIN_WIDTH - 1]!);
        pts.push(DIVYA_TERRAIN_WIDTH + 40, DIVYA_TERRAIN_HEIGHT + 60);

        terrainGfx.clear();
        terrainGfx.poly(pts).fill({
          fill: rockPattern,
          color: realm.rockTint
        });
        // Deep sculpted cliff base darkness
        terrainGfx.poly(pts).fill({ color: 0x070312, alpha: 0.22 });

        // Soft 2-pass sculpted stone rim: dark shadow bevel under lip + subtle warm mineral top highlight
        terrainGfx.moveTo(0, cur.terrain[0]! + 3);
        for (let x = 4; x < cur.terrain.length; x += 4) {
          terrainGfx.lineTo(x, cur.terrain[x]! + 3);
        }
        terrainGfx.stroke({ width: 5, color: 0x160905, alpha: 0.55 });

        terrainGfx.moveTo(0, cur.terrain[0]!);
        for (let x = 4; x < cur.terrain.length; x += 4) {
          terrainGfx.lineTo(x, cur.terrain[x]!);
        }
        terrainGfx.stroke({ width: 2, color: realm.rimHighlight, alpha: 0.45 });

        // Paint reactive glowing elemental veins along terrain ridge
        surfaceGfx.clear();
        for (let x = 0; x < cur.terrain.length - 4; x += 6) {
          const st = cur.terrainSurface[x];
          if (!st || st === "normal") continue;
          const y = cur.terrain[x]!;
          if (st === "fire") {
            surfaceGfx.ellipse(x, y + 2, 6, 3.5).fill({ color: 0xf97316, alpha: 0.85 });
            surfaceGfx.circle(x, y - 1, 2).fill({ color: 0xfde047, alpha: 0.92 });
          } else if (st === "flood") {
            surfaceGfx.ellipse(x, y + 1, 7, 3).fill({ color: 0x06b6d4, alpha: 0.82 });
          } else if (st === "rock") {
            surfaceGfx.rect(x, y - 1, 7, 6).fill({ color: 0xf59e0b, alpha: 0.48 });
          } else if (st === "scorched") {
            surfaceGfx.rect(x, y, 7, 4).fill({ color: 0x09050a, alpha: 0.65 });
          }
        }
      };

      created.ticker.add((ticker) => {
        const dtSec = Math.min(0.05, ticker.deltaMS / 1000);
        const {
          state: s,
          viewerId: vId,
          myTurn: isMine,
          localAngle: lAngle,
          localPower: lPower,
          selectedAstra: selAstra
        } = liveRef.current;

        anim.clock += dtSec;
        rebuildTerrain(s);

        const viewW = created.renderer.width;
        const viewH = created.renderer.height;

        // Full-bleed skybox cover across entire viewport
        const skyCoverScale = Math.max(
          viewW / Math.max(1, textures.bgSkyNebula.width),
          viewH / Math.max(1, textures.bgSkyNebula.height)
        );
        skySprite.scale.set(skyCoverScale * (1 + (anim.camZoom - 1) * 0.18));
        skySprite.position.set(viewW * 0.5 + anim.camX * 0.05, viewH * 0.5);
        skyMandala.position.set(viewW * 0.5 + anim.camX * 0.05, viewH * 0.44);

        // Width-preserving arena camera anchored near bottom so NEITHER chariot ever clips!
        const baseScale = viewW / DIVYA_TERRAIN_WIDTH;
        const scale = baseScale * anim.camZoom;

        const shakeX = anim.shakeAmp > 0.2 ? (Math.random() - 0.5) * anim.shakeAmp : 0;
        const shakeY = anim.shakeAmp > 0.2 ? (Math.random() - 0.5) * anim.shakeAmp : 0;
        anim.shakeAmp *= 0.86;

        worldRoot.scale.set(scale);
        worldRoot.position.set(
          (viewW - DIVYA_TERRAIN_WIDTH * scale) * 0.5 + anim.camX + shakeX,
          viewH - DIVYA_TERRAIN_HEIGHT * scale + shakeY
        );

        // Parallax drift matching camera offset
        farLayer.position.x = anim.camX * 0.15;
        farLayer.position.y = Math.sin(anim.clock * 1.1) * 2.5;
        midLayer.position.x = anim.camX * 0.4;

        // Ambient floating cosmic ember sparks
        for (const sp of ambientSparks) {
          sp.s.x = (sp.s.x + sp.speedX * dtSec + s.wind * 0.5 * dtSec + DIVYA_TERRAIN_WIDTH) % DIVYA_TERRAIN_WIDTH;
          sp.s.y -= sp.speedY * dtSec;
          if (sp.s.y < 10) sp.s.y = 330;
          sp.s.alpha = 0.22 + 0.35 * (0.5 + 0.5 * Math.sin(anim.clock * 2.2 + sp.phase));
        }

        // Wind mist ribbons & steam storm clouds
        mistGfx.clear();
        if (s.steamTurns > 0) {
          mistGfx.ellipse(DIVYA_TERRAIN_WIDTH * 0.5, 250, 195, 58).fill({ color: 0xe2e8f0, alpha: 0.34 });
          mistGfx.ellipse(DIVYA_TERRAIN_WIDTH * 0.46, 232, 130, 42).fill({ color: 0xffffff, alpha: 0.26 });
        }
        for (let i = 0; i < 4; i++) {
          const rx =
            ((i * 290 + anim.clock * (s.wind * 5 + 14)) % (DIVYA_TERRAIN_WIDTH + 160)) - 80;
          mistGfx.moveTo(rx - 40, 160 + i * 32).lineTo(rx + 45, 160 + i * 32).stroke({
            width: 2,
            color: 0xffffff,
            alpha: 0.08
          });
        }

        skyMandala.rotation += dtSec * (anim.eclipseAlpha > 0.2 ? 0.55 : 0.08);
        skyMandala.alpha = 0.16 + anim.eclipseAlpha * 0.55;
        anim.eclipseAlpha = Math.max(0, anim.eclipseAlpha - dtSec * 0.45);
        eclipseDim.clear();
        if (anim.eclipseAlpha > 0.01) {
          eclipseDim
            .rect(0, 0, viewW, viewH)
            .fill({ color: 0x05020f, alpha: anim.eclipseAlpha * 0.62 });
        }

        // Update both Chariot + Archer rigs
        const [p0Id, p1Id] = s.turnOrder;
        const c0 = s.chariots[p0Id];
        const c1 = s.chariots[p1Id];
        const activeId = s.turnOrder[s.turnIndex];

        const updateRig = (
          rig: ReturnType<typeof buildRig>,
          c: typeof c0,
          isLeft: boolean,
          idx: number
        ) => {
          if (!c) return;
          rig.root.position.set(c.x, c.y + 4);
          const slope = terrainSlopeAngle(s.terrain, c.x);
          rig.root.rotation = slope * 0.55;
          // Gentle hovering cosmic chariot float-bob
          rig.chassisGroup.position.y = Math.sin(anim.clock * 2.5 + idx * 1.4) * 1.8;

          // Live bow angle & glow when aiming
          const usedAngle = c.playerId === vId && isMine ? lAngle : c.angle;
          const usedPower = c.playerId === vId && isMine ? lPower : c.power;
          const rad = (usedAngle * Math.PI) / 180;
          if (isLeft) {
            rig.bowArm.scale.set(0.145, 0.145);
            rig.bowArm.rotation = -rad;
          } else {
            rig.bowArm.scale.set(-0.145, 0.145);
            rig.bowArm.rotation = Math.PI - rad;
          }
          rig.bowGlow.position.set(Math.cos(rad) * 24, -66 - Math.sin(rad) * 24);
          rig.aura.alpha = c.playerId === activeId ? 0.48 + Math.sin(anim.clock * 4) * 0.14 : 0.16;
          rig.bowGlow.alpha = c.playerId === activeId ? Math.min(0.85, usedPower / 110) : 0.1;
          rig.bowGlow.tint = hexToNum(
            DIVYA_ASTRAS[c.playerId === vId && isMine ? selAstra : "basic_arrow"].color
          );

          // Brahmadanda Emerald Cosmic Dome
          rig.wardDome.clear();
          if (c.brahmadandaTurns > 0) {
            rig.wardDome.circle(0, -52, 64).fill({ color: 0x10b981, alpha: 0.16 });
            rig.wardDome.circle(0, -52, 64).stroke({ width: 2.5, color: 0x6ee7b7, alpha: 0.85 });
            rig.wardRing.visible = true;
            rig.wardRing.rotation -= dtSec * 1.2;
          } else {
            rig.wardRing.visible = false;
          }
        };

        updateRig(rig0, c0, true, 0);
        updateRig(rig1, c1, false, 1);

        // Replay sequence tracking
        const replay = s.lastShotReplay;
        if (replay && replay.seq !== anim.activeSeq) {
          anim.activeSeq = replay.seq;
          anim.replayStep = 0;
          anim.impactsTriggered = false;
          if (replay.astra === "brahmastra" || replay.astra === "brahmadanda") {
            anim.eclipseAlpha = 1;
          }
        }

        // Handle active projectile animation
        boltGfx.clear();
        for (const sp of projSprites) sp.visible = false;
        for (const ob of projOrbs) ob.visible = false;
        shockMandala.visible = false;

        let replaying = false;
        if (replay && anim.replayStep <= replay.flightSteps + 26) {
          replaying = true;
          if (anim.hitStopMs > 0) {
            anim.hitStopMs = Math.max(0, anim.hitStopMs - ticker.deltaMS);
          } else {
            anim.replayStep += 1.05;
          }

          const stepInt = Math.floor(anim.replayStep);
          const astraDef = DIVYA_ASTRAS[replay.astra];
          const tint = hexToNum(astraDef.color);

          let leadX = DIVYA_TERRAIN_WIDTH * 0.5;
          let activeTraceCount = 0;

          for (let ti = 0; ti < Math.min(3, replay.trajectories.length); ti++) {
            const tr = replay.trajectories[ti]!;
            const pt = tr.find((p) => (p.t ?? 0) >= stepInt) ?? null;
            if (pt && stepInt <= (tr[tr.length - 1]?.t ?? tr.length)) {
              activeTraceCount++;
              leadX = pt.x;
              const sp = projSprites[ti]!;
              const ob = projOrbs[ti]!;
              sp.visible = !pt.underground;
              ob.visible = true;
              sp.tint = tint;
              ob.tint = pt.underground ? 0xf59e0b : tint;
              sp.position.set(pt.x, pt.y);
              ob.position.set(pt.x, pt.y);
              sp.rotation = Math.atan2(pt.vy ?? 0, pt.vx ?? 1);
              if (Math.random() < 0.72) {
                spawnParticle(
                  pt.x,
                  pt.y,
                  tint,
                  (Math.random() - 0.5) * 45,
                  (Math.random() - 0.5) * 45,
                  0.35,
                  pt.underground ? 0.18 : 0.22
                );
              }
              if (replay.astra === "indrastra" && ti > 0) {
                boltGfx
                  .moveTo(pt.x + (Math.random() - 0.5) * 20, 0)
                  .lineTo(pt.x, pt.y)
                  .stroke({ width: 3, color: 0xe0e7ff, alpha: 0.75 });
              }
            }
          }

          // Camera tracking & impact zoom/shake
          const targetCamX = Math.max(-90, Math.min(90, (DIVYA_TERRAIN_WIDTH * 0.5 - leadX) * 0.25));
          anim.camX += (targetCamX - anim.camX) * 0.08;
          anim.camZoom += ((activeTraceCount > 0 ? 1.07 : 1.12) - anim.camZoom) * 0.08;

          if (stepInt >= replay.flightSteps && !anim.impactsTriggered) {
            anim.impactsTriggered = true;
            const anyBlocked = replay.impacts.some((i) => i.blockedByBrahmadanda);
            anim.hitStopMs = replay.astra === "brahmastra" || replay.totalDamageDealt > 0 ? 60 : 0;
            anim.shakeAmp = replay.astra === "brahmastra" ? 14 : replay.totalDamageDealt > 0 ? 9 : 4;
            playDivyaImpactSound(replay.astra, anyBlocked);

            for (const imp of replay.impacts) {
              shockMandala.visible = true;
              shockMandala.position.set(imp.x, imp.y);
              shockMandala.tint = anyBlocked ? 0x10b981 : tint;
              shockMandala.scale.set(0.3);
              for (let p = 0; p < 22; p++) {
                const a = Math.random() * Math.PI * 2;
                const spd = 45 + Math.random() * 145;
                spawnParticle(imp.x, imp.y, tint, Math.cos(a) * spd, Math.sin(a) * spd - 35, 0.65, 0.32);
              }
            }
          }

          if (shockMandala.visible) {
            shockMandala.scale.set(shockMandala.scale.x + dtSec * 1.4);
            shockMandala.alpha = Math.max(0, 0.85 - (stepInt - replay.flightSteps) * 0.04);
          }

          if (stepInt >= replay.flightSteps + 24) {
            liveRef.current.onReplayComplete?.(replay.seq);
          }
        } else {
          // Idle smoothly centered camera
          anim.camX += (0 - anim.camX) * 0.08;
          anim.camZoom += (1 - anim.camZoom) * 0.08;
        }

        // Draw soft feathered quarter-protractor arc + degree readout & trajectory dots
        aimArcGfx.clear();
        degreeLabel.visible = false;
        const myChariot = s.chariots[vId];
        if (s.phase === "aiming" && isMine && !replaying && myChariot) {
          const rad = (lAngle * Math.PI) / 180;
          const sx = myChariot.x;
          const sy = myChariot.y - 62;
          const facingRight = myChariot.x < DIVYA_TERRAIN_WIDTH * 0.5;
          const arcStart = facingRight ? -Math.PI * 0.55 : Math.PI * 0.5;
          const arcEnd = facingRight ? 0.12 : Math.PI * 1.1;

          aimArcGfx.arc(sx, sy, 66, arcStart, arcEnd).stroke({ width: 1.6, color: 0x38bdf8, alpha: 0.65 });
          for (let deg = 0; deg <= 90; deg += 15) {
            const tickAng = facingRight ? (-deg * Math.PI) / 180 : Math.PI + (deg * Math.PI) / 180;
            aimArcGfx
              .moveTo(sx + Math.cos(tickAng) * 61, sy + Math.sin(tickAng) * 61)
              .lineTo(sx + Math.cos(tickAng) * 70, sy + Math.sin(tickAng) * 70)
              .stroke({ width: 1.5, color: 0x7dd3fc, alpha: 0.72 });
          }
          aimArcGfx
            .moveTo(sx, sy)
            .lineTo(sx + Math.cos(rad) * 76, sy - Math.sin(rad) * 76)
            .stroke({ width: 2.5, color: 0x7dd3fc, alpha: 0.95 });
          degreeLabel.text = `${lAngle}°`;
          degreeLabel.position.set(sx + Math.cos(rad) * 84, sy - Math.sin(rad) * 84 - 8);
          degreeLabel.visible = true;

          // Bright curved dashed trajectory preview
          const astraDef = DIVYA_ASTRAS[selAstra];
          if (selAstra !== "brahmadanda") {
            const speed = (225 + lPower * 4.55) * astraDef.speedMultiplier;
            const maxGuideDots = s.steamTurns > 0 ? 5 : 16;
            let px = sx;
            let py = sy;
            let pvx = Math.cos(rad) * speed;
            let pvy = -Math.sin(rad) * speed;
            const effW = selAstra === "brahmastra" || selAstra === "vayavyastra" ? s.wind * 0.25 : s.wind;

            for (let step = 1; step <= maxGuideDots * 3; step++) {
              pvx += effW * 1.15 * DIVYA_DT;
              pvy += DIVYA_GRAVITY * DIVYA_DT;
              px += pvx * DIVYA_DT;
              py += pvy * DIVYA_DT;
              if (step % 3 === 0) {
                const idx = step / 3;
                const a = Math.max(0.22, 0.96 - idx * 0.045);
                aimArcGfx.circle(px, py, 2.8).fill({ color: hexToNum(astraDef.glowColor), alpha: a });
              }
            }
          }
        }

        // Update additive particle pool
        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i]!;
          p.life -= dtSec;
          if (p.life <= 0) {
            vfxLayer.removeChild(p.sprite);
            p.sprite.destroy();
            particles.splice(i, 1);
            continue;
          }
          p.sprite.x += p.vx * dtSec;
          p.sprite.y += p.vy * dtSec;
          p.vy += 120 * dtSec;
          const ratio = p.life / p.maxLife;
          p.sprite.alpha = ratio;
          p.sprite.scale.set(p.startScale * ratio);
        }
      });
    };

    void boot();

    return () => {
      destroyed = true;
      app?.destroy(true, { children: true });
    };
  }, []);

  // Direct slingshot / sky drag-aiming
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!myTurn || !onDragAim) return;
    const c = state.chariots[viewerId];
    if (!c) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragAimRef.current = { active: true, chariotX: c.x, chariotY: c.y - 26 };
    updateDragFromEvent(e);
  };

  const updateDragFromEvent = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragAimRef.current;
    const host = hostRef.current;
    if (!drag?.active || !host || !onDragAim) return;
    const rect = host.getBoundingClientRect();
    const scale = Math.max(0.1, rect.width / DIVYA_TERRAIN_WIDTH);
    const worldTop = rect.height - DIVYA_TERRAIN_HEIGHT * scale;
    const wx = (e.clientX - rect.left) / scale;
    const wy = (e.clientY - rect.top - worldTop) / scale;
    const dx = wx - drag.chariotX;
    const dy = drag.chariotY - 30 - wy;
    if (Math.hypot(dx, dy) < 8) return;
    let deg = Math.round((Math.atan2(dy, dx) * 180) / Math.PI);
    deg = Math.max(8, Math.min(172, deg));
    const pwr = Math.round(Math.max(15, Math.min(100, Math.hypot(dx, dy) * 0.45)));
    onDragAim(deg, pwr);
  };

  const handlePointerUp = () => {
    dragAimRef.current = null;
  };

  return (
    <div
      ref={hostRef}
      onPointerDown={handlePointerDown}
      onPointerMove={updateDragFromEvent}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="relative h-full w-full touch-none select-none overflow-hidden bg-[#09061a]"
    />
  );
}
