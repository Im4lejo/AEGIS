<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductoResource;
use App\Models\Producto;
use App\Services\HomeFeaturedProductsCache;

class InicioController extends Controller
{
    public function __invoke(HomeFeaturedProductsCache $cache)
    {
        $productos = $cache->remember(fn () => Producto::query()
            ->select([
                'id',
                'usuario_id',
                'categoria_id',
                'titulo',
                'descripcion',
                'precio',
                'estado_producto',
                'ciudad',
                'ciudad_aprox',
                'atributos',
                'politicas',
                'entrega_aprox',
                'metodo_entrega',
                'permite_encuentro',
                'fecha_disponibilidad',
                'estado_publicacion',
                'fecha_publicacion',
                'tienda_id',
                'visibilidad',
            ])
            ->activo()
            ->where('visibilidad', 'publica')
            ->vendedorConReputacionMinima(4.5)
            ->with([
                'categoria:id,nombre,descripcion',
                'vendedor:id,nombre,apellido,username,foto_perfil_url as foto_perfil,reputacion',
                'imagenes:id,producto_id,imagen,principal',
            ])
            ->latest('fecha_publicacion')
            ->limit(8)
            ->get());

        return ProductoResource::collection($productos);
    }
}
