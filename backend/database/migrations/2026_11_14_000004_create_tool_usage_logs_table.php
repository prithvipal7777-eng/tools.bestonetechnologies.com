<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('tool_usage_logs', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('tool_id')->nullable()->constrained('tools')->nullOnDelete();
            $table->string('event_type', 40);
            $table->char('country_code', 2)->nullable();
            $table->string('device_category', 20)->nullable();
            $table->char('session_hash', 64)->nullable();
            $table->timestamp('occurred_at')->useCurrent();
            $table->index(['tool_id', 'occurred_at']);
            $table->index('occurred_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tool_usage_logs');
    }
};
