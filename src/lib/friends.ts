import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import type { Spot } from './geo';

/** 자주 만나는 친구 목록. 여러 화면(N빵, 어디서 만나, 사다리)이 같이 씀 */
export type Friend = { id: string; name: string; spot: Spot | null };

const KEY = 'friends:v1';
let seq = 0;
export const newId = () => `${Date.now().toString(36)}${(seq++).toString(36)}`;

let friends: Friend[] = [{ id: 'me', name: '나', spot: null }];
let touched = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

AsyncStorage.getItem(KEY)
  .then((raw) => {
    if (touched || !raw) return;
    const saved = JSON.parse(raw);
    if (Array.isArray(saved) && saved.length) {
      friends = saved;
      emit();
    }
  })
  .catch(() => {});

function commit(next: Friend[]) {
  touched = true;
  friends = next;
  emit();
  AsyncStorage.setItem(KEY, JSON.stringify(friends)).catch(() => {});
}

export function useFriends(): Friend[] {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => friends,
  );
}

export function addFriend(name: string, spot: Spot | null = null): Friend {
  const f = { id: newId(), name: name.trim() || `친구${friends.length}`, spot };
  commit([...friends, f]);
  return f;
}

export function updateFriend(id: string, patch: Partial<Omit<Friend, 'id'>>) {
  commit(friends.map((f) => (f.id === id ? { ...f, ...patch } : f)));
}

export function removeFriend(id: string) {
  commit(friends.filter((f) => f.id !== id));
}
