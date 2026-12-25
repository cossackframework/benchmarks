import { useState, type SubmitEvent } from 'react';
import { actions } from 'astro:actions';
import type { User } from '../users';

export default function Users({ initial }: { initial: User[] }) {
  const [users, setUsers] = useState(initial);
  const [editing, setEditing] = useState<User>();
  const [error, setError] = useState('');

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const { error, users } = await actions.save.orThrow({ ...editing, ...Object.fromEntries(new FormData(form)) });
    setError(error);
    if (error) return;
    setUsers(users);
    setEditing(undefined);
    form.reset();
  }

  return (
    <main>
      <h1>Users</h1>
      <form key={editing?.id} onSubmit={submit}>
        <label>Name <input name="name" defaultValue={editing?.name} /></label>
        <label>Email <input name="email" defaultValue={editing?.email} /></label>
        <label>
          Role
          <select name="role" defaultValue={editing?.role}>
            {['Admin', 'Editor', 'Viewer'].map((role) => <option key={role}>{role}</option>)}
          </select>
        </label>
        <button>{editing ? 'Save' : 'Add'}</button>
        {editing && <button type="button" onClick={() => setEditing(undefined)}>Cancel</button>}
        {error && <p role="alert">{error}</p>}
      </form>
      <table>
        <thead>
          <tr><th>Name</th><th>Email</th><th>Role</th><th></th></tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr key={user.id}>
              <td>{user.name}</td>
              <td>{user.email}</td>
              <td>{user.role}</td>
              <td>
                <button onClick={() => setEditing(user)}>Edit</button>
                <button onClick={() => actions.remove.orThrow(user.id).then(setUsers)}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
