<?php
header("Content-Type: application/json; charset=utf-8");
require "config.php";

if ($_SERVER["REQUEST_METHOD"] !== "GET") {
    http_response_code(405);
    echo json_encode(["status" => "error", "message" => "Metode tidak diizinkan."]);
    exit;
}

$sql = "SELECT id, nama_pembeli, no_hp, alamat, metode_bayar, total_harga, detail_item, tanggal_pesan FROM pesanan ORDER BY id DESC";
$result = mysqli_query($conn, $sql);

if (!$result) {
    http_response_code(500);
    echo json_encode(["status" => "error", "message" => "Gagal mengambil data pesanan."]);
    exit;
}

$orders = [];
while ($row = mysqli_fetch_assoc($result)) {
    $row["id"]          = (int) $row["id"];
    $row["total_harga"] = (int) $row["total_harga"];
    $row["items"]       = json_decode($row["detail_item"], true) ?? [];
    unset($row["detail_item"]);
    $orders[] = $row;
}

echo json_encode(["status" => "success", "data" => $orders]);
