import { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  DoorOpen,
  MessageCircle,
  Mic,
  MicOff,
  PhoneOff,
  RefreshCw,
  UserCheck,
  X
} from "lucide-react";
import type { GameId } from "@shared/engine";
import {
  loadProfile,
  saveProfile,
  uploadAvatarUrlIfNeeded,
  type GuestProfile
} from "./utils/profile";
import { DEFAULT_GAME_BOARD_THEMES, type BoardThemeId } from "./utils/boardThemes";
import { hasSeenGameRules, markGameRulesSeen } from "./utils/gameRules";
import { preloadGameAssets } from "./utils/assetPreloader";
import { playSound, setHapticsEnabled, setSoundEnabled } from "./utils/sound";
import {
  applyScreenOrientation,
  loadOrientationPref,
  prefersLandscapeForGame,
  saveOrientationPref,
  type ScreenOrientationPref
} from "./utils/screenOrientation";
import { setRoomActionBridge } from "./utils/roomActionBridge";
import { applyAppUpdate, setPwaMidMatch, useAppUpdateReady } from "./utils/pwaUpdater";
import {
  clearRoomCache,
  loadActiveRoomCode,
  loadReconnectRoomHint,
  type ReconnectRoomHint,
  useRoom
} from "./hooks/useRoom";
import { useVoiceChat } from "./hooks/useVoiceChat";
import { useDashboard } from "./hooks/useDashboard";
import { syncCareerStatsToCloud, useCareerStats } from "./hooks/useCareerStats";
import { useSocialPresence } from "./hooks/useSocialPresence";
import { useWakeLock } from "./hooks/useWakeLock";
import { useGlobalTurnTransition } from "./hooks/useGlobalTurnTransition";
import { syncProfileToCloud } from "./services/cloudSyncService";
import {
  applyAuthSessionToClient,
  completeGoogleLogin,
  restoreAuthenticatedSession,
  syncAuthenticatedSnapshot
} from "./services/authService";
import { applyMergedCareerStats, loadCareerStats } from "./utils/careerStats";
import { applySyncedCoins } from "./hooks/useDashboard";
import { mergeCoinBalances } from "@shared/stats";
import { AuthAccountModal } from "./components/common/AuthAccountModal";
import { Home } from "./views/Home";
import { ChatDrawer, FloatingReactions, TopBar } from "./components/SocialLayer";
import { GameHeader } from "./components/gameplay/shared/GameHeader";
import { RoomInfoBar } from "./components/gameplay/shared/RoomInfoBar";
import { SoundEmoteDock } from "./components/gameplay/shared/SoundEmoteDock";
import { BoardThemePicker } from "./components/gameplay/shared/BoardThemePicker";
import { GameSettingsDrawer } from "./components/gameplay/shared/GameSettingsDrawer";
import { SpectatorBar } from "./components/gameplay/shared/SpectatorBar";
import { GameRulesModal } from "./components/common/GameRulesModal";

const Lobby = lazy(() => import("./views/Lobby").then((m) => ({ default: m.Lobby })));
const InviteModal = lazy(() =>
  import("./components/InviteModal").then((m) => ({ default: m.InviteModal }))
);
const WordleBoard = lazy(() =>
  import("./boards/WordleBoard").then((m) => ({ default: m.WordleBoard }))
);
const UnoTable = lazy(() =>
  import("./boards/UnoTable").then((m) => ({ default: m.UnoTable }))
);
const PokerTable = lazy(() =>
  import("./boards/PokerTable").then((m) => ({ default: m.PokerTable }))
);
const LudoBoard = lazy(() =>
  import("./boards/LudoBoard").then((m) => ({ default: m.LudoBoard }))
);
const SnakesBoard = lazy(() =>
  import("./boards/SnakesBoard").then((m) => ({ default: m.SnakesBoard }))
);
const ScribbleBoard = lazy(() =>
  import("./boards/ScribbleBoard").then((m) => ({ default: m.ScribbleBoard }))
);
const CrosswordBoard = lazy(() =>
  import("./boards/CrosswordBoard").then((m) => ({ default: m.CrosswordBoard }))
);
const CrossplayBoard = lazy(() =>
  import("./boards/CrossplayBoard").then((m) => ({ default: m.CrossplayBoard }))
);
const ImposterBoard = lazy(() =>
  import("./boards/ImposterBoard").then((m) => ({ default: m.ImposterBoard }))
);
const SpyfallBoard = lazy(() =>
  import("./boards/SpyfallBoard").then((m) => ({ default: m.SpyfallBoard }))
);
const WerewolfBoard = lazy(() =>
  import("./boards/WerewolfBoard").then((m) => ({ default: m.WerewolfBoard }))
);
const MafiaBoard = lazy(() =>
  import("./boards/MafiaBoard").then((m) => ({ default: m.MafiaBoard }))
);
const Connect4Board = lazy(() =>
  import("./boards/Connect4Board").then((m) => ({ default: m.Connect4Board }))
);
const TicTacToeBoard = lazy(() =>
  import("./boards/TicTacToeBoard").then((m) => ({ default: m.TicTacToeBoard }))
);
const DotsBoard = lazy(() =>
  import("./boards/DotsBoard").then((m) => ({ default: m.DotsBoard }))
);
const RpsBoard = lazy(() =>
  import("./boards/RpsBoard").then((m) => ({ default: m.RpsBoard }))
);
const BluffBoard = lazy(() =>
  import("./boards/BluffBoard").then((m) => ({ default: m.BluffBoard }))
);
const TeenPattiBoard = lazy(() =>
  import("./boards/TeenPattiBoard").then((m) => ({ default: m.TeenPattiBoard }))
);
const BlackjackBoard = lazy(() =>
  import("./boards/BlackjackBoard").then((m) => ({ default: m.BlackjackBoard }))
);
const ChessBoard = lazy(() =>
  import("./boards/ChessBoard").then((m) => ({ default: m.ChessBoard }))
);
const CheckersBoard = lazy(() =>
  import("./boards/CheckersBoard").then((m) => ({ default: m.CheckersBoard }))
);
const OthelloBoard = lazy(() =>
  import("./boards/OthelloBoard").then((m) => ({ default: m.OthelloBoard }))
);
const BattleshipBoard = lazy(() =>
  import("./boards/BattleshipBoard").then((m) => ({ default: m.BattleshipBoard }))
);
const MancalaBoard = lazy(() =>
  import("./boards/MancalaBoard").then((m) => ({ default: m.MancalaBoard }))
);
const CarromBoard = lazy(() =>
  import("./boards/CarromBoard").then((m) => ({ default: m.CarromBoard }))
);
const DominoesBoard = lazy(() =>
  import("./boards/DominoesBoard").then((m) => ({ default: m.DominoesBoard }))
);
const CodenamesBoard = lazy(() =>
  import("./boards/CodenamesBoard").then((m) => ({ default: m.CodenamesBoard }))
);
const GarticBoard = lazy(() =>
  import("./boards/GarticBoard").then((m) => ({ default: m.GarticBoard }))
);
const MindSyncBoard = lazy(() =>
  import("./boards/MindSyncBoard").then((m) => ({ default: m.MindSyncBoard }))
);
const CoupBoard = lazy(() =>
  import("./boards/CoupBoard").then((m) => ({ default: m.CoupBoard }))
);
const CallbreakBoard = lazy(() =>
  import("./boards/CallbreakBoard").then((m) => ({ default: m.CallbreakBoard }))
);
const RummyBoard = lazy(() =>
  import("./boards/RummyBoard").then((m) => ({ default: m.RummyBoard }))
);
const CategoriesBoard = lazy(() =>
  import("./boards/CategoriesBoard").then((m) => ({ default: m.CategoriesBoard }))
);
const Group4Board = lazy(() =>
  import("./boards/Group4Board").then((m) => ({ default: m.Group4Board }))
);
const PocketTanksBoard = lazy(() =>
  import("./boards/PocketTanksBoard").then((m) => ({ default: m.PocketTanksBoard }))
);
const TankUltraBoard = lazy(() =>
  import("./boards/TankUltraBoard").then((m) => ({ default: m.TankUltraBoard }))
);
const DivyastraBoard = lazy(() =>
  import("./boards/DivyastraBoard").then((m) => ({ default: m.DivyastraBoard }))
);

