<?php

namespace App\Console\Commands;

use App\Models\ToolUsageLog;
use Illuminate\Console\Command;

class PruneUsageLogs extends Command
{
    protected $signature = 'app:prune-usage';

    protected $description = 'Delete privacy-aware usage events older than 365 days';

    public function handle(): int
    {
        $deleted = ToolUsageLog::query()
            ->where('occurred_at', '<', now()->subDays(365))
            ->delete();

        $this->info("Deleted {$deleted} expired usage events.");

        return self::SUCCESS;
    }
}
