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

$productId = (int) ($data["product_id"] ?? 0);
$skorBaru  = (int) ($data["rating"] ?? 0);

if ($productId <= 0 || $skorBaru < 1 || $skorBaru > 5) {
    http_response_code(400);
    echo json_encode(["status" => "error", "message" => "Pilih rating antara 1 sampai 5 bintang."]);
    exit;
}

mysqli_begin_transaction($conn);

try {
    $stmt = mysqli_prepare($conn, "SELECT rating, jumlah_ulasan FROM produk WHERE id = ? FOR UPDATE");
    mysqli_stmt_bind_param($stmt, "i", $productId);
    mysqli_stmt_execute($stmt);
    $res = mysqli_stmt_get_result($stmt);
    $row = mysqli_fetch_assoc($res);

    if (!$row) {
        throw new Exception("Produk tidak ditemukan.");
    }

    $ratingLama = (float) $row["rating"];
    $ulasanLama = (int) $row["jumlah_ulasan"];
    $ulasanBaru = $ulasanLama + 1;
    $ratingBaru = round((($ratingLama * $ulasanLama) + $skorBaru) / $ulasanBaru, 1);

    $upd = mysqli_prepare($conn, "UPDATE produk SET rating = ?, jumlah_ulasan = ? WHERE id = ?");
    mysqli_stmt_bind_param($upd, "dii", $ratingBaru, $ulasanBaru, $productId);
    mysqli_stmt_execute($upd);

    mysqli_commit($conn);

    echo json_encode([
        "status"        => "success",
        "message"       => "Terima kasih! Rating {$skorBaru} bintang berhasil disimpan.",
        "rating"        => $ratingBaru,
        "jumlah_ulasan" => $ulasanBaru
    ]);
} catch (Exception $e) {
    mysqli_rollback($conn);
    http_response_code(400);
    echo json_encode(["status" => "error", "message" => $e->getMessage()]);
}
