<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Tool extends Model
{
    protected $fillable = [
        'category_id', 'name', 'slug', 'description', 'keywords', 'icon',
        'processing_type', 'is_active', 'is_featured', 'meta_title',
        'meta_description', 'canonical_url', 'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'keywords' => 'array',
            'is_active' => 'boolean',
            'is_featured' => 'boolean',
        ];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(ToolCategory::class, 'category_id');
    }

    public function usageLogs(): HasMany
    {
        return $this->hasMany(ToolUsageLog::class);
    }
}
