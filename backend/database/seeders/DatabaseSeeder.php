<?php

namespace Database\Seeders;

use App\Models\Tool;
use App\Models\ToolCategory;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $categoryNames = [
            'JSON Tools', 'Developer Tools', 'Encoders & Decoders',
            'SQL & Database', 'Date & Time', 'Text Utilities', 'Security Utilities',
        ];
        $categories = [];

        foreach ($categoryNames as $index => $name) {
            $category = ToolCategory::query()->updateOrCreate(
                ['slug' => Str::slug($name)],
                ['name' => $name, 'is_active' => true, 'sort_order' => $index],
            );
            $categories[$name] = $category->id;
        }

        $tools = [
            ['JSON Formatter & Validator', 'json-formatter', 'Format, validate, and minify JSON in seconds.', 'JSON Tools', '{ }', 'json,pretty print,beautify,minify,validate'],
            ['JWT Decoder', 'jwt-decoder', 'Inspect a JWT header and payload without sending it anywhere.', 'Security Utilities', 'JWT', 'jwt,token,claims,base64url,security'],
            ['Base64 Encoder / Decoder', 'base64-encoder-decoder', 'Encode plain text to Base64 or decode Base64 as UTF-8.', 'Encoders & Decoders', '64', 'base64,encode,decode,utf-8,text'],
            ['URL Encoder / Decoder', 'url-encoder-decoder', 'Encode and decode complete URLs or individual components.', 'Encoders & Decoders', '%', 'url,percent encoding,uri,query string,encode'],
            ['SQL Formatter', 'sql-formatter', 'Format or compact SQL for easier review.', 'SQL & Database', 'SQL', 'sql,format,mysql,postgresql,database,query'],
            ['XML Formatter & Validator', 'xml-formatter', 'Format, validate, and minify XML safely in your browser.', 'Developer Tools', '</>', 'xml,format,pretty print,validate,minify'],
            ['Unix Timestamp Converter', 'unix-timestamp-converter', 'Convert Unix seconds or milliseconds to readable dates.', 'Date & Time', 'UTC', 'unix timestamp,epoch,date,utc,milliseconds'],
            ['UUID v4 Generator', 'uuid-generator', 'Generate random UUID v4 identifiers, one or in bulk.', 'Developer Tools', 'ID', 'uuid,guid,v4,random identifier,generate'],
            ['Secure Password Generator', 'password-generator', 'Create strong random passwords with customizable character sets.', 'Security Utilities', '•••', 'password,secure,random,generator,strength'],
            ['Text Diff Checker', 'text-diff-checker', 'Compare two pieces of text and highlight additions and deletions.', 'Text Utilities', '±', 'diff,compare text,line diff,text comparison'],
        ];

        foreach ($tools as $index => [$name, $slug, $description, $category, $icon, $keywords]) {
            Tool::query()->updateOrCreate(
                ['slug' => $slug],
                [
                    'category_id' => $categories[$category],
                    'name' => $name,
                    'description' => $description,
                    'keywords' => explode(',', $keywords),
                    'icon' => $icon,
                    'processing_type' => 'browser',
                    'is_active' => true,
                    'is_featured' => $index < 6,
                    'meta_title' => $name.' | BestOne Developer Tools',
                    'meta_description' => $description.' Free, fast, and processed locally in your browser.',
                    'canonical_url' => 'https://tools.bestonetechnologies.com/'.$slug,
                    'sort_order' => $index,
                ],
            );
        }
    }
}
