<?php

namespace Tests\Feature;

use App\Events\PublicProductChanged;
use App\Models\Categoria;
use App\Models\Producto;
use App\Models\Usuario;
use App\Services\HomeFeaturedProductsCache;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use RuntimeException;
use Tests\TestCase;

class BackendCacheTest extends TestCase
{
    use DatabaseMigrations;

    private int $sequence = 0;

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_home_cache_reuses_only_public_featured_products(): void
    {
        $seller = $this->createUser();
        $stranger = $this->createUser();
        $category = Categoria::query()->create(['nombre' => 'Cache']);
        $this->createProduct($seller, $category, 'Público');
        $private = $this->createProduct($seller, $category, 'Privado', ['visibilidad' => 'privada']);

        $selects = 0;
        DB::listen(function ($query) use (&$selects): void {
            if (str_starts_with(strtolower(ltrim($query->sql)), 'select')) {
                $selects++;
            }
        });

        $this->getJson('/api/inicio')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.titulo', 'Público');
        $coldSelects = $selects;

        $this->getJson('/api/inicio')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.titulo', 'Público');

        $this->assertGreaterThan(0, $coldSelects);
        $this->assertSame($coldSelects, $selects);

        Sanctum::actingAs($stranger);
        $this->getJson('/api/productos/'.$private->id)->assertForbidden();
    }

    public function test_home_cache_expires_and_reads_fresh_database_data(): void
    {
        $seller = $this->createUser();
        $category = Categoria::query()->create(['nombre' => 'Vigencia']);
        $product = $this->createProduct($seller, $category, 'Antes');

        $this->getJson('/api/inicio')->assertJsonPath('data.0.titulo', 'Antes');
        DB::table('productos')->where('id', $product->id)->update(['titulo' => 'Después']);

        $this->getJson('/api/inicio')->assertJsonPath('data.0.titulo', 'Antes');

        Carbon::setTestNow(now()->addSeconds(61));
        $this->getJson('/api/inicio')->assertJsonPath('data.0.titulo', 'Después');
    }

    public function test_cache_failure_falls_back_to_the_database(): void
    {
        $seller = $this->createUser();
        $category = Categoria::query()->create(['nombre' => 'Resiliencia']);
        $this->createProduct($seller, $category, 'Disponible');

        Cache::shouldReceive('add')
            ->once()
            ->andThrow(new RuntimeException('Cache no disponible'));

        $this->getJson('/api/inicio')
            ->assertOk()
            ->assertJsonPath('data.0.titulo', 'Disponible');
    }

    public function test_product_changes_invalidate_cache_and_emit_a_minimal_event(): void
    {
        $seller = $this->createUser();
        $category = Categoria::query()->create(['nombre' => 'Mutaciones']);
        $product = $this->createProduct($seller, $category, 'Original');

        $this->getJson('/api/inicio')->assertJsonPath('data.0.titulo', 'Original');
        Event::fake([PublicProductChanged::class]);
        Sanctum::actingAs($seller);

        $this->patchJson('/api/productos/'.$product->id, ['titulo' => 'Actualizado'])
            ->assertOk();

        Event::assertDispatched(
            PublicProductChanged::class,
            fn (PublicProductChanged $event): bool => $event->productId === $product->id
                && $event->change === 'updated',
        );
        $this->getJson('/api/inicio')->assertJsonPath('data.0.titulo', 'Actualizado');

        $this->patchJson('/api/productos/'.$product->id, ['estado_publicacion' => 'oculto'])
            ->assertOk();

        $this->getJson('/api/inicio')->assertJsonCount(0, 'data');
    }

    public function test_generation_change_prevents_an_in_flight_fill_from_becoming_current(): void
    {
        $cache = app(HomeFeaturedProductsCache::class);
        $loaded = $cache->remember(function () use ($cache): string {
            $cache->forget();

            return 'stale';
        });

        $this->assertSame('stale', $loaded);
        $this->assertSame('fresh', $cache->remember(fn (): string => 'fresh'));
    }

    public function test_invalidation_waits_for_a_successful_transaction_commit(): void
    {
        $cache = app(HomeFeaturedProductsCache::class);
        $cache->remember(fn (): string => 'before');

        try {
            DB::transaction(function () use ($cache): void {
                $cache->forgetAfterCommit();
                throw new RuntimeException('Rollback test');
            });
        } catch (RuntimeException $exception) {
            $this->assertSame('Rollback test', $exception->getMessage());
        }

        $this->assertSame('before', $cache->remember(fn (): string => 'unexpected'));

        DB::transaction(fn () => $cache->forgetAfterCommit());

        $this->assertSame('after', $cache->remember(fn (): string => 'after'));
    }

    public function test_product_deletion_invalidates_home_after_the_audit_transaction_commits(): void
    {
        $seller = $this->createUser();
        $category = Categoria::query()->create(['nombre' => 'Eliminación']);
        $product = $this->createProduct($seller, $category, 'Se elimina');
        $this->getJson('/api/inicio')->assertJsonPath('data.0.titulo', 'Se elimina');

        Event::fake([PublicProductChanged::class]);
        Sanctum::actingAs($seller);

        $this->deleteJson('/api/productos/'.$product->id)->assertOk();

        Event::assertDispatched(
            PublicProductChanged::class,
            fn (PublicProductChanged $event): bool => $event->productId === $product->id
                && $event->change === 'deleted',
        );
        $this->getJson('/api/inicio')->assertJsonCount(0, 'data');
    }

    private function createUser(): Usuario
    {
        $this->sequence++;

        $user = Usuario::query()->create([
            'nombre' => 'Cache',
            'apellido' => 'Test',
            'username' => 'cache-'.$this->sequence,
            'email' => 'cache-'.$this->sequence.'@example.com',
            'password' => Hash::make('secret'),
            'rol' => 'usuario',
            'estado' => 'activo',
        ]);
        \Illuminate\Support\Facades\DB::table('reputacion_agregados')->insert([
            'usuario_id' => $user->id,
            'ambito' => 'vendedor',
            'cantidad' => 1,
            'promedio' => 5,
            'distribucion' => '{}',
            'actualizado_en' => now(),
        ]);

        return $user;
    }

    private function createProduct(
        Usuario $seller,
        Categoria $category,
        string $title,
        array $overrides = [],
    ): Producto {
        return Producto::query()->create(array_merge([
            'usuario_id' => $seller->id,
            'categoria_id' => $category->id,
            'titulo' => $title,
            'descripcion' => 'Descripción',
            'precio' => 100,
            'estado_producto' => 'usado',
            'estado_publicacion' => 'activo',
            'visibilidad' => 'publica',
        ], $overrides));
    }
}
