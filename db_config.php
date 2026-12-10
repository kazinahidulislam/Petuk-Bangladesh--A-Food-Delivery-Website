<?php
// db_config.php
// Database connection settings

$DB_HOST = 'localhost';
$DB_USER = 'root';
$DB_PASS = ''; // যদি পাসওয়ার্ড সেট করো তাহলে এটা বদলাবে
$DB_NAME = 'petuk_bangladesh';

// Create connection
$conn = new mysqli($DB_HOST, $DB_USER, $DB_PASS, $DB_NAME);

// Check connection
if ($conn->connect_error) {
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode([
        'success' => false,
        'message' => 'Database connection failed: ' . $conn->connect_error
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

// Ensure UTF-8 (Bangla ok)
$conn->set_charset('utf8mb4');
?>
