<?php

use App\Users;
use Livewire\Attributes\Computed;
use Livewire\Attributes\Validate;
use Livewire\Component;

new class extends Component
{
    public ?int $editing = null;

    #[Validate('required')]
    public string $name = '';

    #[Validate('required|email')]
    public string $email = '';

    #[Validate('in:Admin,Editor,Viewer')]
    public string $role = 'Admin';

    #[Computed]
    public function users()
    {
        return Users::all();
    }

    public function edit(int $id)
    {
        $this->editing = $id;
        $this->fill(collect($this->users->firstWhere('id', $id))->only('name', 'email', 'role'));
    }

    public function save()
    {
        Users::save($this->editing, $this->validate());
        $this->reset();
    }

    public function cancel()
    {
        $this->reset();
    }

    public function remove(int $id)
    {
        Users::delete($id);
    }
};
?>

<main>
    <h1>Users</h1>
    <form wire:submit="save">
        <label>Name <input wire:model="name"></label>
        <label>Email <input wire:model="email"></label>
        <label>
            Role
            <select wire:model="role">
                @foreach (['Admin', 'Editor', 'Viewer'] as $option)
                    <option>{{ $option }}</option>
                @endforeach
            </select>
        </label>
        <button>{{ $editing ? 'Save' : 'Add' }}</button>
        @if ($editing)
            <button type="button" wire:click="cancel">Cancel</button>
        @endif
        @if ($errors->any())
            <p role="alert">{{ $errors->first() }}</p>
        @endif
    </form>
    <table>
        <thead>
            <tr><th>Name</th><th>Email</th><th>Role</th><th></th></tr>
        </thead>
        <tbody>
            @foreach ($this->users as $user)
                <tr wire:key="{{ $user['id'] }}">
                    <td>{{ $user['name'] }}</td>
                    <td>{{ $user['email'] }}</td>
                    <td>{{ $user['role'] }}</td>
                    <td>
                        <button wire:click="edit({{ $user['id'] }})">Edit</button>
                        <button wire:click="remove({{ $user['id'] }})">Delete</button>
                    </td>
                </tr>
            @endforeach
        </tbody>
    </table>
</main>
