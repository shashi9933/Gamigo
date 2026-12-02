import { useCallback, useEffect, useState } from "react";
import {
  FRIENDS_UPDATED_EVENT,
  localFriendService,
  type Friend,
  type FriendRequest
} from "../services/friendService";

export function useFriends() {
  const [friends, setFriends] = useState<Friend[]>([]);
  const [requests, setRequests] = useState<FriendRequest[]>([]);
  const [suggested, setSuggested] = useState<Friend[]>([]);
  const [outgoingIds, setOutgoingIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [f, r, s] = await Promise.all([
        localFriendService.getFriends(),
        localFriendService.getRequests(),
        localFriendService.getSuggestedPlayers()
      ]);
      setFriends(f);
      setRequests(r);
      setSuggested(s);
      setOutgoingIds(localFriendService.getOutgoingIds());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const handleUpdate = () => {
      void refresh();
    };
    window.addEventListener(FRIENDS_UPDATED_EVENT, handleUpdate);
    return () => window.removeEventListener(FRIENDS_UPDATED_EVENT, handleUpdate);
  }, [refresh]);

  const sendRequest = useCallback(
    async (userId: string) => {
      setBusyId(userId);
      await localFriendService.sendRequest(userId);
      setOutgoingIds(localFriendService.getOutgoingIds());
      setBusyId(null);
    },
    []
  );

  const cancelRequest = useCallback(
    async (userId: string) => {
      setBusyId(userId);
      await localFriendService.cancelOutgoingRequest(userId);
      setOutgoingIds(localFriendService.getOutgoingIds());
      setBusyId(null);
    },
    []
  );

  const acceptRequest = useCallback(
    async (requestId: string) => {
      setBusyId(requestId);
      await localFriendService.acceptRequest(requestId);
      await refresh();
      setBusyId(null);
    },
    [refresh]
  );

  const rejectRequest = useCallback(
    async (requestId: string) => {
      setBusyId(requestId);
      await localFriendService.rejectRequest(requestId);
      await refresh();
      setBusyId(null);
    },
    [refresh]
  );

  const removeFriend = useCallback(
    async (userId: string) => {
      setBusyId(userId);
      await localFriendService.removeFriend(userId);
      await refresh();
      setBusyId(null);
    },
    [refresh]
  );

  const searchPlayers = useCallback(async (query: string) => {
    return localFriendService.searchFriends(query);
  }, []);

  return {
    friends,
    requests,
    suggested,
    outgoingIds,
    loading,
    busyId,
    refresh,
    sendRequest,
    cancelRequest,
    acceptRequest,
    rejectRequest,
    removeFriend,
    searchPlayers
  };
}
