import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type DocumentData,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import type {
  LanguageCode,
  MessageKind,
  RoomMessage,
  RoomSourceType,
  UserProfile,
  WatchRoom,
} from '../types/watch';
import {
  clampTimeMs,
  cleanNickname,
  cleanRoomCode,
  normalizeSourceType,
} from '../utils/videoUrl';

function requireUserId(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('You must sign in with Google before accessing Firestore.');
  }
  return uid;
}

function mapRoomDoc(id: string, data: DocumentData): WatchRoom {
  const memberUids = Array.isArray(data.memberUids)
    ? data.memberUids.filter((v): v is string => typeof v === 'string')
    : [];
  const memberNames = Array.isArray(data.memberNames)
    ? data.memberNames.filter((v): v is string => typeof v === 'string')
    : [];
  return {
    id,
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : '',
    title: typeof data.title === 'string' ? data.title : id,
    sourceUrl: typeof data.sourceUrl === 'string' ? data.sourceUrl : '',
    sourceTitle: typeof data.sourceTitle === 'string' ? data.sourceTitle : '',
    sourceType: normalizeSourceType(data.sourceType),
    playing: Boolean(data.playing),
    timeMs: typeof data.timeMs === 'number' ? data.timeMs : 0,
    lastActionBy: typeof data.lastActionBy === 'string' ? data.lastActionBy : '',
    lastActionText:
      typeof data.lastActionText === 'string' ? data.lastActionText : '',
    memberUids,
    memberNames,
    memberCount:
      typeof data.memberCount === 'number' ? data.memberCount : memberUids.length,
    createdAt: data.createdAt ?? null,
    updatedAt: data.updatedAt ?? null,
  };
}

function mapMessageDoc(id: string, data: DocumentData): RoomMessage {
  return {
    id,
    roomId: typeof data.roomId === 'string' ? data.roomId : '',
    userId: typeof data.userId === 'string' ? data.userId : '',
    nick: typeof data.nick === 'string' ? data.nick : 'Guest',
    text: typeof data.text === 'string' ? data.text : '',
    kind: data.kind === 'SYS' ? 'SYS' : 'CHAT',
    memberUids: Array.isArray(data.memberUids)
      ? data.memberUids.filter((v): v is string => typeof v === 'string')
      : [],
    createdAt: data.createdAt ?? null,
  };
}

export function observeUserProfile(
  userId: string,
  onData: (profile: UserProfile | null) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const uid = requireUserId();
  if (uid !== userId) {
    throw new Error('Refusing cross-user profile subscription.');
  }
  const ref = doc(db, 'users', uid);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const d = snap.data();
      onData({
        userId: typeof d.userId === 'string' ? d.userId : uid,
        nickname: typeof d.nickname === 'string' ? d.nickname : '',
        languageCode: d.languageCode === 'fa' ? 'fa' : 'en',
        createdAt: d.createdAt ?? null,
        updatedAt: d.updatedAt ?? null,
      });
    },
    (error) => onError(error)
  );
}

