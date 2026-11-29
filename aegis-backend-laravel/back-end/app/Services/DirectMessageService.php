<?php

namespace App\Services;

use App\Models\Conversacion;
use App\Models\Mensaje;
use App\Models\ParticipanteConversacion;
use App\Models\PreferenciaUsuario;
use App\Models\Producto;
use App\Models\Usuario;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Support\Facades\DB;

class DirectMessageService
{
    public function open(Usuario $sender, Usuario $other, ?Producto $product): Conversacion
    {
        if ($this->isBlocked($sender->id, $other->id)) {
            $this->fail('No puedes iniciar una conversación con esta cuenta.', 'MESSAGE_BLOCKED', 403);
        }

        $preferences = PreferenciaUsuario::query()->where('usuario_id', $other->id)->first()?->preferencias;
        $policy = is_array($preferences) ? data_get($preferences, 'mensajeria.mensajes_desconocidos', 'todos') : 'todos';
        $following = DB::table('seguimientos')
            ->where('seguidor_id', $sender->id)
            ->where('seguido_id', $other->id)
            ->where('estado', 'aceptado')
            ->exists();
        if ($policy === 'nadie' || ($policy === 'solicitud' && ! $following && ! $product)) {
            $this->fail('Esta cuenta restringió mensajes de usuarios desconocidos.', 'MESSAGE_REQUEST_REQUIRED', 403);
        }

        $ids = collect([$sender->id, $other->id])->sort()->values()->all();
        $key = 'direct:'.$ids[0].':'.$ids[1].':'.($product?->id ?? 0);
        $conversation = Conversacion::query()->where('contexto_clave', $key)->first();
        if (! $conversation) {
            $conversation = DB::transaction(function () use ($key, $product, $sender, $other) {
                $conversation = Conversacion::query()->create([
                    'tipo' => 'directa',
                    'titulo' => null,
                    'producto_id' => $product?->id,
                    'contexto_clave' => $key,
                    'estado' => 'activa',
                ]);
                foreach ([$sender->id, $other->id] as $userId) {
                    ParticipanteConversacion::query()->create([
                        'conversacion_id' => $conversation->id,
                        'usuario_id' => $userId,
                        'rol' => 'miembro',
                        'estado' => 'activo',
                        'notificar' => true,
                    ]);
                }

                return $conversation;
            });
        }

        $conversation->participantes()->where('usuario_id', $sender->id)
            ->update(['oculto_en' => null, 'estado' => 'activo']);

        return $conversation;
    }

    public function assertCanSend(Conversacion $conversation, Usuario $user): void
    {
        $participant = $conversation->participantes()->where('usuario_id', $user->id)->first();
        if (! $participant || $participant->estado !== 'activo') {
            $this->fail('Sin acceso.', 'FORBIDDEN_RESOURCE', 403);
        }
        if ($conversation->estado !== 'activa') {
            $this->fail('Conversación cerrada.', 'CONVERSATION_CLOSED', 403);
        }
        if (Mensaje::query()->where('autor_id', $user->id)->where('fecha_envio', '>=', now()->subMinute())->count() >= 30) {
            $this->fail('Límite temporal de mensajes alcanzado.', 'MESSAGE_RATE_LIMIT', 429);
        }
    }

    public function record(Conversacion $conversation, Usuario $user, string $content, ?int $replyId = null): Mensaje
    {
        $message = Mensaje::query()->create([
            'conversacion_id' => $conversation->id,
            'autor_id' => $user->id,
            'respondido_a_id' => $replyId,
            'contenido' => trim($content),
            'estado' => 'activo',
            'fecha_envio' => now(),
        ]);
        $conversation->update(['ultimo_mensaje_en' => now()]);

        return $message;
    }

    public function isBlocked(int $userId, int $otherId): bool
    {
        return DB::table('bloqueos_usuario')
            ->where('tipo', 'bloqueo')
            ->where(function ($query) use ($userId, $otherId): void {
                $query->where(function ($sub) use ($userId, $otherId): void {
                    $sub->where('bloqueador_id', $userId)->where('bloqueado_id', $otherId);
                })->orWhere(function ($sub) use ($userId, $otherId): void {
                    $sub->where('bloqueador_id', $otherId)->where('bloqueado_id', $userId);
                });
            })->exists();
    }

    private function fail(string $message, string $code, int $status): never
    {
        throw new HttpResponseException(response()->json(compact('message', 'code'), $status));
    }
}
