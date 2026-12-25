import { useState, type SubmitEvent } from 'react'
import { createFileRoute, useRouter } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { deleteUser, getUsers, saveUser, type User, type UserInput } from '../users.server'

const loadUsers = createServerFn().handler(() => getUsers())

const save = createServerFn({ method: 'POST' })
  .validator((input: UserInput) => input)
  .handler(async ({ data }) => saveUser(data))

const remove = createServerFn({ method: 'POST' })
  .validator((id: number) => id)
  .handler(async ({ data }) => deleteUser(data))

export const Route = createFileRoute('/')({
  loader: () => loadUsers(),
  component: Users,
})

function Users() {
  const users = Route.useLoaderData()
  const router = useRouter()
  const [editing, setEditing] = useState<User>()
  const [error, setError] = useState('')

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const error = await save({ data: { ...editing, ...Object.fromEntries(new FormData(form)) } })
    setError(error)
    if (error) return
    await router.invalidate()
    setEditing(undefined)
    form.reset()
  }

  async function removeUser(id: number) {
    await remove({ data: id })
    await router.invalidate()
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
                <button onClick={() => removeUser(user.id)}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  )
}
