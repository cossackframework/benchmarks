import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { addLike, getLikes, notes } from '../guestbook.server'

const getGuestbook = createServerFn().handler(async () => ({
  notes,
  likes: getLikes(),
}))

const like = createServerFn({ method: 'POST' }).handler(async () => addLike())

export const Route = createFileRoute('/')({
  loader: () => getGuestbook(),
  component: Guestbook,
})

function Guestbook() {
  const data = Route.useLoaderData()
  const [likes, setLikes] = useState(data.likes)
  return (
    <main>
      <h1>Guestbook</h1>
      <ul>
        {data.notes.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
      <button onClick={async () => setLikes(await like())}>Like {likes}</button>
    </main>
  )
}
