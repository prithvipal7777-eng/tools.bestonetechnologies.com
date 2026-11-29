<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SiteSetting;
use App\Models\Tool;
use App\Models\ToolCategory;
use App\Models\ToolUsageLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class PublicController extends Controller
{
    public function tools(): JsonResponse
    {
        $tools = Tool::query()
            ->where('is_active', true)
            ->with('category:id,name,slug')
            ->orderByDesc('is_featured')
            ->orderBy('sort_order')
            ->get();

        return response()->json(['data' => $tools]);
    }

    public function tool(string $slug): JsonResponse
    {
        $tool = Tool::query()
            ->where('slug', $slug)
            ->where('is_active', true)
            ->with('category:id,name,slug')
            ->firstOrFail();

        return response()->json(['data' => $tool]);
    }

    public function categories(): JsonResponse
    {
        return response()->json([
            'data' => ToolCategory::query()->where('is_active', true)->orderBy('sort_order')->get(),
        ]);
    }

    public function settings(): JsonResponse
    {
        $allowedKeys = ['site_name', 'contact_url', 'analytics_enabled', 'analytics_measurement_id'];
        $settings = SiteSetting::query()
            ->whereIn('key', $allowedKeys)
            ->get(['key', 'value'])
            ->mapWithKeys(fn (SiteSetting $setting): array => [
                $setting->key => $this->normalizeSettingValue($setting->key, is_array($setting->value) ? ($setting->value['value'] ?? null) : $setting->value),
            ]);

        return response()->json([
            'data' => $settings,
        ]);
    }

    private function normalizeSettingValue(string $key, mixed $value): mixed
    {
        if ($key !== 'analytics_enabled') {
            return $value;
        }

        if (is_bool($value)) {
            return $value;
        }

        if (is_string($value)) {
            $normalized = strtolower(trim($value));
            if ($normalized === 'true') {
                return true;
            }
            if ($normalized === 'false') {
                return false;
            }
        }

        if ($value === '1' || $value === 1) {
            return true;
        }

        if ($value === '0' || $value === 0) {
            return false;
        }

        return false;
    }

    public function recordUsage(Request $request): JsonResponse
    {
        $validated = Validator::make($request->all(), [
            'tool_slug' => ['required', 'string', 'exists:tools,slug'],
            'event_type' => ['required', 'in:opened,action_completed'],
            'country_code' => ['nullable', 'regex:/^[A-Z]{2}$/'],
            'device_category' => ['nullable', 'in:desktop,tablet,mobile'],
            'session_id' => ['nullable', 'string', 'max:128'],
        ])->validate();

        $tool = Tool::query()->where('slug', $validated['tool_slug'])->where('is_active', true)->first();
        if (!$tool) {
            return response()->json(['message' => 'Tool not found.'], 404);
        }

        ToolUsageLog::query()->create([
            'tool_id' => $tool->id,
            'event_type' => $validated['event_type'],
            'country_code' => $validated['country_code'] ?? null,
            'device_category' => $validated['device_category'] ?? null,
            'session_hash' => isset($validated['session_id']) ? hash('sha256', $validated['session_id']) : null,
            'occurred_at' => now(),
        ]);

        return response()->json(['message' => 'Usage recorded.'], 202);
    }
}
