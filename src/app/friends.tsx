import { useState } from 'react';
import { FriendSheet } from '@/components/FriendSheet';
import { Avatar, Button, ListRow, Screen, Title } from '@/components/ui';
import { useFriends, type Friend } from '@/lib/friends';
import { colors } from '@/lib/theme';

export default function Friends() {
  const friends = useFriends();
  const [editing, setEditing] = useState<Friend | null>(null);
  const [open, setOpen] = useState(false);

  const edit = (f: Friend | null) => {
    setEditing(f);
    setOpen(true);
  };

  return (
    <Screen footer={<Button title="친구 추가" onPress={() => edit(null)} />}>
      <Title sub="여기 저장한 친구와 위치는 모든 기능에서 같이 써요">자주 만나는 친구</Title>
      {friends.map((f) => (
        <ListRow
          key={f.id}
          title={f.name}
          sub={f.spot ? f.spot.label : '사는 곳 미설정'}
          subColor={f.spot ? undefined : colors.grey400}
          left={<Avatar id={f.id} name={f.name} />}
          onPress={() => edit(f)}
          chevron
        />
      ))}
      <FriendSheet visible={open} friend={editing} onClose={() => setOpen(false)} />
    </Screen>
  );
}
