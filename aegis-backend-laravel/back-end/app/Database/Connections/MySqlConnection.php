<?php

namespace App\Database\Connections;

use Illuminate\Database\MySqlConnection as IlluminateMySqlConnection;

class MySqlConnection extends IlluminateMySqlConnection
{
    public function threadCount(): ?int
    {
        $status = $this->selectOne("SHOW GLOBAL STATUS LIKE 'Threads_connected'");

        return $status === null ? null : (int) $status->Value;
    }
}
