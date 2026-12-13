import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { addFriend, removeFriend, updateFriend, type Friend } from '@/lib/friends';
import type { Spot } from '@/lib/geo';
import { colors } from '@/lib/theme';
import { LocationSearch } from './LocationSearch';
import { Button, ButtonRow, Field, IconBox, ListRow, Sheet } from './ui';

type Props = {
  visible: boolean;
  /** null 이면 새 친구 추가 */
  friend: Friend | null;
  onClose: () => void;
  onSaved?: (f: Friend) => void;
  /** 처음부터 위치 검색 화면으로 열기 */
  startWithSearch?: boolean;
  spotLabel?: string;
};

export function FriendSheet({ visible, friend, onClose, onSaved, startWithSearch, spotLabel = '사는 곳' }: Props) {
  const [name, setName] = useState('');
  const [spot, setSpot] = useState<Spot | null>(null);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setName(friend?.name ?? '');
    setSpot(friend?.spot ?? null);
    setSearching(!!startWithSearch);
  }, [visible, friend, startWithSearch]);

  const save = (s: Spot | null = spot) => {
    if (friend) {
      updateFriend(friend.id, { name: name.trim() || friend.name, spot: s });
      onSaved?.({ ...friend, name: name.trim() || friend.name, spot: s });
    } else {
      onSaved?.(addFriend(name, s));
    }
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      tall={searching}
      title={searching ? `${friend?.name ?? (name || '친구')}의 ${spotLabel}` : friend ? '친구 정보' : '친구 추가'}
      footer={
        searching ? undefined : (
          <ButtonRow>
            {friend && friend.id !== 'me' && (
              <Button
                title="삭제"
                type="danger"
                onPress={() => {
                  removeFriend(friend.id);
                  onClose();
                }}
                style={{ flex: 1 }}
              />
            )}
            <Button title={friend ? '저장' : '추가하기'} onPress={() => save()} disabled={!friend && !name.trim()} style={{ flex: 2 }} />
          </ButtonRow>
        )
      }
    >
      {searching ? (
        <LocationSearch
          onPick={(s) => {
            setSpot(s);
            // 위치만 바꾸러 들어온 경우엔 바로 저장
            if (startWithSearch && friend) save(s);
            else setSearching(false);
          }}
        />
      ) : (
        <>
          <Text style={styles.label}>이름</Text>
          <Field value={name} onChangeText={setName} placeholder="이름을 입력해주세요" autoFocus={!friend} returnKeyType="done" />
          <View style={{ height: 20 }} />
          <Text style={styles.label}>{spotLabel} (선택)</Text>
          <ListRow
            title={spot ? spot.label : '위치 정하기'}
            sub={spot ? '눌러서 바꾸기' : '어디서 만나, 거리 비례 N빵에 써요'}
            left={<IconBox name="location" color={spot ? colors.blue : colors.grey500} bg={spot ? colors.blueSoft : colors.grey100} size={40} />}
            onPress={() => setSearching(true)}
            chevron
          />
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 14, fontWeight: '600', color: colors.grey600, marginBottom: 8 },
});
