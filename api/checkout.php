<?php
header("Content-Type: application/json; charset=utf-8");
require "config.php";

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    http_response_code(405);
    echo json_encode(["status" => "error", "message" => "Metode tidak diizinkan."]);
    exit;
}

$data = json_decode(file_get_contents("php://input"), true);
if (!is_array($data)) {
    http_response_code(400);
    echo json_encode(["status" => "error", "message" => "Format JSON tidak valid."]);
    exit;
}

$nama   = trim($data["nama"] ?? "");
$noHp   = trim($data["no_hp"] ?? "");
$alamat = trim($data["alamat"] ?? "");
$bayar  = trim($data["metode_bayar"] ?? "Transfer Bank");
$items  = $data["items"] ?? [];

if ($nama === "" || $noHp === "" || $alamat === "" || !is_array($items) || count($items) === 0) {
    http_response_code(400);
    echo json_encode(["status" => "error", "message" => "Data pembeli atau keranjang belum lengkap."]);
    exit;
}

mysqli_begin_transaction($conn);

try {
    $total = 0;
    $validatedItems = [];

    $cekStmt = mysqli_prepare($conn, "SELECT id, nama_produk, harga, stok FROM produk WHERE id = ? FOR UPDATE");
    $kurangiStokStmt = mysqli_prepare($conn, "UPDATE produk SET stok = stok - ? WHERE id = ?");

    foreach ($items as $item) {
        $prodId = (int) ($item["id"] ?? 0);
        $qty    = (int) ($item["qty"] ?? 0);

        if ($prodId <= 0 || $qty <= 0) {
            throw new Exception("Data item keranjang tidak valid.");
        }

        mysqli_stmt_bind_param($cekStmt, "i", $prodId);
        mysqli_stmt_execute($cekStmt);
        $res = mysqli_stmt_get_result($cekStmt);
        $produkDb = mysqli_fetch_assoc($res);

        if (!$produkDb) {
            throw new Exception("Produk dengan ID {$prodId} tidak ditemukan.");
        }

        if ((int) $produkDb["stok"] < $qty) {
            throw new Exception("Stok {$produkDb['nama_produk']} tidak mencukupi (tersisa {$produkDb['stok']}).");
        }

        $hargaSatuan = (int) $produkDb["harga"];
        $subtotal = $hargaSatuan * $qty;
        $total += $subtotal;

        mysqli_stmt_bind_param($kurangiStokStmt, "ii", $qty, $prodId);
        mysqli_stmt_execute($kurangiStokStmt);

        $validatedItems[] = [
            "id"       => $prodId,
            "name"     => $produkDb["nama_produk"],
            "price"    => $hargaSatuan,
            "qty"      => $qty,
            "subtotal" => $subtotal
        ];
    }

    $detailJson = json_encode($validatedItems, JSON_UNESCAPED_UNICODE);
    $insertStmt = mysqli_prepare(
        $conn,
        "INSERT INTO pesanan (nama_pembeli, no_hp, alamat, metode_bayar, total_harga, detail_item) VALUES (?, ?, ?, ?, ?, ?)"
    );
    mysqli_stmt_bind_param($insertStmt, "ssssis", $nama, $noHp, $alamat, $bayar, $total, $detailJson);
    mysqli_stmt_execute($insertStmt);
    $orderId = mysqli_insert_id($conn);

    mysqli_commit($conn);

    echo json_encode([
        "status"   => "success",
        "message"  => "Pesanan #{$orderId} berhasil dibuat! Stok produk telah diperbarui.",
        "order_id" => $orderId,
        "total"    => $total
    ]);
} catch (Exception $e) {
    mysqli_rollback($conn);
    http_response_code(400);
    echo json_encode(["status" => "error", "message" => $e->getMessage()]);
}

