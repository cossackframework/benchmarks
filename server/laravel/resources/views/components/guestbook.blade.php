<?php

use App\Guestbook;
use Livewire\Component;

new class extends Component
{
    public array $notes = Guestbook::NOTES;
    public int $likes = 0;

    public function mount()
    {
        $this->likes = Guestbook::likes();
    }

    public function like()
    {
        $this->likes = Guestbook::addLike();
    }
};
?>

<main>
    <h1>Guestbook</h1>
    <ul>
        @foreach ($notes as $note)
            <li>{{ $note }}</li>
        @endforeach
    </ul>
    <button wire:click="like">Like {{ $likes }}</button>
</main>
