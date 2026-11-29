<?php

namespace Tests\Feature;

use App\Models\Categoria;
use App\Models\Producto;
use App\Models\PreferenciaUsuario;
use App\Models\Usuario;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class OfferTransactionTest extends TestCase
{
    use RefreshDatabase;

    private int $sequence = 0;

    public function test_contact_offer_creates_a_chat_visible_to_the_seller(): void
    {
        $seller = $this->createUser();
        $buyer = $this->createUser();
        $category = Categoria::query()->create(['nombre' => 'Nuevo chat']);
        $product = Producto::query()->create([
            'usuario_id' => $seller->id, 'categoria_id' => $category->id, 'titulo' => 'Anuncio',
            'descripcion' => 'Producto', 'precio' => 100, 'estado_producto' => 'nuevo', 'estado_publicacion' => 'activo',
        ]);
        Sanctum::actingAs($buyer);
        $conversation = $this->postJson('/api/ofertas', [
            'producto_id' => $product->id, 'monto' => 90, 'contactar_vendedor' => true,
        ])->assertCreated()->json('data.conversacion_id');

        Sanctum::actingAs($seller);
        $this->getJson('/api/mensajes')->assertOk()->assertJsonPath('data.0.id', $conversation);
        $this->getJson('/api/mensajes/'.$conversation.'/mensajes')
            ->assertOk()->assertJsonPath('data.0.contenido', "Oferta por Anuncio\nMonto: COP 90,00");
    }

    public function test_contact_offer_respects_seller_message_preferences(): void
    {
        $seller = $this->createUser();
        $buyer = $this->createUser();
        $category = Categoria::query()->create(['nombre' => 'Privacidad']);
        $product = Producto::query()->create([
            'usuario_id' => $seller->id, 'categoria_id' => $category->id, 'titulo' => 'Anuncio',
            'descripcion' => 'Producto', 'precio' => 100, 'estado_producto' => 'nuevo', 'estado_publicacion' => 'activo',
        ]);
        PreferenciaUsuario::query()->create([
            'usuario_id' => $seller->id,
            'preferencias' => ['mensajeria' => ['mensajes_desconocidos' => 'nadie']],
        ]);
        Sanctum::actingAs($buyer);
        $this->postJson('/api/ofertas', [
            'producto_id' => $product->id, 'monto' => 90, 'contactar_vendedor' => true,
        ])->assertForbidden()->assertJsonPath('code', 'MESSAGE_REQUEST_REQUIRED');
        $this->assertDatabaseCount('ofertas', 0);
        $this->assertDatabaseCount('conversaciones', 0);
        $this->assertDatabaseCount('mensajes', 0);
    }

    public function test_contact_offer_reuses_product_conversation_and_sends_a_message(): void
    {
        $seller = $this->createUser();
        $buyer = $this->createUser();
        $category = Categoria::query()->create(['nombre' => 'Contacto']);
        $product = Producto::query()->create([
            'usuario_id' => $seller->id, 'categoria_id' => $category->id, 'titulo' => 'Anuncio',
            'descripcion' => 'Producto', 'precio' => 100, 'estado_producto' => 'nuevo', 'estado_publicacion' => 'activo',
        ]);
        Sanctum::actingAs($buyer);
        $conversation = $this->postJson('/api/mensajes/directo', [
            'usuario_id' => $seller->id, 'producto_id' => $product->id,
        ])->assertCreated()->json('data.id');
        $offer = $this->postJson('/api/ofertas', [
            'producto_id' => $product->id, 'monto' => 90.50, 'mensaje' => '¿Está disponible?',
            'contactar_vendedor' => true,
        ])->assertCreated()->assertJsonPath('data.conversacion_id', $conversation)->json('data');
        $this->assertDatabaseCount('conversaciones', 1);
        $this->assertDatabaseHas('mensajes', [
            'conversacion_id' => $conversation, 'autor_id' => $buyer->id,
            'contenido' => "Oferta por Anuncio\nMonto: COP 90,50\nMensaje: ¿Está disponible?",
        ]);
        $this->assertDatabaseHas('ofertas', ['id' => $offer['id'], 'conversacion_id' => $conversation]);
    }

    public function test_contact_flow_and_favorites_work_for_every_system_role(): void
    {
        $seller = $this->createUser();
        $category = Categoria::query()->create(['nombre' => 'Roles']);
        $product = Producto::query()->create([
            'usuario_id' => $seller->id, 'categoria_id' => $category->id, 'titulo' => 'Anuncio',
            'descripcion' => 'Producto', 'precio' => 100, 'estado_producto' => 'nuevo', 'estado_publicacion' => 'activo',
            'visibilidad' => 'publica',
        ]);

        foreach (['usuario', 'owner', 'admin'] as $role) {
            Sanctum::actingAs($this->createUser(['rol' => $role]));
            $this->postJson('/api/ofertas', [
                'producto_id' => $product->id, 'monto' => 90, 'contactar_vendedor' => true,
            ])->assertCreated();
            $this->postJson('/api/guardados', [
                'recurso_tipo' => 'producto', 'recurso_id' => $product->id,
            ])->assertSuccessful();
            $this->getJson('/api/guardados?recurso_tipo=producto')
                ->assertOk()->assertJsonCount(1, 'data');
        }
    }

    public function test_contact_offer_respects_message_restrictions_and_rolls_back(): void
    {
        $seller = $this->createUser();
        $buyer = $this->createUser();
        $category = Categoria::query()->create(['nombre' => 'Bloqueo']);
        $product = Producto::query()->create([
            'usuario_id' => $seller->id, 'categoria_id' => $category->id, 'titulo' => 'Anuncio',
            'descripcion' => 'Producto', 'precio' => 100, 'estado_producto' => 'nuevo', 'estado_publicacion' => 'activo',
        ]);
        DB::table('bloqueos_usuario')->insert([
            'bloqueador_id' => $seller->id, 'bloqueado_id' => $buyer->id, 'tipo' => 'bloqueo',
            'created_at' => now(), 'updated_at' => now(),
        ]);
        Sanctum::actingAs($buyer);
        $this->postJson('/api/ofertas', [
            'producto_id' => $product->id, 'monto' => 90, 'contactar_vendedor' => true,
        ])->assertForbidden()->assertJsonPath('code', 'MESSAGE_BLOCKED');
        $this->assertDatabaseCount('ofertas', 0);
        $this->assertDatabaseCount('conversaciones', 0);
        $this->assertDatabaseCount('mensajes', 0);
    }

    public function test_contact_offer_rolls_back_new_conversation_when_message_limit_is_reached(): void
    {
        $seller = $this->createUser();
        $buyer = $this->createUser();
        $category = Categoria::query()->create(['nombre' => 'Límite']);
        $product = Producto::query()->create([
            'usuario_id' => $seller->id, 'categoria_id' => $category->id, 'titulo' => 'Anuncio',
            'descripcion' => 'Producto', 'precio' => 100, 'estado_producto' => 'nuevo', 'estado_publicacion' => 'activo',
        ]);
        Sanctum::actingAs($buyer);
        $chat = $this->postJson('/api/mensajes/directo', ['usuario_id' => $seller->id])->assertCreated()->json('data.id');
        for ($i = 0; $i < 30; $i++) {
            $this->postJson('/api/mensajes/'.$chat.'/mensajes', ['contenido' => 'Mensaje'])->assertCreated();
        }
        $this->postJson('/api/ofertas', [
            'producto_id' => $product->id, 'monto' => 90, 'contactar_vendedor' => true,
        ])->assertStatus(429)->assertJsonPath('code', 'MESSAGE_RATE_LIMIT');
        $this->assertDatabaseCount('ofertas', 0);
        $this->assertDatabaseCount('conversaciones', 1);
        $this->assertDatabaseCount('mensajes', 30);
    }

    public function test_buyer_cannot_offer_to_self_and_duplicate_active_offer_is_blocked(): void
    {
        $seller = $this->createUser();
        $buyer = $this->createUser();
        $category = Categoria::query()->create(['nombre' => 'Negociación']);
        $product = Producto::query()->create([
            'usuario_id' => $seller->id, 'categoria_id' => $category->id, 'titulo' => 'Anuncio',
            'descripcion' => 'Producto', 'precio' => 100, 'estado_producto' => 'nuevo', 'estado_publicacion' => 'activo',
        ]);

        Sanctum::actingAs($seller);
        $this->postJson('/api/ofertas', ['producto_id' => $product->id, 'monto' => 90])
            ->assertUnprocessable();

        Sanctum::actingAs($buyer);
        $this->postJson('/api/ofertas', ['producto_id' => $product->id, 'monto' => 90])
            ->assertCreated();
        $this->postJson('/api/ofertas', ['producto_id' => $product->id, 'monto' => 80])
            ->assertUnprocessable();
    }

    public function test_seller_accepts_offer_reserves_product_and_completes_operation(): void
    {
        $seller = $this->createUser();
        $buyer = $this->createUser();
        $category = Categoria::query()->create(['nombre' => 'Reserva']);
        $product = Producto::query()->create([
            'usuario_id' => $seller->id, 'categoria_id' => $category->id, 'titulo' => 'Anuncio',
            'descripcion' => 'Producto', 'precio' => 100, 'estado_producto' => 'nuevo', 'estado_publicacion' => 'activo',
        ]);

        Sanctum::actingAs($buyer);
        $offer = $this->postJson('/api/ofertas', ['producto_id' => $product->id, 'monto' => 90])
            ->assertCreated()->json('data');

        Sanctum::actingAs($seller);
        $accepted = $this->patchJson('/api/ofertas/'.$offer['id'].'/decision', ['decision' => 'aceptada'])
            ->assertOk()->json('data');

        $this->assertDatabaseHas('reservas_producto', [
            'producto_id' => $product->id, 'comprador_id' => $buyer->id, 'estado' => 'activa',
        ]);
        $this->assertDatabaseHas('productos', ['id' => $product->id, 'estado_publicacion' => 'reservado']);

        $operation = $accepted['operacion'];
        $this->patchJson('/api/operaciones/'.$operation['id'], ['estado' => 'completada'])
            ->assertOk();
        $this->assertDatabaseHas('operaciones_comerciales', ['id' => $operation['id'], 'estado' => 'completada']);
        $this->assertDatabaseHas('productos', ['id' => $product->id, 'estado_publicacion' => 'vendido']);
    }

    public function test_third_party_cannot_accept_or_complete_operation(): void
    {
        $seller = $this->createUser();
        $buyer = $this->createUser();
        $third = $this->createUser();
        $category = Categoria::query()->create(['nombre' => 'Permisos']);
        $product = Producto::query()->create([
            'usuario_id' => $seller->id, 'categoria_id' => $category->id, 'titulo' => 'Anuncio',
            'descripcion' => 'Producto', 'precio' => 100, 'estado_producto' => 'nuevo', 'estado_publicacion' => 'activo',
        ]);
        Sanctum::actingAs($buyer);
        $offer = $this->postJson('/api/ofertas', ['producto_id' => $product->id, 'monto' => 90])->json('data');

        Sanctum::actingAs($third);
        $this->patchJson('/api/ofertas/'.$offer['id'].'/decision', ['decision' => 'aceptada'])
            ->assertForbidden();
    }

    public function test_inventory_reservation_prevents_negative_stock(): void
    {
        $seller = $this->createUser();
        $buyer = $this->createUser();
        $category = Categoria::query()->create(['nombre' => 'Stock']);
        $product = Producto::query()->create([
            'usuario_id' => $seller->id, 'categoria_id' => $category->id, 'titulo' => 'Unidad',
            'descripcion' => 'Producto', 'precio' => 100, 'estado_producto' => 'nuevo', 'estado_publicacion' => 'activo',
        ]);
        $inventory = $product->inventario()->create([
            'tienda_id' => null, 'stock' => 1, 'stock_reservado' => 1, 'seguimiento_stock' => true,
        ]);
        Sanctum::actingAs($buyer);
        $offer = $this->postJson('/api/ofertas', ['producto_id' => $product->id, 'monto' => 90])->json('data');
        Sanctum::actingAs($seller);
        $this->patchJson('/api/ofertas/'.$offer['id'].'/decision', ['decision' => 'aceptada'])
            ->assertUnprocessable();
    }

    private function createUser(array $overrides = []): Usuario
    {
        $this->sequence++;

        return Usuario::query()->create(array_merge([
            'nombre' => 'Oferta', 'apellido' => 'Test', 'username' => 'oferta-'.$this->sequence,
            'email' => 'oferta-'.$this->sequence.'@example.com', 'password' => Hash::make('secret'),
            'rol' => 'usuario', 'estado' => 'activo',
        ], $overrides));
    }
}
