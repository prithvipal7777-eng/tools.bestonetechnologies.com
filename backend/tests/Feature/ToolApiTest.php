<?php

namespace Tests\Feature;

use App\Models\SiteSetting;
use App\Models\Tool;
use App\Models\ToolCategory;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class ToolApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_seeded_tool_metadata_is_available_publicly(): void
    {
        $this->seed();

        $this->getJson('/api/v1/tools')
            ->assertOk()
            ->assertJsonCount(10, 'data')
            ->assertJsonPath('data.0.processing_type', 'browser');
    }

    public function test_usage_events_store_only_allowlisted_metadata(): void
    {
        $category = ToolCategory::query()->create([
            'name' => 'JSON Tools',
            'slug' => 'json-tools',
        ]);
        Tool::query()->create([
            'category_id' => $category->id,
            'name' => 'JSON Formatter',
            'slug' => 'json-formatter',
            'description' => 'Format JSON locally.',
        ]);

        $this->postJson('/api/v1/analytics/usage', [
            'tool_slug' => 'json-formatter',
            'event_type' => 'action_completed',
            'device_category' => 'desktop',
            'session_id' => 'opaque-session-id',
            'input' => '{"private":"value"}',
        ])->assertStatus(202);

        $this->assertDatabaseHas('tool_usage_logs', [
            'event_type' => 'action_completed',
            'session_hash' => hash('sha256', 'opaque-session-id'),
        ]);
        $this->assertFalse(Schema::hasColumn('tool_usage_logs', 'input'));
    }

    public function test_admin_settings_accept_boolean_values_and_expose_typed_results(): void
    {
        User::query()->create([
            'name' => 'Test Admin',
            'email' => 'admin@example.test',
            'password' => Hash::make('a-long-test-password'),
            'role' => 'admin',
        ]);

        $login = $this->postJson('/api/v1/admin/login', [
            'email' => 'admin@example.test',
            'password' => 'a-long-test-password',
        ])->assertOk();

        $this->withToken($login->json('data.token'))
            ->putJson('/api/v1/admin/settings', [
                'settings' => [
                    'site_name' => 'BestOne',
                    'contact_url' => 'https://example.com/contact',
                    'analytics_enabled' => false,
                    'analytics_measurement_id' => null,
                ],
            ])
            ->assertOk();

        $this->getJson('/api/v1/site/settings')
            ->assertOk()
            ->assertJsonPath('data.analytics_enabled', false)
            ->assertJsonPath('data.site_name', 'BestOne');

        $this->assertDatabaseHas('site_settings', [
            'key' => 'analytics_enabled',
            'value' => json_encode(['value' => false]),
        ]);

        SiteSetting::query()->updateOrCreate(
            ['key' => 'analytics_enabled'],
            ['value' => ['value' => 'false']],
        );

        $this->getJson('/api/v1/site/settings')
            ->assertOk()
            ->assertJsonPath('data.analytics_enabled', false);
    }

    public function test_admin_routes_require_authorized_admin_tokens(): void
    {
        $this->getJson('/api/v1/admin/dashboard')->assertUnauthorized();

        $admin = User::query()->create([
            'name' => 'Test Admin',
            'email' => 'admin@example.test',
            'password' => Hash::make('a-long-test-password'),
            'role' => 'admin',
        ]);

        $login = $this->postJson('/api/v1/admin/login', [
            'email' => 'admin@example.test',
            'password' => 'a-long-test-password',
        ])->assertOk();

        $this->withToken($login->json('data.token'))
            ->getJson('/api/v1/admin/dashboard')
            ->assertOk()
            ->assertJsonPath('data.tool_count', 0);

        $this->assertDatabaseHas('users', ['id' => $admin->id, 'role' => 'admin']);
    }
}
