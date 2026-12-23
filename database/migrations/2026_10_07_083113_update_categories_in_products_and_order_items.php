<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->string('category', 100)->default('Alat Tulis Kantor')->change();
        });

        Schema::table('order_items', function (Blueprint $table) {
            $table->string('category', 100)->default('Alat Tulis Kantor')->change();
        });

        // Migrate existing category names to the official 15 categories
        DB::table('products')->where('category', 'ATK')->update(['category' => 'Alat Tulis Kantor']);
        DB::table('products')->where('category', 'Furniture')->update(['category' => 'Rumah Tangga']);
        DB::table('products')->where('category', 'Buku')->update(['category' => 'Banpem Sarana Keterampilan Menulis']);

        DB::table('order_items')->where('category', 'ATK')->update(['category' => 'Alat Tulis Kantor']);
        DB::table('order_items')->where('category', 'Furniture')->update(['category' => 'Rumah Tangga']);
        DB::table('order_items')->where('category', 'Buku')->update(['category' => 'Banpem Sarana Keterampilan Menulis']);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->string('category', 50)->default('ATK')->change();
        });

        Schema::table('order_items', function (Blueprint $table) {
            $table->string('category', 50)->default('ATK')->change();
        });
    }
};
