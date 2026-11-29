<?php

namespace App\Observers;

use App\Models\Producto;
use App\Services\HomeFeaturedProductsCache;
use Illuminate\Contracts\Events\ShouldHandleEventsAfterCommit;

class ProductoObserver implements ShouldHandleEventsAfterCommit
{
    public function __construct(private HomeFeaturedProductsCache $cache) {}

    public function created(Producto $producto): void
    {
        if ($this->isPublic($producto)) {
            $this->publishChange($producto, 'created');
        }
    }

    public function updated(Producto $producto): void
    {
        if ($this->isPublic($producto) || $this->wasPublic($producto)) {
            $this->publishChange($producto, 'updated');
        }
    }

    public function deleted(Producto $producto): void
    {
        if ($this->isPublic($producto)) {
            $this->publishChange($producto, 'deleted');
        }
    }

    private function publishChange(Producto $producto, string $change): void
    {
        $this->cache->publishAfterCommit((int) $producto->getKey(), $change);
    }

    private function isPublic(Producto $producto): bool
    {
        return $producto->visibilidad === 'publica'
            && $producto->estado_publicacion === 'activo';
    }

    private function wasPublic(Producto $producto): bool
    {
        $previous = $producto->getPrevious();

        return ($previous['visibilidad'] ?? $producto->visibilidad) === 'publica'
            && ($previous['estado_publicacion'] ?? $producto->estado_publicacion) === 'activo';
    }
}
