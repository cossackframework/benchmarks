import { Cossack, Page, Server, State } from '@cossackframework/core';
import { html } from '@cossackframework/renderer';
import { addLike, getLikes, notes } from '../server/guestbook';

@Page()
export default class GuestbookPage extends Cossack {
  @State() notes: string[] = [];
  @State() likes = 0;

  async init() {
    this.notes = notes;
    this.likes = getLikes();
  }

  @Server()
  async like() {
    this.likes = addLike();
  }

  render() {
    return html`
      <main>
        <h1>Guestbook</h1>
        <ul>${this.notes.map((note) => html`<li>${note}</li>`)}</ul>
        <button @click=${this.like}>Like ${this.likes}</button>
      </main>
    `;
  }
}
