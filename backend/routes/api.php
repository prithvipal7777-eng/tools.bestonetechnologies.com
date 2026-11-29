<?php

use App\Http\Controllers\Api\AdminController;
use App\Http\Controllers\Api\PublicController;
use Illuminate\Support\Facades\Route;

Route::get('/tools', [PublicController::class, 'tools']);
Route::get('/tools/{slug}', [PublicController::class, 'tool']);
Route::get('/categories', [PublicController::class, 'categories']);
Route::get('/site/settings', [PublicController::class, 'settings']);
Route::post('/analytics/usage', [PublicController::class, 'recordUsage'])->middleware('throttle:60,1');

Route::post('/admin/login', [AdminController::class, 'login'])->middleware('throttle:10,1');
Route::middleware(['auth:sanctum', 'admin'])->prefix('/admin')->group(function (): void {
    Route::post('/logout', [AdminController::class, 'logout']);
    Route::get('/dashboard', [AdminController::class, 'dashboard']);
    Route::get('/tools', [AdminController::class, 'tools']);
    Route::post('/tools', [AdminController::class, 'createTool']);
    Route::put('/tools/{tool}', [AdminController::class, 'updateTool']);
    Route::delete('/tools/{tool}', [AdminController::class, 'disableTool']);
    Route::get('/categories', [AdminController::class, 'categories']);
    Route::post('/categories', [AdminController::class, 'createCategory']);
    Route::put('/categories/{category}', [AdminController::class, 'updateCategory']);
    Route::get('/usage', [AdminController::class, 'usage']);
    Route::put('/settings', [AdminController::class, 'updateSettings']);
});
