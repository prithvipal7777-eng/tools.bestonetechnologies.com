<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SiteSetting;
use App\Models\Tool;
use App\Models\ToolCategory;
use App\Models\ToolUsageLog;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class AdminController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'email', 'max:255'],
            'password' => ['required', 'string', 'max:255'],
        ]);

        $user = User::query()->where('email', $credentials['email'])->first();
        if (!$user || $user->role !== 'admin' || !Hash::check($credentials['password'], $user->password)) {
            return response()->json(['message' => 'The supplied credentials are invalid.'], 422);
        }

        $token = $user->createToken('admin-dashboard')->plainTextToken;

        return response()->json([
            'data' => [
                'token' => $token,
                'user' => ['name' => $user->name, 'email' => $user->email],
            ],
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json(['message' => 'Signed out.']);
    }

    public function dashboard(): JsonResponse
    {
        $since = now()->subDays(30);

        return response()->json([
            'data' => [
                'tool_count' => Tool::query()->count(),
                'active_tool_count' => Tool::query()->where('is_active', true)->count(),
                'category_count' => ToolCategory::query()->count(),
                'events_30_days' => ToolUsageLog::query()->where('occurred_at', '>=', $since)->count(),
                'popular_tools' => ToolUsageLog::query()
                    ->selectRaw('tool_id, count(*) as event_count')
                    ->with('tool:id,name,slug')
                    ->where('occurred_at', '>=', $since)
                    ->groupBy('tool_id')
                    ->orderByDesc('event_count')
                    ->limit(10)
                    ->get(),
            ],
        ]);
    }

    public function tools(): JsonResponse
    {
        return response()->json([
            'data' => Tool::query()->with('category:id,name')->orderBy('sort_order')->orderBy('name')->get(),
            'categories' => ToolCategory::query()->orderBy('sort_order')->get(['id', 'name']),
        ]);
    }

    public function createTool(Request $request): JsonResponse
    {
        $tool = Tool::query()->create($this->validateTool($request));

        return response()->json(['data' => $tool->load('category:id,name')], 201);
    }

    public function updateTool(Request $request, Tool $tool): JsonResponse
    {
        $tool->update($this->validateTool($request, $tool));

        return response()->json(['data' => $tool->fresh()->load('category:id,name')]);
    }

    public function disableTool(Tool $tool): JsonResponse
    {
        $tool->update(['is_active' => false]);

        return response()->json(['message' => 'Tool deactivated.']);
    }

    public function categories(): JsonResponse
    {
        return response()->json(['data' => ToolCategory::query()->withCount('tools')->orderBy('sort_order')->get()]);
    }

    public function createCategory(Request $request): JsonResponse
    {
        $category = ToolCategory::query()->create($this->validateCategory($request));

        return response()->json(['data' => $category], 201);
    }

    public function updateCategory(Request $request, ToolCategory $category): JsonResponse
    {
        $category->update($this->validateCategory($request, $category));

        return response()->json(['data' => $category->fresh()]);
    }

    public function usage(Request $request): JsonResponse
    {
        $days = (int) $request->query('days', 30);
        abort_if($days < 1 || $days > 365, 422, 'The days filter must be between 1 and 365.');

        $events = ToolUsageLog::query()
            ->with('tool:id,name,slug')
            ->where('occurred_at', '>=', now()->subDays($days))
            ->latest('occurred_at')
            ->limit(1000)
            ->get(['id', 'tool_id', 'event_type', 'country_code', 'device_category', 'occurred_at']);

        return response()->json(['data' => $events]);
    }

    public function updateSettings(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'settings' => ['required', 'array:site_name,contact_url,analytics_enabled,analytics_measurement_id'],
            'settings.site_name' => ['nullable', 'string', 'max:5000'],
            'settings.contact_url' => ['nullable', 'string', 'max:5000'],
            'settings.analytics_enabled' => [
                'nullable',
                function (string $attribute, mixed $value, \Closure $fail): void {
                    if (!is_bool($value) && !in_array($value, ['true', 'false', '1', '0', 1, 0], true)) {
                        $fail('The analytics enabled setting must be a boolean value.');
                    }
                },
            ],
            'settings.analytics_measurement_id' => ['nullable', 'string', 'max:5000'],
        ]);

        foreach ($validated['settings'] as $key => $value) {
            $normalizedValue = $this->normalizeSettingValue($key, $value);
            SiteSetting::query()->updateOrCreate(['key' => $key], ['value' => ['value' => $normalizedValue]]);
        }

        return response()->json(['message' => 'Settings updated.']);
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

    private function validateTool(Request $request, ?Tool $tool = null): array
    {
        return $request->validate([
            'category_id' => ['nullable', 'integer', 'exists:tool_categories,id'],
            'name' => ['required', 'string', 'max:120'],
            'slug' => ['required', 'alpha_dash', 'max:120', Rule::unique('tools', 'slug')->ignore($tool?->id)],
            'description' => ['required', 'string', 'max:500'],
            'keywords' => ['nullable', 'array', 'max:30'],
            'keywords.*' => ['string', 'max:60'],
            'icon' => ['nullable', 'string', 'max:20'],
            'processing_type' => ['required', 'in:browser,server'],
            'is_active' => ['required', 'boolean'],
            'is_featured' => ['required', 'boolean'],
            'meta_title' => ['nullable', 'string', 'max:255'],
            'meta_description' => ['nullable', 'string', 'max:320'],
            'canonical_url' => ['nullable', 'url', 'max:2048'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:10000'],
        ]);
    }

    private function validateCategory(Request $request, ?ToolCategory $category = null): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'slug' => ['required', 'alpha_dash', 'max:120', Rule::unique('tool_categories', 'slug')->ignore($category?->id)],
            'description' => ['nullable', 'string', 'max:500'],
            'is_active' => ['required', 'boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:10000'],
        ]);
    }
}
