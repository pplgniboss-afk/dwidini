<?php
$host = "localhost"; // Pada sebagian hosting tetap "localhost", atau sesuai host DB di panel hosting
$user = "username_db_hosting";
$pass = "password_db_hosting";
$db   = "nama_db_hosting";

$conn = mysqli_connect($host, $user, $pass, $db);

if (!$conn) {
    http_response_code(500);
    header("Content-Type: application/json; charset=utf-8");
    echo json_encode([
        "status"  => "error",
        "message" => "Koneksi database gagal: " . mysqli_connect_error()
    ]);
    exit;
}

mysqli_set_charset($conn, "utf8mb4");
