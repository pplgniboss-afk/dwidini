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
    echo json_encode(["status" => "error", "message" => "Format data tidak valid."]);
    exit;
}

$nama      = trim($data["nama_produk"] ?? "");
$kategori  = trim($data["kategori"] ?? "Aksesori");
$deskripsi = trim($data["deskripsi"] ?? "");
$harga     = (int) ($data["harga"] ?? 0);
$stok      = (int) ($data["stok"] ?? 10);
$rating    = (float) ($data["rating"] ?? 4.5);
$gambar    = trim($data["gambar"] ?? "");

if ($nama === "" || $kategori === "" || $deskripsi === "" || $harga <= 0 || $stok < 0) {
    http_response_code(400);
    echo json_encode(["status" => "error", "message" => "Lengkapi nama, kategori, deskripsi, harga, dan stok."]);
    exit;
}

if ($rating < 1 || $rating > 5) {
    $rating = 4.5;
}
$rating = round($rating, 1);
$ulasanAwal = 1;

if ($gambar === "") {
    $label = urlencode($nama);
    $gambar = "https://via.placeholder.com/400x260/1e293b/ffffff?text=" . $label;
}

$stmt = mysqli_prepare(
    $conn,
    "INSERT INTO produk (nama_produk, kategori, deskripsi, harga, stok, rating, jumlah_ulasan, gambar) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
);

if (!$stmt) {
    http_response_code(500);
    echo json_encode(["status" => "error", "message" => "Gagal menyiapkan kueri produk."]);
    exit;
}

mysqli_stmt_bind_param($stmt, "sssiidis", $nama, $kategori, $deskripsi, $harga, $stok, $rating, $ulasanAwal, $gambar);

if (mysqli_stmt_execute($stmt)) {
    echo json_encode([
        "status"  => "success",
        "message" => "Produk baru berhasil ditambahkan.",
        "id"      => mysqli_insert_id($conn)
    ]);
} else {
    http_response_code(500);
    echo json_encode(["status" => "error", "message" => "Gagal menyimpan produk ke database."]);
}

mysqli_stmt_close($stmt);
