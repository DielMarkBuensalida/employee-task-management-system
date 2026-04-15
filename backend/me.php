<?php
session_start();
header('Content-Type: application/json');

if (isset($_SESSION['user_id'])) {
    echo json_encode([
        'success' => true, 
        'user_id' => $_SESSION['user_id'], 
        'role' => $_SESSION['role'] ?? 'employee'
    ]);
} else {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'Not logged in']);
}
?>