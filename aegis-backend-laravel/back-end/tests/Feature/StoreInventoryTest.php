<?php

namespace Tests\Feature;

use App\Models\Categoria;
use App\Models\MiembroTienda;
use App\Models\Producto;
use App\Models\Tienda;
use App\Models\Usuario;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class StoreInventoryTest extends TestCase
{
    use RefreshDatabase;

    private int $sequence = 0;

    public function test_owner_creates_store_and_stranger_cannot_manage_it(): void
    {
        $owner = $this->createUser(['rol' => 'owner']);
        $stranger = $this->createUser();

        Sanctum::actingAs($owner);
        $store = $this->postJson('/api/tiendas', [
            'nombre' => 'Tecnología Real',
            'tipo' => 'tienda',
            'descripcion' => 'Venta de equipos',
            'categorias' => ['Hardware'],
            'ciudad_aprox' => 'Popayán',
        ])
            ->assertCreated()
            ->assertJsonPath('data.estado_verificacion', 'ninguna')
            ->json('data');

        Sanctum::actingAs($stranger);
        $this->patchJson('/api/tiendas/'.$store['id'], [
            'descripcion' => 'Intento ajeno',
        ])
            ->assertUnprocessable();
    }

    public function test_owner_reads_own_store_filters_directory_and_points_link_to_store(): void
    {
        $owner = $this->createUser(['rol' => 'owner']);
        $other = $this->createUser();
        $store = $this->createStore($owner);
        $store->update(['categorias' => ['Hardware'], 'estado_verificacion' => 'aprobada']);
        $this->createStore($other);
        $point = \App\Models\PuntoFisico::query()->create([
            'owner_id' => $owner->id, 'nombre' => 'Punto', 'direccion' => 'Calle 1',
            'ciudad' => 'Popayán', 'estado' => 'activo', 'estado_revision' => 'aprobado',
        ]);

        $this->getJson('/api/mi-tienda')->assertUnauthorized();
        Sanctum::actingAs($owner);
        $this->getJson('/api/mi-tienda')->assertOk()->assertJsonPath('data.id', $store->id);
        Sanctum::actingAs($this->createUser());
        $this->getJson('/api/mi-tienda')->assertNotFound();

        $this->getJson('/api/tiendas?verificada=1&categoria=Hardware')
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $store->id);
        $this->getJson('/api/tiendas')->assertJsonCount(2, 'data');
        $this->getJson('/api/puntos-fisicos')
            ->assertOk()->assertJsonPath('data.0.id', $point->id)
            ->assertJsonPath('data.0.tienda_id', $store->id);
    }

    public function test_regular_user_needs_more_than_ten_distinct_reviewers_to_create_a_store(): void
    {
        $user = $this->createUser();
        $payload = ['nombre' => 'Mi comercio', 'tipo' => 'tienda'];
        $authors = array_map(fn () => $this->createUser(), range(1, 10));
        Sanctum::actingAs($user);

        $this->addVendorReviews($user, $authors);
        $this->postJson('/api/tiendas', $payload)
            ->assertForbidden()
            ->assertJsonPath('code', 'STORE_CREATION_RESTRICTED')
            ->assertJsonPath('resenas_actuales', 10);

        $this->addVendorReviews($user, [$authors[0], $authors[1]]);
        $this->postJson('/api/tiendas', $payload)->assertForbidden();

        $this->addVendorReviews($user, [$this->createUser()]);
        $this->postJson('/api/tiendas', $payload)->assertCreated();
    }

    public function test_admin_can_promote_user_to_owner_who_then_creates_a_store(): void
    {
        $admin = $this->createUser(['rol' => 'admin']);
        $user = $this->createUser();

        Sanctum::actingAs($admin);
        $promoted = $this->patchJson('/api/admin/usuarios/'.$user->id, ['rol' => 'owner'])
            ->assertOk()->assertJsonPath('data.rol', 'owner')->assertJsonPath('data.tienda_id', null)->json('data');
        $created = $this->postJson('/api/tiendas', [
            'nombre' => 'Tienda del admin', 'tipo' => 'tienda', 'owner_id' => $promoted['id'],
            'logo_url' => 'https://example.com/logo.png',
        ])->assertCreated()->assertJsonPath('data.logo_url', 'https://example.com/logo.png')->json('data');
        $this->assertSame($user->id, Tienda::query()->findOrFail($created['id'])->owner_id);
        $this->patchJson('/api/tiendas/'.$created['id'], ['portada_url' => 'https://example.com/p.png'])->assertOk();
        $this->postJson('/api/tiendas', ['nombre' => 'Otra', 'tipo' => 'tienda', 'owner_id' => $user->id])
            ->assertUnprocessable();
        $this->getJson('/api/admin/usuarios?q='.$user->username)
            ->assertOk()->assertJsonCount(1, 'data.data')->assertJsonPath('data.data.0.tienda_id', $created['id']);

        $stranger = $this->createUser(['rol' => 'owner']);
        Sanctum::actingAs($stranger);
        $mine = $this->postJson('/api/tiendas', ['nombre' => 'Propia', 'tipo' => 'tienda', 'owner_id' => $admin->id])
            ->assertCreated()->json('data');
        $this->assertSame($stranger->id, Tienda::query()->findOrFail($mine['id'])->owner_id);

        Sanctum::actingAs($user->fresh());
        $this->getJson('/api/mi-tienda')->assertOk()->assertJsonPath('data.id', $created['id']);
    }

    private function addVendorReviews(Usuario $seller, array $authors): void
    {
        $category = Categoria::query()->firstOrCreate(['nombre' => 'Reseñas']);
        $product = Producto::query()->create([
            'usuario_id' => $seller->id,
            'categoria_id' => $category->id,
            'titulo' => 'Producto reseñado',
            'descripcion' => 'Descripción',
            'precio' => 100,
            'estado_producto' => 'nuevo',
            'estado_publicacion' => 'activo',
        ]);
        $point = \App\Models\PuntoFisico::query()->create([
            'owner_id' => $seller->id,
            'nombre' => 'Punto',
            'direccion' => 'Calle 1',
            'ciudad' => 'Popayán',
            'estado' => 'activo',
        ]);
        foreach ($authors as $author) {
            $encounter = \App\Models\Encuentro::query()->create([
                'producto_id' => $product->id,
                'comprador_id' => $author->id,
                'vendedor_id' => $seller->id,
                'punto_fisico_id' => $point->id,
                'fecha_encuentro' => now(),
                'hora_encuentro' => '12:00',
                'estado' => 'finalizado',
            ]);
            \App\Models\Calificacion::query()->create([
                'encuentro_id' => $encounter->id,
                'autor_id' => $author->id,
                'receptor_id' => $seller->id,
                'puntuacion' => 5,
            ]);
        }
    }
    public function test_verification_badge_only_appears_after_admin_approval(): void
    {
        $owner = $this->createUser();
        $admin = $this->createUser(['rol' => 'admin']);
        $store = $this->createStore($owner);

        Sanctum::actingAs($owner);
        $this->postJson('/api/tiendas/'.$store->id.'/verificacion', [
            'documentos' => ['https://example.com/documento.pdf'],
            'nota' => 'Documentación protegida',
        ])
            ->assertCreated()
            ->assertJsonPath('data.estado_verificacion', 'pendiente');
        $this->assertFalse((bool) $store->fresh()->estado_verificacion === 'aprobada');

        Sanctum::actingAs($admin);
        $this->patchJson('/api/tiendas/'.$store->id.'/verificacion', [
            'decision' => 'aprobada',
            'nota' => 'Aprobada',
        ])
            ->assertOk()
            ->assertJsonPath('data.estado_verificacion', 'aprobada');

        $this->getJson('/api/tiendas/'.$store->id)
            ->assertOk()
            ->assertJsonPath('data.verificada', true);
    }

    public function test_inventory_adjustment_never_goes_below_zero_and_is_transactional(): void
    {
        $owner = $this->createUser();
        $store = $this->createStore($owner);
        $category = Categoria::query()->create(['nombre' => 'Inventario']);
        $product = Producto::query()->create([
            'usuario_id' => $owner->id,
            'tienda_id' => $store->id,
            'categoria_id' => $category->id,
            'titulo' => 'Producto inventariado',
            'descripcion' => 'Descripción',
            'precio' => 100,
            'estado_producto' => 'nuevo',
            'estado_publicacion' => 'activo',
        ]);

        Sanctum::actingAs($owner);
        $this->patchJson('/api/tiendas/'.$store->id.'/inventario/'.$product->id, [
            'tipo' => 'entrada',
            'cantidad' => 10,
        ])
            ->assertOk()
            ->assertJsonPath('data.stock', 10);
        $this->patchJson('/api/tiendas/'.$store->id.'/inventario/'.$product->id, [
            'tipo' => 'salida',
            'cantidad' => 11,
        ])
            ->assertUnprocessable();
        $this->assertDatabaseHas('inventario_producto', [
            'producto_id' => $product->id,
            'tienda_id' => $store->id,
            'stock' => 10,
        ]);
    }

    public function test_store_public_catalog_hides_drafts_and_unrelated_owner_access_is_denied(): void
    {
        $owner = $this->createUser();
        $stranger = $this->createUser();
        $store = $this->createStore($owner);
        $category = Categoria::query()->create(['nombre' => 'Catálogo']);
        Producto::query()->create([
            'usuario_id' => $owner->id,
            'tienda_id' => $store->id,
            'categoria_id' => $category->id,
            'titulo' => 'Activo',
            'descripcion' => 'Visible',
            'precio' => 100,
            'estado_producto' => 'nuevo',
            'estado_publicacion' => 'activo',
            'visibilidad' => 'publica',
        ]);
        Producto::query()->create([
            'usuario_id' => $owner->id,
            'tienda_id' => $store->id,
            'categoria_id' => $category->id,
            'titulo' => 'Borrador',
            'descripcion' => 'No visible',
            'precio' => 100,
            'estado_producto' => 'nuevo',
            'estado_publicacion' => 'borrador',
            'visibilidad' => 'publica',
        ]);

        $this->getJson('/api/tiendas/'.$store->id)
            ->assertOk()
            ->assertJsonCount(1, 'productos.data')
            ->assertJsonPath('productos.data.0.titulo', 'Activo');

        Sanctum::actingAs($stranger);
        $this->getJson('/api/tiendas/'.$store->id.'/inventario')
            ->assertUnprocessable();
    }

    private function createStore(Usuario $owner): Tienda
    {
        $store = Tienda::query()->create([
            'owner_id' => $owner->id,
            'tipo' => 'tienda',
            'nombre' => 'Tienda '.$owner->id,
            'slug' => 'tienda-'.$owner->id,
            'estado' => 'activa',
            'estado_verificacion' => 'ninguna',
        ]);
        MiembroTienda::query()->create([
            'tienda_id' => $store->id,
            'usuario_id' => $owner->id,
            'rol' => 'owner',
            'estado' => 'activo',
        ]);

        return $store;
    }

    private function createUser(array $overrides = []): Usuario
    {
        $this->sequence++;

        return Usuario::query()->create(array_merge([
            'nombre' => 'Tienda',
            'apellido' => 'Test',
            'username' => 'tienda-'.$this->sequence,
            'email' => 'tienda-'.$this->sequence.'@example.com',
            'password' => Hash::make('secret'),
            'rol' => 'usuario',
            'estado' => 'activo',
        ], $overrides));
    }
}
