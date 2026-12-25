import { getUsers } from '@/lib/users';
import { Users } from './users';

export const dynamic = 'force-dynamic';

export default async function Page() {
  return <Users users={await getUsers()} />;
}
