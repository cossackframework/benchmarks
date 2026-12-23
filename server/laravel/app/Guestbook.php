<?php

namespace App;

use Illuminate\Support\Facades\Cache;

/** PHP-FPM keeps nothing in memory between requests, so the count is in the file cache. */
class Guestbook
{
    public const NOTES = ['Hello from Kyiv', 'Lovely site', 'See you soon'];

    public static function likes(): int
    {
        return (int) Cache::get('likes', 0);
    }

    public static function addLike(): int
    {
        return (int) Cache::increment('likes');
    }
}