export async function saveUserProfile(
  userId: string,
  nickname: string,
  languageCode: LanguageCode
): Promise<void> {
  const uid = requireUserId();
  if (uid !== userId) {
    throw new Error('Refusing cross-user profile write.');
  }
  const cleanNick = cleanNickname(nickname) || 'Viewer';
  const cleanLang: LanguageCode = languageCode === 'fa' ? 'fa' : 'en';
  const ref = doc(db, 'users', uid);
  const existing = await getDoc(ref);
  if (existing.exists()) {
    await updateDoc(ref, {
      nickname: cleanNick,
      languageCode: cleanLang,
      updatedAt: serverTimestamp(),
    });
  } else {
    await setDoc(ref, {
      userId: uid,
      nickname: cleanNick,
      languageCode: cleanLang,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
}

export function observeMyRooms(
  userId: string,
  onData: (rooms: WatchRoom[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const uid = requireUserId();
  if (uid !== userId) {
    throw new Error('Refusing cross-user rooms query.');
  }
  const q = query(
    collection(db, 'rooms'),
    where('memberUids', 'array-contains', uid)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const rooms = snapshot.docs
        .map((d) => mapRoomDoc(d.id, d.data()))
        .sort((a, b) => {
          const timeA = a.updatedAt?.toMillis() ?? a.createdAt?.toMillis() ?? 0;
          const timeB = b.updatedAt?.toMillis() ?? b.createdAt?.toMillis() ?? 0;
          return timeB - timeA;
        });
      onData(rooms);
    },
    (error) => onError(error)
  );
}

export function observeRoom(
  roomCode: string,
  onData: (room: WatchRoom | null) => void,
  onError: (err: Error) => void
): Unsubscribe {
  requireUserId();
  const cleanId = cleanRoomCode(roomCode);
  if (!cleanId) {
    throw new Error('Invalid room code.');
  }
  const ref = doc(db, 'rooms', cleanId);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(mapRoomDoc(snap.id, snap.data()));
    },
    (error) => onError(error)
  );
}

export function observeMessages(
  roomCode: string,
  userId: string,
  onData: (messages: RoomMessage[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const uid = requireUserId();
  if (uid !== userId) {
    throw new Error('Refusing cross-user messages query.');
  }
  const cleanId = cleanRoomCode(roomCode);
  if (!cleanId) {
    throw new Error('Invalid room code.');
  }
  const q = query(
    collection(db, 'rooms', cleanId, 'messages'),
    where('memberUids', 'array-contains', uid)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const msgs = snapshot.docs
        .map((d) => mapMessageDoc(d.id, d.data()))
        .sort((a, b) => {
          const timeA = a.createdAt?.toMillis() ?? Number.MAX_SAFE_INTEGER;
          const timeB = b.createdAt?.toMillis() ?? Number.MAX_SAFE_INTEGER;
          return timeA - timeB;
        });
      onData(msgs);
    },
    (error) => onError(error)
  );
}

export async function createOrJoinRoom(
  roomCode: string,
  nickname: string,
  joinedSystemText: string
): Promise<WatchRoom> {
  const uid = requireUserId();
  const cleanId = cleanRoomCode(roomCode);
  const cleanNick = cleanNickname(nickname) || 'Viewer';
  if (!cleanId) {
    throw new Error('Invalid room code.');
  }

  const roomRef = doc(db, 'rooms', cleanId);
  let shouldPostJoinMessage = false;

  const resultRoom = await runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) {
      shouldPostJoinMessage = true;
      const createPayload = {
        ownerId: uid,
        title: cleanId,
        sourceUrl: '',
        sourceTitle: '',
        sourceType: 'NONE' as RoomSourceType,
        playing: false,
        timeMs: 0,
        lastActionBy: cleanNick,
        lastActionText: joinedSystemText.slice(0, 120),
        memberUids: [uid],
        memberNames: [cleanNick],
        memberCount: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      tx.set(roomRef, createPayload);
      return {
        id: cleanId,
        ownerId: uid,
        title: cleanId,
        sourceUrl: '',
        sourceTitle: '',
        sourceType: 'NONE' as RoomSourceType,
        playing: false,
        timeMs: 0,
        lastActionBy: cleanNick,
        lastActionText: joinedSystemText.slice(0, 120),
        memberUids: [uid],
        memberNames: [cleanNick],
        memberCount: 1,
        createdAt: null,
        updatedAt: null,
      };
    }

    const existing = mapRoomDoc(snap.id, snap.data());
    const currentUids = [...existing.memberUids];
    const currentNames = [...existing.memberNames];
    const idx = currentUids.indexOf(uid);

    if (idx >= 0) {
      if (idx < currentNames.length) {
        currentNames[idx] = cleanNick;
      } else {
        currentNames.push(cleanNick);
      }
      const nextNames = currentNames.slice(0, 50);
      tx.update(roomRef, {
        memberNames: nextNames,
        memberCount: currentUids.length,
        updatedAt: serverTimestamp(),
      });
      return {
        ...existing,
        memberUids: currentUids,
        memberNames: nextNames,
        memberCount: currentUids.length,
      };
    }

    if (currentUids.length >= 50) {
      throw new Error('Room is full (max 50 members).');
    }
    shouldPostJoinMessage = true;
    currentUids.push(uid);
    currentNames.push(cleanNick);
    const nextNames = currentNames.slice(0, 50);

    tx.update(roomRef, {
      memberUids: currentUids,
      memberNames: nextNames,
      memberCount: currentUids.length,
      updatedAt: serverTimestamp(),
    });
    return {
      ...existing,
      memberUids: currentUids,
      memberNames: nextNames,
      memberCount: currentUids.length,
    };
  });

  if (shouldPostJoinMessage) {
    await sendMessage(
      cleanId,
      cleanNick,
      joinedSystemText,
      'SYS',
      resultRoom.memberUids
    );
  }

  return resultRoom;
}

export async function leaveRoom(
  roomCode: string,
  nickname: string,
  leftSystemText: string,
  currentMemberUids: string[]
): Promise<void> {
  const uid = requireUserId();
  const cleanId = cleanRoomCode(roomCode);
  if (!cleanId) return;

  const cleanNick = cleanNickname(nickname) || 'Viewer';
  if (currentMemberUids.includes(uid)) {
    try {
      await sendMessage(cleanId, cleanNick, leftSystemText, 'SYS', currentMemberUids);
    } catch {
      // Ignore if room was already deleted
    }
  }

  const roomRef = doc(db, 'rooms', cleanId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) return;
    const existing = mapRoomDoc(snap.id, snap.data());
    const idx = existing.memberUids.indexOf(uid);
    if (idx < 0) return;

    const nextUids = existing.memberUids.filter((_, i) => i !== idx);
    const nextNames = existing.memberNames.filter((_, i) => i !== idx);
    tx.update(roomRef, {
      memberUids: nextUids,
      memberNames: nextNames,
      memberCount: nextUids.length,
      updatedAt: serverTimestamp(),
    });
  });
}

