<?php

namespace App\Events;

class PublicProductChanged
{
    public function __construct(
        public readonly int $productId,
        public readonly string $change,
    ) {}
}
