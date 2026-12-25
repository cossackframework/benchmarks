import { Suspense } from 'react';
import { connection } from 'next/server';
import { getUsers } from '@/lib/users';
import { Users } from './users';

async function UserList() {
  await connection();
  return <Users users={await getUsers()} />;
}

export default function Page() {
  return (
    <Suspense>
      <UserList />
    </Suspense>
  );
}