function getInitialRoomFromUrl(): string | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const code = params.get("room")?.trim().toUpperCase();
  if (code && code.length >= 3) return code;
  return loadActiveRoomCode();
}

function getInitialGameFromUrl(): GameId | null {
  if (typeof window === "undefined") return null;
  const g = new URLSearchParams(window.location.search).get("game")?.trim();
  return g ? (g as GameId) : null;
}

export interface JoinRoomOptions {
  quickMatch?: boolean;
  makePublic?: boolean;
}

export function App() {
  const [profile, setProfile] = useState<GuestProfile>(() => {
    const p = loadProfile();
    setSoundEnabled(p.soundEnabled);
    setHapticsEnabled(p.hapticsEnabled);
    return p;
  });
  const [roomCode, setRoomCode] = useState<string | null>(getInitialRoomFromUrl);
  const [preferredGame, setPreferredGame] = useState<GameId | null>(getInitialGameFromUrl);
  const [soloBotsTarget, setSoloBotsTarget] = useState<number>(0);
  const [quickMatchPending, setQuickMatchPending] = useState(false);
  const quickMatchInitRef = useRef<string | null>(null);
  const soloBotsAddedRoomRef = useRef<string | null>(null);
  const [showInvite, setShowInvite] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [showGameSettings, setShowGameSettings] = useState(false);
  const [showGameRules, setShowGameRules] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [isFirstTimeRules, setIsFirstTimeRules] = useState(false);
  const tutorialHoldRef = useRef(false);
  const [orientationPref, setOrientationPref] = useState<ScreenOrientationPref>(loadOrientationPref);
  const [reconnectHint, setReconnectHint] = useState<ReconnectRoomHint | null>(() =>
    loadReconnectRoomHint()
  );
  const [lastSeenChatCount, setLastSeenChatCount] = useState(0);
  const [chatPreview, setChatPreview] = useState<{
    senderName: string;
    body: string;
  } | null>(null);
  const prevChatLenRef = useRef<number>(0);
  const chatPreviewTimerRef = useRef<number | null>(null);

  const { coins, addCoins, logActivity } = useDashboard();
  const { stats: careerStats, recordFinishedMatch } = useCareerStats();
  const appUpdateReady = useAppUpdateReady();

  const {
    snapshot,
    connected,
    latencyMs,
    error,
    toast,
    kickedReason,
    chatMessages,
    reactions,
    voicePeerIds,
    voiceMutedIds,
    send,
    sendGameAction,
    subscribeVoiceSignal,
    clearError,
    clearToast
  } = useRoom(roomCode, profile, preferredGame);

  const {
    banner: transitionBanner,
    transitionLocked
  } = useGlobalTurnTransition(snapshot);

  const isMidMatchNow = Boolean(roomCode && snapshot && snapshot.phase === "playing");
  useWakeLock(isMidMatchNow);

  useEffect(() => {
    setPwaMidMatch(isMidMatchNow);
  }, [isMidMatchNow]);

  // Initial leaderboard/career sync on load for returning players
  const initialStatsSyncedRef = useRef(false);
  useEffect(() => {
    if (initialStatsSyncedRef.current) return;
    initialStatsSyncedRef.current = true;
    if (careerStats.totalGames > 0) {
      void syncCareerStatsToCloud(profile, careerStats, coins);
    }
  }, [careerStats, profile, coins]);

  const joinRoomRef = useRef<(code: string, initialGame?: GameId) => void>(() => {});
  const {
    incomingInvite,
    dismissInvite,
    joinNotice,
    clearJoinNotice,
    pendingJoinRoomCode,
    setPendingJoinRoomCode
  } = useSocialPresence({
    profile,
    roomCode,
    snapshot,
    onEnterRoom: (code, game) => joinRoomRef.current(code, game)
  });

  // Automatically track finished matches across all 8 games into persistent career stats + coins
  useEffect(() => {
    if (!snapshot || snapshot.phase !== "finished") return;
    const { stats, reward } = recordFinishedMatch(snapshot);
    if (!reward) return;

    addCoins(reward.coinsEarned);
    logActivity({
      userId: profile.playerId,
      username: profile.name,
      avatar: profile.avatarUrl,
      type:
        snapshot.selectedGame === "uno" && reward.won
          ? "uno_win"
          : snapshot.selectedGame === "wordle" && reward.won
            ? "wordle_solve"
            : "room_join",
      game: snapshot.selectedGame,
      description: reward.won
        ? `won ${snapshot.selectedGame.toUpperCase()} (+${reward.pointsEarned} pts)!`
        : `finished ${snapshot.selectedGame.toUpperCase()} (+${reward.pointsEarned} pts)`
    });
    void syncCareerStatsToCloud(profile, stats, coinsRef.current + reward.coinsEarned);
    if (profile.authSessionToken) {
      void syncAuthenticatedSnapshot(profile, stats, coinsRef.current + reward.coinsEarned);
    }
  }, [snapshot, recordFinishedMatch, addCoins, logActivity, profile]);

  const settledWagerKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (!snapshot?.wagers?.length) {
      settledWagerKeyRef.current = null;
      return;
    }
    const mine = snapshot.wagers.find((w) => w.spectatorId === snapshot.viewerId);
    if (!mine || mine.settledWon !== true) return;
    const key = `${snapshot.roomCode}_${mine.targetPlayerId}_${snapshot.phase}_${snapshot.players.reduce((s, p) => s + p.gamesPlayed, 0)}`;
    if (settledWagerKeyRef.current === key) return;
    settledWagerKeyRef.current = key;
    addCoins(mine.amount * 2);
  }, [snapshot?.wagers, snapshot?.viewerId, snapshot?.roomCode, snapshot?.phase, snapshot?.players, addCoins]);

  const voice = useVoiceChat({
    viewerId: snapshot?.viewerId ?? profile.playerId,
    voicePeerIds,
    connected,
    send,
    subscribeVoiceSignal
  });

  const coinsRef = useRef(coins);
  coinsRef.current = coins;
  const profileRef = useRef(profile);
  profileRef.current = profile;

  const uploadingAvatarRef = useRef<string | null>(null);

  const updateProfile = useCallback((next: GuestProfile) => {
    setProfile(next);
    saveProfile(next);
    setSoundEnabled(next.soundEnabled);
    setHapticsEnabled(next.hapticsEnabled);
    void syncProfileToCloud(next, coinsRef.current);
    if (next.authSessionToken) {
      void syncAuthenticatedSnapshot(next, loadCareerStats(), coinsRef.current);
    }
  }, []);

  // Complete Google OAuth callback handoff OR hydrate linked cloud save safely on load
  const authBootHandledRef = useRef(false);
  useEffect(() => {
    if (authBootHandledRef.current || typeof window === "undefined") return;
    authBootHandledRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const googleAuthToken = params.get("googleAuthToken");
    const authError = params.get("authError");
    if (googleAuthToken || authError) {
      params.delete("googleAuthToken");
      params.delete("authError");
      const cleanQs = params.toString();
      const nextUrl = `${window.location.pathname}${cleanQs ? `?${cleanQs}` : ""}${window.location.hash}`;
      window.history.replaceState(null, "", nextUrl);
    }

    if (authError) {
      setAuthNotice(authError);
      setShowAuthModal(true);
      return;
    }

    if (googleAuthToken) {
      void completeGoogleLogin(
        { googleHandoffToken: googleAuthToken },
        profileRef.current,
        coinsRef.current
      )
        .then((res) => {
          if (res.ok) {
            applyAuthSessionToClient(res, profileRef.current, updateProfile);
          } else {
            setAuthNotice(res.error ?? "Google sign-in failed.");
            setShowAuthModal(true);
          }
        })
        .catch(() => {
          setAuthNotice("Unable to complete Google sign-in right now.");
          setShowAuthModal(true);
        });
      return;
    }

    if (profileRef.current.authSessionToken) {
      void restoreAuthenticatedSession(profileRef.current).then((res) => {
        if (!res) return;
        if (!res.ok) {
          updateProfile({
            ...profileRef.current,
            authSessionToken: undefined
          });
          return;
        }
        if (res.stats) {
          const merged = applyMergedCareerStats(res.stats);
          const mergedCoins =
            typeof res.coins === "number"
              ? mergeCoinBalances(res.coins, coinsRef.current, false)
              : coinsRef.current;
          if (mergedCoins !== coinsRef.current) {
            applySyncedCoins(mergedCoins);
          }
          if (res.linkedProviders) {
            const nextProf: GuestProfile = {
              ...profileRef.current,
              ...(res.playerId ? { playerId: res.playerId } : {}),
              linkedProviders: res.linkedProviders
            };
            setProfile(nextProf);
            saveProfile(nextProf);
            void syncAuthenticatedSnapshot(nextProf, merged, mergedCoins);
          }
        }
      });
    }
  }, [updateProfile]);

  // Automatically migrate inline data:image/ avatars once into immutable /api/avatar/db URLs
  useEffect(() => {
    if (!profile.avatarUrl.startsWith("data:image/")) return;
    const rawUrl = profile.avatarUrl;
    if (uploadingAvatarRef.current === rawUrl) return;
    uploadingAvatarRef.current = rawUrl;
    void uploadAvatarUrlIfNeeded(rawUrl)
      .then((hostedUrl) => {
        if (hostedUrl === rawUrl) return;
        setProfile((cur) => {
          if (cur.avatarUrl !== rawUrl) return cur;
          const upgraded = { ...cur, avatarUrl: hostedUrl };
          saveProfile(upgraded);
          void syncProfileToCloud(upgraded, coinsRef.current);
          return upgraded;
        });
      })
      .finally(() => {
        if (uploadingAvatarRef.current === rawUrl) {
          uploadingAvatarRef.current = null;
        }
      });
  }, [profile.avatarUrl]);

  const openInviteModal = useCallback(() => setShowInvite(true), []);
  const openChatDrawer = useCallback(() => setShowChat(true), []);
  const openSettingsDrawer = useCallback(() => setShowGameSettings(true), []);
  const backToLobbyAction = useCallback(() => send({ type: "return_to_lobby" }), [send]);

  const handleChangeOrientation = useCallback(
    (next: ScreenOrientationPref, activeGameId?: GameId | null) => {
      setOrientationPref(next);
      saveOrientationPref(next);
      const targetMode: ScreenOrientationPref =
        next === "auto"
          ? prefersLandscapeForGame(activeGameId, "auto")
            ? "landscape"
            : "auto"
          : next;
      void applyScreenOrientation(targetMode, next === "landscape");
    },
    []
  );

  const meForTheme = snapshot?.players.find((p) => p.id === snapshot.viewerId);
  const isHostForTheme = Boolean(meForTheme?.isHost);
  const activeGameForTheme = snapshot?.selectedGame;

  useEffect(() => {
    if (!snapshot?.selectedGame) return;
    const urls = snapshot.players
      .map((p) => p.avatarUrl)
      .filter((u): u is string => Boolean(u));
    void preloadGameAssets(snapshot.selectedGame, urls);
  }, [snapshot?.selectedGame, snapshot?.players.length]);

  const inGameOrientationFlag = Boolean(
    snapshot && snapshot.phase !== "lobby" && snapshot.gameState
  );
  const selectedGameForOrientation = snapshot?.selectedGame ?? null;

  useEffect(() => {
    if (!inGameOrientationFlag || !selectedGameForOrientation) {
      if (orientationPref === "auto") {
        void applyScreenOrientation("auto", false);
      }
      return;
    }
    const wantLandscape = prefersLandscapeForGame(
      selectedGameForOrientation,
      orientationPref
    );
    if (wantLandscape) {
      void applyScreenOrientation("landscape", false);
    } else if (orientationPref === "portrait") {
      void applyScreenOrientation("portrait", false);
    } else {
      void applyScreenOrientation("auto", false);
    }
  }, [inGameOrientationFlag, selectedGameForOrientation, orientationPref]);

  const handleSelectBoardTheme = useCallback(
    (game: GameId, id: BoardThemeId) => {
      if (!isHostForTheme) return;
      setProfile((cur) => {
        const next: GuestProfile = {
          ...cur,
          boardThemes: {
            ...cur.boardThemes,
            [game]: id
          }
        };
        saveProfile(next);
        void syncProfileToCloud(next, coinsRef.current);
        return next;
      });
      send({ type: "set_room_theme", game, boardThemeId: id });
    },
    [isHostForTheme, send]
  );

  const handleSelectActiveBoardTheme = useCallback(
    (id: BoardThemeId) => {
      if (!activeGameForTheme) return;
      handleSelectBoardTheme(activeGameForTheme, id);
    },
    [handleSelectBoardTheme, activeGameForTheme]
  );

  const joinRoom = (
    code: string,
    initialGame?: GameId,
    soloBots = 0,
    options?: JoinRoomOptions
  ) => {
    const upper = code.toUpperCase();
    soloBotsAddedRoomRef.current = null;
    quickMatchInitRef.current = null;
    setPreferredGame(initialGame ?? null);
    setSoloBotsTarget(soloBots);
    setQuickMatchPending(Boolean(options?.quickMatch || options?.makePublic));
    setRoomCode(upper);
    setReconnectHint(null);
    const url = new URL(window.location.href);
    url.searchParams.set("room", upper);
    if (initialGame) url.searchParams.set("game", initialGame);
    else url.searchParams.delete("game");
    window.history.replaceState({}, "", url.toString());
  };
  joinRoomRef.current = joinRoom;

  const leaveRoom = () => {
    clearRoomCache(roomCode);
    setReconnectHint(null);
    setRoomCode(null);
    setPreferredGame(null);
    setSoloBotsTarget(0);
    setQuickMatchPending(false);
    quickMatchInitRef.current = null;
    soloBotsAddedRoomRef.current = null;
    setShowInvite(false);
    setShowChat(false);
    setShowGameSettings(false);
    const url = new URL(window.location.href);
    url.searchParams.delete("room");
    url.searchParams.delete("game");
    window.history.replaceState({}, "", url.toString());
  };

  useEffect(() => {
    if (!roomCode) {
      setReconnectHint(loadReconnectRoomHint());
    }
  }, [roomCode]);

  useEffect(() => {
    if (!snapshot) return;
    if (snapshot.phase !== "lobby") {
      if (quickMatchPending) setQuickMatchPending(false);
      return;
    }
    const me = snapshot.players.find((p) => p.id === snapshot.viewerId);
    if (!me?.isHost) return;

    if (preferredGame && snapshot.selectedGame !== preferredGame) {
      send({ type: "select_game", game: preferredGame });
      return;
    }
    if (preferredGame && snapshot.selectedGame === preferredGame) {
      setPreferredGame(null);
    }

    const applySavedGamePreferences = (game: GameId) => {
      const prefTheme =
        profile.boardThemes?.[game] ?? DEFAULT_GAME_BOARD_THEMES[game];
      send({
        type: "set_room_theme",
        game,
        boardThemeId: prefTheme
      });
      if (
        (game === "pocket-tanks" || game === "tank-ultra") &&
        profile.preferredTankTerrain
      ) {
        send({
          type: "update_game_config",
          game,
          config: { terrainTheme: profile.preferredTankTerrain }
        });
      }
    };

    if (quickMatchPending && quickMatchInitRef.current !== snapshot.roomCode) {
      quickMatchInitRef.current = snapshot.roomCode;
      send({
        type: "update_room_settings",
        settings: { isPublic: true, requireJoinApproval: false }
      });
      applySavedGamePreferences(snapshot.selectedGame);
      return;
    }

    if (quickMatchPending) {
      const seatedCountNow = snapshot.players.filter((p) => !p.isSpectator).length;
      if (seatedCountNow >= 2) {
        setQuickMatchPending(false);
        send({ type: "start_game" });
        return;
      }
    }

    if (soloBotsTarget > 0) {
      const botCount = snapshot.players.filter((p) => p.isBot).length;
      if (soloBotsAddedRoomRef.current !== snapshot.roomCode && botCount < soloBotsTarget) {
        soloBotsAddedRoomRef.current = snapshot.roomCode;
        applySavedGamePreferences(snapshot.selectedGame);
        const needed = soloBotsTarget - botCount;
        for (let i = 0; i < needed; i++) {
          send({ type: "add_bot" });
        }
        return;
      }
      const seatedCountNow = snapshot.players.filter((p) => !p.isSpectator).length;
      if (botCount >= soloBotsTarget && seatedCountNow >= 2) {
        setSoloBotsTarget(0);
        send({ type: "start_game" });
      }
    }
  }, [
    snapshot,
    preferredGame,
    soloBotsTarget,
    quickMatchPending,
    profile.boardThemes,
    profile.preferredTankTerrain,
    send
  ]);

  const hasBridgeSnapshot = Boolean(snapshot);
  const bridgeMe = snapshot?.players.find((p) => p.id === snapshot.viewerId);
  const bridgeMeSpectator = Boolean(bridgeMe?.isSpectator);
  const bridgeMeQueued = Boolean(bridgeMe?.queuedForNextRound);
  const bridgeHostName =
    snapshot?.players.find((p) => p.isHost)?.name ?? "Host";

  useEffect(() => {
    if (!hasBridgeSnapshot || !snapshot) {
      setRoomActionBridge({
        viewerId: "",
        selectedGame: "uno",
        maxPlayers: 8,
        players: [],
        postMatchVotes: { rematchPlayerIds: [], nextGameVotes: {} },
        isSpectator: false,
        joinNextRoundQueued: false,
        hostName: "Host",
        send: null,
        onLeaveRoom: null
      });
      return;
    }
    setRoomActionBridge({
      viewerId: snapshot.viewerId,
      selectedGame: snapshot.selectedGame,
      maxPlayers: snapshot.settings.maxPlayers,
      players: snapshot.players,
      postMatchVotes: snapshot.postMatchVotes ?? { rematchPlayerIds: [], nextGameVotes: {} },
      isSpectator: bridgeMeSpectator,
      joinNextRoundQueued: bridgeMeQueued,
      hostName: bridgeHostName,
      send,
      onLeaveRoom: leaveRoom
    });
  }, [
    hasBridgeSnapshot,
    snapshot,
    bridgeMeSpectator,
    bridgeMeQueued,
    bridgeHostName,
    send
  ]);

  useEffect(() => {
    if (showChat) {
      setLastSeenChatCount(chatMessages.length);
      setChatPreview(null);
    }
  }, [showChat, chatMessages.length]);

  useEffect(() => {
    const prevLen = prevChatLenRef.current;
    prevChatLenRef.current = chatMessages.length;
    if (showChat || chatMessages.length <= prevLen) return;
    const latest = chatMessages[chatMessages.length - 1];
    if (!latest || latest.playerId === snapshot?.viewerId || latest.isSystem) {
      return;
    }
    const body = latest.audioData
      ? "Sent a voice note"
      : latest.text.trim() || "Sent a message";
    playSound("chat");
    setChatPreview({ senderName: latest.playerName, body });
    if (chatPreviewTimerRef.current !== null) {
      window.clearTimeout(chatPreviewTimerRef.current);
    }
    chatPreviewTimerRef.current = window.setTimeout(() => {
      chatPreviewTimerRef.current = null;
      setChatPreview(null);
    }, 3500);
  }, [chatMessages, showChat, snapshot?.viewerId]);

  useEffect(() => {
    return () => {
      if (chatPreviewTimerRef.current !== null) {
        window.clearTimeout(chatPreviewTimerRef.current);
      }
    };
  }, []);

  const activeGameForAutoRules =
    snapshot && snapshot.phase !== "lobby" ? snapshot.gameState?.game ?? null : null;

  // Show rules guide automatically once per game for newcomers and pause the clock while they read
  useEffect(() => {
    if (!activeGameForAutoRules) {
      setShowGameRules(false);
      if (tutorialHoldRef.current) {
        tutorialHoldRef.current = false;
        send({ type: "tutorial_pause", active: false });
      }
      return;
    }
    if (!hasSeenGameRules(activeGameForAutoRules)) {
      markGameRulesSeen(activeGameForAutoRules);
      setIsFirstTimeRules(true);
      setShowGameRules(true);
      tutorialHoldRef.current = true;
      send({ type: "tutorial_pause", active: true });
    }
  }, [activeGameForAutoRules, send]);

  if (!roomCode) {
    return (
      <>
        {incomingInvite && (
          <div className="fixed left-1/2 top-3 z-[90] flex w-[min(94vw,430px)] -translate-x-1/2 items-center justify-between gap-2.5 rounded-2xl border-2 border-[#FFD43B] bg-[#230D40] px-3.5 py-2.5 text-xs text-white shadow-[0_14px_38px_rgba(0,0,0,0.65)] ring-4 ring-[#942EFF]/35">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="relative shrink-0">
                <img
                  src={incomingInvite.fromAvatar || "/assets/avatars/avatar-default.jpg"}
                  alt={incomingInvite.fromName}
                  className="h-9 w-9 rounded-full object-cover ring-2 ring-[#FFD43B]"
                />
                <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#19E58B] ring-2 ring-[#230D40]" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="rounded-full bg-[#FF9E24]/25 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-[#FFD43B]">
                    Live Invite
                  </span>
                  <p className="truncate font-extrabold text-white">
                    {incomingInvite.fromName}
                  </p>
                </div>
                <p className="mt-0.5 truncate text-[11px] font-semibold text-[#D8C9EA]">
                  Room {incomingInvite.roomCode}
                  {incomingInvite.game ? ` · ${incomingInvite.game.toUpperCase()}` : ""}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const inv = incomingInvite;
                  dismissInvite();
                  joinRoom(inv.roomCode, inv.game);
                }}
                className="rounded-xl bg-[#12C879] px-3 py-1.5 text-[11px] font-black text-[#052918] shadow active:scale-95"
              >
                Join Now
              </button>
              <button
                type="button"
                onClick={dismissInvite}
                className="rounded-lg bg-white/10 p-1 text-[#D8C9EA]"
                aria-label="Dismiss room invite"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {joinNotice && (
          <div
            onClick={clearJoinNotice}
            className="fixed left-1/2 top-16 z-[85] flex max-w-[90vw] -translate-x-1/2 items-center gap-2 rounded-2xl bg-[#942EFF] px-3.5 py-2 text-xs font-bold text-white shadow-xl"
          >
            <DoorOpen className="h-4 w-4 shrink-0 text-[#FFD43B]" />
            <span>{joinNotice}</span>
          </div>
        )}

        {reconnectHint && (
          <div className="fixed bottom-[92px] left-1/2 z-[75] flex w-[min(94vw,420px)] -translate-x-1/2 items-center justify-between gap-2 rounded-2xl border border-[#19E58B]/55 bg-[#1B0C33]/96 px-3.5 py-2.5 text-xs text-white shadow-[0_14px_36px_rgba(0,0,0,0.65)] lg:bottom-5">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="relative flex h-3 w-3 shrink-0 items-center justify-center">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#19E58B]/75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#19E58B]" />
              </span>
              <div className="min-w-0">
                <p className="truncate font-extrabold text-white">
                  Rejoin Active Room #{reconnectHint.roomCode}
                </p>
                <p className="truncate text-[11px] font-semibold text-[#D8C9EA]">
                  {reconnectHint.game ? reconnectHint.game.toUpperCase() : "Multiplayer Room"}
                  {reconnectHint.phase === "playing" ? " · Match in progress" : " · Lobby open"}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => joinRoom(reconnectHint.roomCode, reconnectHint.game)}
                className="rounded-xl bg-[#12C879] px-3 py-1.5 text-[11px] font-black text-[#052918] shadow active:scale-95"
              >
                Rejoin
              </button>
              <button
                type="button"
                onClick={() => {
                  clearRoomCache(reconnectHint.roomCode);
                  setReconnectHint(null);
                }}
                className="rounded-lg bg-white/10 p-1 text-[#D8C9EA]"
                aria-label="Dismiss reconnect banner"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        <Home
          profile={profile}
          pendingJoinRoomCode={pendingJoinRoomCode}
          onMarkPendingJoinRoom={setPendingJoinRoomCode}
          onUpdateProfile={updateProfile}
          onOpenAuth={() => {
            setAuthNotice(null);
            setShowAuthModal(true);
          }}
          onJoinRoom={joinRoom}
        />

        <AuthAccountModal
          open={showAuthModal}
          onClose={() => {
            setShowAuthModal(false);
            setAuthNotice(null);
          }}
          profile={profile}
          stats={careerStats}
          coins={coins}
          initialNotice={authNotice}
          onUpdateProfile={updateProfile}
        />
      </>
    );
  }

  if (kickedReason) {
    return (
      <div className="game-screen flex items-center justify-center p-4">
        <div className="gm-glass-card max-w-xs space-y-3 rounded-3xl p-5 text-center">
          <p className="font-display text-lg font-bold">Disconnected</p>
          <p className="text-sm text-[#D8C9EA]">{kickedReason}</p>
          <button
            onClick={leaveRoom}
            className="gm-create-btn w-full rounded-2xl py-2.5 text-sm font-extrabold"
          >
            Back Home
          </button>
        </div>
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="game-screen flex flex-col items-center justify-center gap-3 p-4">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#FFD43B] border-t-transparent" />
        <p className="text-sm font-semibold text-[#D8C9EA]">
          Connecting to room <span className="font-mono font-bold text-white">{roomCode}</span>...
        </p>
        <button
          onClick={leaveRoom}
          className="rounded-xl bg-white/10 px-4 py-1.5 text-xs font-semibold"
        >
          Cancel
        </button>
      </div>
    );
  }

  const unreadChat = !showChat && chatMessages.length > lastSeenChatCount;
  const me = snapshot.players.find((p) => p.id === snapshot.viewerId);
  const isHost = Boolean(me?.isHost);
  const seatedCount = snapshot.players.filter((p) => !p.isSpectator).length;
  const inGameView = snapshot.phase !== "lobby" && Boolean(snapshot.gameState);
  const activeGame = snapshot.selectedGame;
  const isLandscapeMode =
    inGameView && prefersLandscapeForGame(activeGame, orientationPref);

  const currentBoardThemeId: BoardThemeId =
    (snapshot.roomBoardThemes?.[activeGame] as BoardThemeId | undefined) ??
    profile.boardThemes?.[activeGame] ??
    DEFAULT_GAME_BOARD_THEMES[activeGame];

  return (
    <div
      data-landscape-max={isLandscapeMode ? "true" : "false"}
      className={
        inGameView
          ? "game-screen flex h-dvh flex-col overflow-hidden"
          : "game-screen flex flex-col overflow-x-hidden overflow-y-auto"
      }
    >
      {isHost && inGameView && (snapshot.joinRequests?.length ?? 0) > 0 && (
        <div className="fixed left-1/2 top-14 z-[85] w-[min(94vw,420px)] -translate-x-1/2 space-y-1.5 rounded-2xl border-2 border-[#FFD43B] bg-[#230D40]/95 p-2.5 text-xs text-white shadow-2xl backdrop-blur">
          <p className="flex items-center gap-1.5 text-[10.5px] font-black uppercase tracking-wider text-[#FFD43B]">
            <DoorOpen className="h-3.5 w-3.5" />
            <span>Incoming Room Join Request ({snapshot.joinRequests!.length})</span>
          </p>
          {snapshot.joinRequests!.slice(0, 2).map((req) => (
            <div
              key={req.id}
              className="flex items-center justify-between gap-2 rounded-xl bg-black/40 px-2.5 py-1.5"
            >
              <div className="flex min-w-0 items-center gap-2">
                <img
                  src={req.avatarUrl || "/assets/avatars/avatar-default.jpg"}
                  alt={req.name}
                  className="h-7 w-7 shrink-0 rounded-full object-cover ring-1 ring-[#FFD43B]"
                />
                <div className="min-w-0">
                  <p className="truncate font-extrabold text-white">
                    {req.name}
                    {req.statsSummary && (
                      <span className="ml-1.5 text-[10px] font-bold text-[#FFD43B]">
                        {req.statsSummary.wins}W · {req.statsSummary.gamesPlayed}G
                      </span>
                    )}
                  </p>
                  {req.note && (
                    <p className="truncate text-[10px] text-[#E9D5FF]">
                      &ldquo;{req.note}&rdquo;
                    </p>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  onClick={() =>
                    send({ type: "respond_join_request", requestId: req.id, accept: true })
                  }
                  className="rounded-lg bg-[#12C879] px-2.5 py-1 text-[10.5px] font-black text-[#052918]"
                >
                  Accept
                </button>
                <button
                  type="button"
                  onClick={() =>
                    send({ type: "respond_join_request", requestId: req.id, accept: false })
                  }
                  className="rounded-lg bg-rose-500/25 px-2 py-1 text-[10.5px] font-bold text-rose-200"
                >
                  Decline
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      {inGameView ? (
        <>
          <GameHeader
            coins={coins}
            inProgress={snapshot.phase === "playing"}
            isHost={isHost}
            showLandscapeToggle
            orientationPref={orientationPref}
            isLandscapeMode={isLandscapeMode}
            onChangeOrientation={(next) => handleChangeOrientation(next, activeGame)}
            onBackToLobby={backToLobbyAction}
            onLeaveRoom={leaveRoom}
            onOpenSettings={openSettingsDrawer}
            onOpenRules={() => {
              setIsFirstTimeRules(false);
              setShowGameRules(true);
            }}
            rightExtra={
              <BoardThemePicker
                currentThemeId={currentBoardThemeId}
                onSelectTheme={handleSelectActiveBoardTheme}
                compact
                placement="top"
                canEdit={isHost}
              />
            }
          />
          {!isLandscapeMode &&
            activeGame !== "pocket-tanks" &&
            activeGame !== "tank-ultra" &&
            activeGame !== "divyastra" &&
            activeGame !== "callbreak" &&
            activeGame !== "blackjack" &&
            activeGame !== "teenpatti" &&
            activeGame !== "rummy" &&
            activeGame !== "bluff" &&
            activeGame !== "uno" &&
            activeGame !== "poker" && (
            <RoomInfoBar
              roomCode={snapshot.roomCode}
              seatedCount={seatedCount}
              maxPlayers={snapshot.settings.maxPlayers}
              modeLabel={snapshot.selectedGame}
              connected={connected}
              latencyMs={latencyMs}
              turnDeadline={snapshot.turnDeadline}
              pausedRemainingMs={snapshot.pausedRemainingMs}
              isPlaying={snapshot.phase === "playing"}
              unreadChat={unreadChat}
              voice={voice}
              onOpenInvite={() => setShowInvite(true)}
              onOpenChat={() => setShowChat(true)}
            />
          )}
        </>
      ) : (
        <TopBar
          snapshot={snapshot}
          connected={connected}
          soundEnabled={profile.soundEnabled}
          voiceActive={voice.inVoice || voicePeerIds.length > 0}
          onToggleSound={() =>
            updateProfile({ ...profile, soundEnabled: !profile.soundEnabled })
          }
          onOpenInvite={() => setShowInvite(true)}
          onOpenSettings={() => setShowGameSettings(true)}
          onToggleChat={() => setShowChat((v) => !v)}
          unreadChat={unreadChat}
          send={send}
          onLeaveRoom={leaveRoom}
        />
      )}

      {error && (
        <div
          onClick={clearError}
          className="fixed left-1/2 top-16 z-50 flex -translate-x-1/2 items-center gap-2 rounded-2xl bg-[#FF304D] px-3.5 py-2 text-xs font-bold text-white shadow-xl"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {toast && !error && (
        <div
          onClick={clearToast}
          className="fixed left-1/2 top-16 z-50 flex -translate-x-1/2 items-center gap-2 rounded-2xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-xl"
        >
          <UserCheck className="h-4 w-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {chatPreview && !showChat && (
        <button
          type="button"
          onClick={() => {
            setChatPreview(null);
            setShowChat(true);
          }}
          className="fixed left-1/2 top-24 z-50 flex max-w-[90vw] -translate-x-1/2 items-center gap-2 rounded-full border border-[#19E58B]/50 bg-[#170B2B]/98 px-3.5 py-1.5 text-left text-xs shadow-2xl transition active:scale-95"
        >
          <MessageCircle className="h-3.5 w-3.5 shrink-0 text-[#19E58B]" />
          <span className="truncate font-extrabold text-[#FFD43B]">
            {chatPreview.senderName}:
          </span>
          <span className="truncate text-white">{chatPreview.body}</span>
        </button>
      )}

      {voice.inVoice && !showChat && (
        <div className="fixed bottom-12 right-2.5 z-40 flex items-center gap-1 rounded-full border border-emerald-400/40 bg-slate-950/95 px-2 py-0.5 text-[10.5px] font-bold text-emerald-200 shadow-xl">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
          <button
            type="button"
            onClick={() => setShowChat(true)}
            className="pr-0.5 hover:underline"
          >
            Voice ({Math.max(1, voicePeerIds.length)})
          </button>
          <button
            type="button"
            onClick={voice.toggleMute}
            className={`rounded-full p-1 ${voice.muted ? "bg-amber-500/25 text-amber-300" : "bg-white/10"}`}
            title={voice.muted ? "Unmute mic" : "Mute mic"}
          >
            {voice.muted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={voice.leaveVoice}
            className="rounded-full bg-rose-500/25 p-1 text-rose-300"
            title="Leave voice call"
          >
            <PhoneOff className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {snapshot.phase === "paused" && (
        <div className="fixed inset-x-0 top-14 z-40 bg-[#FFD43B] py-1 text-center text-xs font-black text-[#170B2B]">
          {snapshot.tutorialPaused
            ? "⏱️ TIMER PAUSED — READING NEWCOMER GUIDE"
            : "GAME PAUSED BY HOST"}
        </div>
      )}

      <div
        key={inGameView ? `game_${snapshot?.selectedGame ?? "active"}` : "lobby"}
        className={`gm-stage-enter relative flex min-h-0 flex-1 flex-col transition-opacity duration-300 ${
          transitionLocked ? "pointer-events-none opacity-95" : ""
        }`}
      >
        {transitionBanner && inGameView && (
          <div
            key={transitionBanner.id}
            className="gm-phase-banner pointer-events-none fixed left-1/2 top-[52px] z-[45] -translate-x-1/2"
          >
            <div
              className={`relative overflow-hidden rounded-2xl border-2 px-4 py-1.5 text-center shadow-[0_12px_32px_rgba(0,0,0,0.65)] backdrop-blur-md ${
                transitionBanner.accent === "gold"
                  ? "border-[#FFD43B] bg-[#230D40]/95 text-[#FFD43B]"
                  : transitionBanner.accent === "emerald"
                    ? "border-emerald-400 bg-slate-950/95 text-emerald-300"
                    : transitionBanner.accent === "violet"
                      ? "border-fuchsia-400 bg-[#1C0B36]/95 text-fuchsia-200"
                      : "border-cyan-400 bg-slate-950/95 text-cyan-200"
              }`}
            >
              <span className="text-xs font-black tracking-wide sm:text-sm">
                {transitionBanner.label}
              </span>
              {transitionLocked && (
                <span className="gm-progress-2s absolute inset-x-0 bottom-0 h-0.5 bg-current opacity-85" />
              )}
            </div>
          </div>
        )}
        <Suspense
          fallback={
            <div className="flex flex-1 items-center justify-center p-6">
              <div className="h-9 w-9 animate-spin rounded-full border-4 border-[#FFD43B] border-t-transparent" />
            </div>
          }
        >
        {!inGameView || !snapshot.gameState ? (
          <Lobby
            snapshot={snapshot}
            profile={profile}
            onUpdateProfile={updateProfile}
            onSelectBoardTheme={handleSelectBoardTheme}
            quickMatchSearching={quickMatchPending && seatedCount < 2}
            send={send}
            onOpenInvite={openInviteModal}
          />
        ) : snapshot.gameState.game === "wordle" ? (
          <WordleBoard
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            theme={profile.theme}
            boardThemeId={currentBoardThemeId}
            onChangeBoardTheme={handleSelectActiveBoardTheme}
            unreadChat={unreadChat}
            onOpenChat={openChatDrawer}
            voice={voice}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "uno" ? (
          <UnoTable
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            theme={profile.theme}
            boardThemeId={currentBoardThemeId}
            onChangeBoardTheme={handleSelectActiveBoardTheme}
            unreadChat={unreadChat}
            onOpenChat={openChatDrawer}
            voice={voice}
            voicePeerIds={voicePeerIds}
            voiceMutedIds={voiceMutedIds}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "ludo" ? (
          <LudoBoard
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            boardThemeId={currentBoardThemeId}
            onChangeBoardTheme={handleSelectActiveBoardTheme}
            turnDeadline={snapshot.turnDeadline}
            turnTimerSeconds={snapshot.settings.turnTimerSeconds}
            unreadChat={unreadChat}
            onOpenChat={openChatDrawer}
            voice={voice}
            voicePeerIds={voicePeerIds}
            voiceMutedIds={voiceMutedIds}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "snakes" ? (
          <SnakesBoard
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            boardThemeId={currentBoardThemeId}
            onChangeBoardTheme={handleSelectActiveBoardTheme}
            turnDeadline={snapshot.turnDeadline}
            turnTimerSeconds={snapshot.settings.turnTimerSeconds}
            unreadChat={unreadChat}
            onOpenChat={openChatDrawer}
            voice={voice}
            voicePeerIds={voicePeerIds}
            voiceMutedIds={voiceMutedIds}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "scribble" ? (
          <ScribbleBoard
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            boardThemeId={currentBoardThemeId}
            onChangeBoardTheme={handleSelectActiveBoardTheme}
            unreadChat={unreadChat}
            onOpenChat={openChatDrawer}
            voice={voice}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "crossword" ? (
          <CrosswordBoard
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            theme={profile.theme}
            boardThemeId={currentBoardThemeId}
            onChangeBoardTheme={handleSelectActiveBoardTheme}
            unreadChat={unreadChat}
            onOpenChat={openChatDrawer}
            voice={voice}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "crossplay" ? (
          <CrossplayBoard
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            boardThemeId={currentBoardThemeId}
            onChangeBoardTheme={handleSelectActiveBoardTheme}
            unreadChat={unreadChat}
            onOpenChat={openChatDrawer}
            voice={voice}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "imposter" ? (
          <ImposterBoard
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            boardThemeId={currentBoardThemeId}
            onChangeBoardTheme={handleSelectActiveBoardTheme}
            turnDeadline={snapshot.turnDeadline}
            unreadChat={unreadChat}
            onOpenChat={openChatDrawer}
            voice={voice}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "spyfall" ? (
          <SpyfallBoard
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            boardThemeId={currentBoardThemeId}
            onChangeBoardTheme={handleSelectActiveBoardTheme}
            turnDeadline={snapshot.turnDeadline}
            unreadChat={unreadChat}
            onOpenChat={openChatDrawer}
            voice={voice}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "werewolf" ? (
          <WerewolfBoard
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            boardThemeId={currentBoardThemeId}
            onChangeBoardTheme={handleSelectActiveBoardTheme}
            turnDeadline={snapshot.turnDeadline}
            unreadChat={unreadChat}
            onOpenChat={openChatDrawer}
            voice={voice}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "mafia" ? (
          <MafiaBoard
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            boardThemeId={currentBoardThemeId}
            onChangeBoardTheme={handleSelectActiveBoardTheme}
            turnDeadline={snapshot.turnDeadline}
            unreadChat={unreadChat}
            onOpenChat={openChatDrawer}
            voice={voice}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "connect4" ? (
          <Connect4Board
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            boardThemeId={currentBoardThemeId}
            turnDeadline={snapshot.turnDeadline}
            turnTimerSeconds={snapshot.settings.turnTimerSeconds}
            voice={voice}
            voicePeerIds={voicePeerIds}
            voiceMutedIds={voiceMutedIds}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "tictactoe" ? (
          <TicTacToeBoard
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            boardThemeId={currentBoardThemeId}
            turnDeadline={snapshot.turnDeadline}
            turnTimerSeconds={snapshot.settings.turnTimerSeconds}
            voice={voice}
            voicePeerIds={voicePeerIds}
            voiceMutedIds={voiceMutedIds}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "dots" ? (
          <DotsBoard
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            boardThemeId={currentBoardThemeId}
            turnDeadline={snapshot.turnDeadline}
            turnTimerSeconds={snapshot.settings.turnTimerSeconds}
            voice={voice}
            voicePeerIds={voicePeerIds}
            voiceMutedIds={voiceMutedIds}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "rps" ? (
          <RpsBoard
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            boardThemeId={currentBoardThemeId}
            turnDeadline={snapshot.turnDeadline}
            turnTimerSeconds={snapshot.settings.turnTimerSeconds}
            voice={voice}
            voicePeerIds={voicePeerIds}
            voiceMutedIds={voiceMutedIds}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "bluff" ? (
          <BluffBoard
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            boardThemeId={currentBoardThemeId}
            turnDeadline={snapshot.turnDeadline}
            turnTimerSeconds={snapshot.settings.turnTimerSeconds}
            voice={voice}
            voicePeerIds={voicePeerIds}
            voiceMutedIds={voiceMutedIds}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "teenpatti" ? (
          <TeenPattiBoard
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            boardThemeId={currentBoardThemeId}
            turnDeadline={snapshot.turnDeadline}
            turnTimerSeconds={snapshot.settings.turnTimerSeconds}
            voice={voice}
            voicePeerIds={voicePeerIds}
            voiceMutedIds={voiceMutedIds}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "blackjack" ? (
          <BlackjackBoard
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            boardThemeId={currentBoardThemeId}
            turnDeadline={snapshot.turnDeadline}
            turnTimerSeconds={snapshot.settings.turnTimerSeconds}
            voice={voice}
            voicePeerIds={voicePeerIds}
            voiceMutedIds={voiceMutedIds}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "chess" ? (
          <ChessBoard
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            boardThemeId={currentBoardThemeId}
            turnDeadline={snapshot.turnDeadline}
            turnTimerSeconds={snapshot.settings.turnTimerSeconds}
            voice={voice}
            voicePeerIds={voicePeerIds}
            voiceMutedIds={voiceMutedIds}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "checkers" ? (
          <CheckersBoard
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            boardThemeId={currentBoardThemeId}
            turnDeadline={snapshot.turnDeadline}
            turnTimerSeconds={snapshot.settings.turnTimerSeconds}
            voice={voice}
            voicePeerIds={voicePeerIds}
            voiceMutedIds={voiceMutedIds}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "othello" ? (
          <OthelloBoard
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            boardThemeId={currentBoardThemeId}
            turnDeadline={snapshot.turnDeadline}
            turnTimerSeconds={snapshot.settings.turnTimerSeconds}
            voice={voice}
            voicePeerIds={voicePeerIds}
            voiceMutedIds={voiceMutedIds}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "battleship" ? (
          <BattleshipBoard
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            boardThemeId={currentBoardThemeId}
            turnDeadline={snapshot.turnDeadline}
            turnTimerSeconds={snapshot.settings.turnTimerSeconds}
            voice={voice}
            voicePeerIds={voicePeerIds}
            voiceMutedIds={voiceMutedIds}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "mancala" ? (
          <MancalaBoard
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            boardThemeId={currentBoardThemeId}
            turnDeadline={snapshot.turnDeadline}
            turnTimerSeconds={snapshot.settings.turnTimerSeconds}
            voice={voice}
            voicePeerIds={voicePeerIds}
            voiceMutedIds={voiceMutedIds}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "carrom" ? (
          <CarromBoard
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            boardThemeId={currentBoardThemeId}
            turnDeadline={snapshot.turnDeadline}
            turnTimerSeconds={snapshot.settings.turnTimerSeconds}
            voice={voice}
            voicePeerIds={voicePeerIds}
            voiceMutedIds={voiceMutedIds}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "dominoes" ? (
          <DominoesBoard
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            boardThemeId={currentBoardThemeId}
            turnDeadline={snapshot.turnDeadline}
            turnTimerSeconds={snapshot.settings.turnTimerSeconds}
            voice={voice}
            voicePeerIds={voicePeerIds}
            voiceMutedIds={voiceMutedIds}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "codenames" ? (
          <CodenamesBoard
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            boardThemeId={currentBoardThemeId}
            turnDeadline={snapshot.turnDeadline}
            turnTimerSeconds={snapshot.settings.turnTimerSeconds}
            voice={voice}
            voicePeerIds={voicePeerIds}
            voiceMutedIds={voiceMutedIds}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "gartic" ? (
          <GarticBoard
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            boardThemeId={currentBoardThemeId}
            turnDeadline={snapshot.turnDeadline}
            turnTimerSeconds={snapshot.settings.turnTimerSeconds}
            voice={voice}
            voicePeerIds={voicePeerIds}
            voiceMutedIds={voiceMutedIds}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "mindsync" ? (
          <MindSyncBoard
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            boardThemeId={currentBoardThemeId}
            turnDeadline={snapshot.turnDeadline}
            turnTimerSeconds={snapshot.settings.turnTimerSeconds}
            voice={voice}
            voicePeerIds={voicePeerIds}
            voiceMutedIds={voiceMutedIds}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "coup" ? (
          <CoupBoard
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            boardThemeId={currentBoardThemeId}
            turnDeadline={snapshot.turnDeadline}
            turnTimerSeconds={snapshot.settings.turnTimerSeconds}
            voice={voice}
            voicePeerIds={voicePeerIds}
            voiceMutedIds={voiceMutedIds}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "callbreak" ? (
          <CallbreakBoard
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            boardThemeId={currentBoardThemeId}
            turnDeadline={snapshot.turnDeadline}
            turnTimerSeconds={snapshot.settings.turnTimerSeconds}
            voice={voice}
            voicePeerIds={voicePeerIds}
            voiceMutedIds={voiceMutedIds}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "rummy" ? (
          <RummyBoard
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            boardThemeId={currentBoardThemeId}
            turnDeadline={snapshot.turnDeadline}
            turnTimerSeconds={snapshot.settings.turnTimerSeconds}
            voice={voice}
            voicePeerIds={voicePeerIds}
            voiceMutedIds={voiceMutedIds}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "categories" ? (
          <CategoriesBoard
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            boardThemeId={currentBoardThemeId}
            turnDeadline={snapshot.turnDeadline}
            turnTimerSeconds={snapshot.settings.turnTimerSeconds}
            voice={voice}
            voicePeerIds={voicePeerIds}
            voiceMutedIds={voiceMutedIds}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "group4" ? (
          <Group4Board
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            boardThemeId={currentBoardThemeId}
            turnDeadline={snapshot.turnDeadline}
            turnTimerSeconds={snapshot.settings.turnTimerSeconds}
            voice={voice}
            voicePeerIds={voicePeerIds}
            voiceMutedIds={voiceMutedIds}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "pocket-tanks" ? (
          <PocketTanksBoard
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            boardThemeId={currentBoardThemeId}
            turnDeadline={snapshot.turnDeadline}
            turnTimerSeconds={snapshot.settings.turnTimerSeconds}
            voice={voice}
            voicePeerIds={voicePeerIds}
            voiceMutedIds={voiceMutedIds}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "tank-ultra" ? (
          <TankUltraBoard
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            boardThemeId={currentBoardThemeId}
            turnDeadline={snapshot.turnDeadline}
            turnTimerSeconds={snapshot.settings.turnTimerSeconds}
            voice={voice}
            voicePeerIds={voicePeerIds}
            voiceMutedIds={voiceMutedIds}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : snapshot.gameState.game === "divyastra" ? (
          <DivyastraBoard
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            boardThemeId={currentBoardThemeId}
            turnDeadline={snapshot.turnDeadline}
            turnTimerSeconds={snapshot.settings.turnTimerSeconds}
            voice={voice}
            voicePeerIds={voicePeerIds}
            voiceMutedIds={voiceMutedIds}
            sendGameAction={sendGameAction}
            send={send}
          />
        ) : (
          <PokerTable
            state={snapshot.gameState.state}
            players={snapshot.players}
            viewerId={snapshot.viewerId}
            viewerAvatarUrl={profile.avatarUrl}
            roomCode={snapshot.roomCode}
            maxPlayers={snapshot.settings.maxPlayers}
            boardThemeId={currentBoardThemeId}
            onChangeBoardTheme={handleSelectActiveBoardTheme}
            onOpenInvite={openInviteModal}
            unreadChat={unreadChat}
            onOpenChat={openChatDrawer}
            voice={voice}
            voicePeerIds={voicePeerIds}
            voiceMutedIds={voiceMutedIds}
            sendGameAction={sendGameAction}
            send={send}
          />
        )}
        </Suspense>
      </div>

      {inGameView && me?.isSpectator && (
        <SpectatorBar
          seatedPlayers={snapshot.players.filter((p) => !p.isSpectator)}
          spectators={snapshot.players.filter((p) => p.isSpectator)}
          maxPlayers={snapshot.settings.maxPlayers}
          viewerId={snapshot.viewerId}
          queuedForNextRound={Boolean(me.queuedForNextRound)}
          coins={coins}
          wagers={snapshot.wagers ?? []}
          isPlaying={snapshot.phase === "playing"}
          onSpendCoins={(amount) => addCoins(-amount)}
          send={send}
        />
      )}

      <FloatingReactions reactions={reactions} />

      {inGameView && !showChat && (
        <SoundEmoteDock
          send={send}
          unreadChat={unreadChat}
          onOpenChat={openChatDrawer}
          voice={voice}
          size="compact"
          placement="bottom"
          floatingBottomRight
          bottomOffsetClass={
            activeGame === "divyastra"
              ? "bottom-[82px] sm:bottom-[72px]"
              : "bottom-[max(0.55rem,env(safe-area-inset-bottom))]"
          }
        />
      )}

      {!inGameView && appUpdateReady && (
        <div className="fixed bottom-4 left-1/2 z-[80] -translate-x-1/2">
          <button
            type="button"
            onClick={applyAppUpdate}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#FFD43B] bg-[#34145B] px-3.5 py-1.5 text-xs font-extrabold text-[#FFD43B] shadow-2xl active:scale-95"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>New Update Ready · Tap to Refresh</span>
          </button>
        </div>
      )}

      {isHost && inGameView && (snapshot.joinRequests?.length ?? 0) > 0 && (() => {
        const latestReq = snapshot.joinRequests![snapshot.joinRequests!.length - 1]!;
        return (
          <div className="fixed left-1/2 top-[74px] z-[60] flex w-[min(92vw,380px)] -translate-x-1/2 items-center justify-between gap-2 rounded-2xl border border-[#FFD43B]/65 bg-[#230D40] px-3 py-2 text-xs text-white shadow-2xl">
            <div className="flex min-w-0 items-center gap-2">
              <DoorOpen className="h-4 w-4 shrink-0 text-[#FFD43B]" />
              <span className="truncate font-bold">
                <strong className="text-[#FFD43B]">{latestReq.name}</strong> asks to join
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  send({
                    type: "respond_join_request",
                    requestId: latestReq.id,
                    accept: true
                  })
                }
                className="inline-flex items-center gap-1 rounded-xl bg-[#12C879] px-2.5 py-1 text-[11px] font-black text-[#052918] active:scale-95"
              >
                <Check className="h-3 w-3" />
                Accept
              </button>
              <button
                type="button"
                onClick={() =>
                  send({
                    type: "respond_join_request",
                    requestId: latestReq.id,
                    accept: false
                  })
                }
                className="rounded-lg bg-rose-500/25 p-1 text-rose-200"
                title="Decline"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        );
      })()}

      <Suspense fallback={null}>
        {showInvite && (
          <InviteModal
            roomCode={snapshot.roomCode}
            selectedGame={snapshot.selectedGame}
            existingPlayerIds={snapshot.players.map((p) => p.id)}
            onClose={() => setShowInvite(false)}
          />
        )}
      </Suspense>

      {showChat && (
        <ChatDrawer
          messages={chatMessages}
          players={snapshot.players}
          viewerId={snapshot.viewerId}
          voicePeerIds={voicePeerIds}
          voiceMutedIds={voiceMutedIds}
          voice={voice}
          onClose={() => setShowChat(false)}
          send={send}
        />
      )}

      <GameSettingsDrawer
        open={showGameSettings}
        onClose={() => setShowGameSettings(false)}
        profile={profile}
        onUpdateProfile={updateProfile}
        activeGame={activeGame}
        boardThemeId={currentBoardThemeId}
        onChangeBoardTheme={(id) => handleSelectBoardTheme(activeGame, id)}
        orientationPref={orientationPref}
        onChangeOrientation={(next) => handleChangeOrientation(next, activeGame)}
        isHost={isHost}
        phase={snapshot.phase}
        send={send}
      />

      <GameRulesModal
        gameId={inGameView ? activeGame : null}
        open={inGameView && showGameRules}
        isFirstTime={isFirstTimeRules}
        timerPaused={Boolean(isFirstTimeRules || snapshot.tutorialPaused)}
        onClose={() => {
          setShowGameRules(false);
          if (tutorialHoldRef.current) {
            tutorialHoldRef.current = false;
            send({ type: "tutorial_pause", active: false });
          }
        }}
      />
    </div>
  );
}

export default App;