export async function deleteRoom(roomCode: string): Promise<void> {
  requireUserId();
  const cleanId = cleanRoomCode(roomCode);
  if (!cleanId) throw new Error('Invalid room code.');
  await deleteDoc(doc(db, 'rooms', cleanId));
}

export async function updateRoomSource(
  roomCode: string,
  sourceUrl: string,
  sourceTitle: string,
  sourceType: RoomSourceType,
  nickname: string,
  actionText: string,
  memberUids: string[]
): Promise<void> {
  requireUserId();
  const cleanId = cleanRoomCode(roomCode);
  const cleanNick = cleanNickname(nickname) || 'Viewer';
  await updateDoc(doc(db, 'rooms', cleanId), {
    sourceUrl: sourceUrl.slice(0, 2000),
    sourceTitle: sourceTitle.slice(0, 200),
    sourceType,
    playing: false,
    timeMs: 0,
    lastActionBy: cleanNick,
    lastActionText: actionText.slice(0, 120),
    updatedAt: serverTimestamp(),
  });
  await sendMessage(cleanId, cleanNick, actionText, 'SYS', memberUids);
}

export async function syncPlayback(
  roomCode: string,
  playing: boolean,
  timeMs: number,
  nickname: string,
  actionText: string,
  memberUids: string[]
): Promise<void> {
  requireUserId();
  const cleanId = cleanRoomCode(roomCode);
  const cleanNick = cleanNickname(nickname) || 'Viewer';
  await updateDoc(doc(db, 'rooms', cleanId), {
    playing,
    timeMs: clampTimeMs(timeMs),
    lastActionBy: cleanNick,
    lastActionText: actionText.slice(0, 120),
    updatedAt: serverTimestamp(),
  });
  await sendMessage(cleanId, cleanNick, actionText, 'SYS', memberUids);
}

export async function sendMessage(
  roomCode: string,
  nickname: string,
  text: string,
  kind: MessageKind,
  memberUids: string[]
): Promise<void> {
  const uid = requireUserId();
  const cleanId = cleanRoomCode(roomCode);
  const cleanNick = cleanNickname(nickname) || 'Viewer';
  const cleanText = text.trim().slice(0, 500);
  if (!cleanId || !cleanText) return;

  const safeMembers = memberUids.includes(uid)
    ? memberUids.slice(0, 50)
    : Array.from(new Set([...memberUids, uid])).slice(0, 50);

  const msgRef = doc(collection(db, 'rooms', cleanId, 'messages'));
  await setDoc(msgRef, {
    roomId: cleanId,
    userId: uid,
    nick: cleanNick,
    text: cleanText,
    kind,
    memberUids: safeMembers,
    createdAt: serverTimestamp(),
  });
}
