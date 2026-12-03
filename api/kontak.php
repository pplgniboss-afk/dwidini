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
$email  = trim($data["email"] ?? "");
$subjek = trim($data["subjek"] ?? "");
$pesan  = trim($data["pesan"] ?? "");

if ($nama === "" || $email === "" || $subjek === "" || $pesan === "") {
    http_response_code(400);
    echo json_encode(["status" => "error", "message" => "Semua kolom kontak wajib diisi."]);
    exit;
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    http_response_code(400);
    echo json_encode(["status" => "error", "message" => "Format alamat email tidak valid."]);
    exit;
}

$stmt = mysqli_prepare(
    $conn,
    "INSERT INTO pesan_kontak (nama, email, subjek, pesan) VALUES (?, ?, ?, ?)"
);

if (!$stmt) {
    http_response_code(500);
    echo json_encode(["status" => "error", "message" => "Gagal menyiapkan kueri kontak."]);
    exit;
}

mysqli_stmt_bind_param($stmt, "ssss", $nama, $email, $subjek, $pesan);

if (mysqli_stmt_execute($stmt)) {
    echo json_encode([
        "status"  => "success",
        "message" => "Pesan Anda telah terkirim. Tim kami akan segera menghubungi Anda."
    ]);
} else {
    http_response_code(500);
    echo json_encode(["status" => "error", "message" => "Gagal menyimpan pesan kontak."]);
}

mysqli_stmt_close($stmt);
