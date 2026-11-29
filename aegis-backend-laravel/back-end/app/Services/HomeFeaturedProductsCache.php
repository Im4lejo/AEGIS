<?php

namespace App\Services;

use App\Events\PublicProductChanged;
use Closure;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Throwable;

class HomeFeaturedProductsCache
{
    public const KEY = 'aegis:home:featured:v1';

    private const VERSION_KEY = self::KEY.':version';

    private const TTL_SECONDS = 60;

    public function remember(Closure $load): mixed
    {
        $miss = new \stdClass;
        $version = $this->version();

        if ($version === null) {
            return $load();
        }

        $key = self::KEY.':'.$version;

        try {
            $cached = Cache::get($key, $miss);
        } catch (Throwable $exception) {
            report($exception);

            return $load();
        }

        if ($cached !== $miss) {
            return $cached;
        }

        $value = $load();

        try {
            Cache::put($key, $value, self::TTL_SECONDS);
        } catch (Throwable $exception) {
            report($exception);
        }

        return $value;
    }

    public function forget(): void
    {
        try {
            Cache::add(self::VERSION_KEY, 1);
            Cache::increment(self::VERSION_KEY);
        } catch (Throwable $exception) {
            report($exception);
        }
    }

    public function forgetAfterCommit(): void
    {
        DB::afterCommit(fn () => $this->forget());
    }

    public function publishAfterCommit(int $productId, string $change): void
    {
        DB::afterCommit(function () use ($productId, $change): void {
            $this->forget();
            event(new PublicProductChanged($productId, $change));
        });
    }

    public function publishIfPublicAfterCommit(
        int $productId,
        ?string $visibility,
        ?string $publicationState,
    ): void {
        if ($visibility === 'publica' && $publicationState === 'activo') {
            $this->publishAfterCommit($productId, 'updated');
        }
    }

    private function version(): ?int
    {
        try {
            Cache::add(self::VERSION_KEY, 1);

            return (int) Cache::get(self::VERSION_KEY, 1);
        } catch (Throwable $exception) {
            report($exception);

            return null;
        }
    }
}
