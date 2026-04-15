<?php
if (isset($_SERVER['HTTP_ORIGIN'])) {
    header("Access-Control-Allow-Origin: {$_SERVER['HTTP_ORIGIN']}");
    header('Access-Control-Allow-Credentials: true');
    header('Access-Control-Max-Age: 86400');
}
if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    if (isset($_SERVER['HTTP_ACCESS_CONTROL_REQUEST_METHOD']))
        header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
    if (isset($_SERVER['HTTP_ACCESS_CONTROL_REQUEST_HEADERS']))
        header("Access-Control-Allow-Headers: {$_SERVER['HTTP_ACCESS_CONTROL_REQUEST_HEADERS']}");
    exit(0);
}

require __DIR__ . '/db.php';
header('Content-Type: application/json');

$data = json_decode(file_get_contents("php://input"), true) ?? [];

// 1. Honeypot Check: Reject if 'website' field is filled (bots often fill all fields)
if (!empty($data['website'])) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Spam detected.']);
    exit;
}

// 2. Rate Limiting: Allow 1 attempt per minute per IP
$ip = $_SERVER['REMOTE_ADDR'];
$lockFile = sys_get_temp_dir() . '/register_lock_' . md5($ip);
if (file_exists($lockFile) && (time() - filemtime($lockFile)) < 60) {
    http_response_code(429);
    echo json_encode(['success' => false, 'message' => 'Too many attempts. Please wait a minute.']);
    exit;
}
touch($lockFile); // Record this attempt

// Basic validation
$firstName = $data['first_name'] ?? '';
$lastName = $data['last_name'] ?? '';
$email = $data['email'] ?? '';
$password = $data['password'] ?? '';

if (empty($firstName) || empty($lastName) || empty($email) || empty($password)) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Please fill in all fields.']);
    exit;
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Invalid email format.']);
    exit;
}

try {
    // Check if user already exists
    $stmt = $pdo->prepare("SELECT id FROM users WHERE username = ?");
    $stmt->execute([$email]);
    if ($stmt->fetch()) {
        http_response_code(409); // Conflict
        echo json_encode(['success' => false, 'message' => 'An account with this email already exists.']);
        exit;
    }

    $pdo->beginTransaction();

    // 1. Create a User Login for the employee, using their email as the username
    $hashedPassword = password_hash($password, PASSWORD_DEFAULT);
    $stmt = $pdo->prepare("INSERT INTO users (username, email, password, role) VALUES (?, ?, ?, 'employee')");
    $stmt->execute([$email, $email, $hashedPassword]);
    $userId = $pdo->lastInsertId();

    // 2. Create Employee Record
    $stmt = $pdo->prepare("INSERT INTO employees (user_id, first_name, last_name) VALUES (?, ?, ?)");
    $stmt->execute([$userId, $firstName, $lastName]);

    $pdo->commit();

    // Log the registration action for audit purposes
    $action = "User registered via public form: " . $email;
    $logStmt = $pdo->prepare("INSERT INTO activity_logs (user_id, action) VALUES (?, ?)");
    $logStmt->execute([$userId, $action]);

    // Automatically log the user in after successful registration
    session_start();
    $_SESSION['user_id'] = $userId;
    $_SESSION['role'] = 'employee';

    // Return the role so the frontend can redirect to the correct dashboard
    echo json_encode(['success' => true, 'role' => 'employee']);
} catch (Exception $e) {
    $pdo->rollBack();
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => $e->getMessage()]);
}
?>