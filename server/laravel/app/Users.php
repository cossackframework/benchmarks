<?php

namespace App;

use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\File;

class Users
{
    public static function all(): Collection
    {
        return collect(File::json(base_path('data/users.json')));
    }

    /** Adds a user, or changes the one with this id. */
    public static function save(?int $id, array $data): void
    {
        self::change(fn (Collection $users) => $id
            ? $users->map(fn ($user) => $user['id'] === $id ? ['id' => $id, ...$data] : $user)
            : $users->push(['id' => $users->max('id') + 1, ...$data]));
    }

    public static function delete(int $id): void
    {
        self::change(fn (Collection $users) => $users->where('id', '!=', $id)->values());
    }

    /** PHP serves requests in several processes, so a change needs a lock. */
    private static function change(callable $update): void
    {
        Cache::lock('users', 5)->block(5, fn () => File::replace(
            base_path('data/users.json'),
            $update(self::all())->toJson(JSON_PRETTY_PRINT),
        ));
    }
}
