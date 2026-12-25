import { Client, ClientState, Cossack, Page, Server, State } from '@cossackframework/core';
import { html, preventDefault } from '@cossackframework/renderer';
import { deleteUser, getUsers, saveUser, type User, type UserInput } from '../server/users';

@Page()
export default class UsersPage extends Cossack {
  @State({ send: false }) users: User[] = [];
  @ClientState() editing?: User;
  @ClientState() error = '';

  async init() {
    this.users = await getUsers();
  }

  @Server()
  async save(input: UserInput) {
    const error = saveUser(input);
    this.users = await getUsers();
    return error;
  }

  @Server()
  async remove(id: number) {
    deleteUser(id);
    this.users = await getUsers();
  }

  @Client()
  async submit(event: Event) {
    const form = event.target as HTMLFormElement;
    this.error = await this.save({ ...this.editing, ...Object.fromEntries(new FormData(form)) });
    if (this.error) return;
    this.editing = undefined;
    form.reset();
  }

  render() {
    const { editing } = this;
    return html`
      <main>
        <h1>Users</h1>
        <form @submit=${preventDefault(this.submit)}>
          <label>Name <input name="name" .value=${editing?.name ?? ''}></label>
          <label>Email <input name="email" .value=${editing?.email ?? ''}></label>
          <label>
            Role
            <select name="role">
              ${['Admin', 'Editor', 'Viewer'].map((role) => html`<option ?selected=${role === editing?.role}>${role}</option>`)}
            </select>
          </label>
          <button>${editing ? 'Save' : 'Add'}</button>
          ${editing ? html`<button type="button" @click=${() => (this.editing = undefined)}>Cancel</button>` : ''}
          ${this.error ? html`<p role="alert">${this.error}</p>` : ''}
        </form>
        <table>
          <thead>
            <tr><th>Name</th><th>Email</th><th>Role</th><th></th></tr>
          </thead>
          <tbody>
            ${this.users.map((user) => html`
              <tr>
                <td>${user.name}</td>
                <td>${user.email}</td>
                <td>${user.role}</td>
                <td>
                  <button @click=${() => (this.editing = user)}>Edit</button>
                  <button @click=${() => this.remove(user.id)}>Delete</button>
                </td>
              </tr>
            `)}
          </tbody>
        </table>
      </main>
    `;
  }
}
