<?php
/* Exercise the real WordPress REST router against the dedicated local CI database. */
if (PHP_SAPI !== 'cli' || !in_array($argv[1] ?? '', array('install', 'test'), true)) {
    exit(1);
}
$wp_dir = realpath((string) getenv('QUOTE_TEST_WP_DIR'));
$port = (string) getenv('QUOTE_TEST_DB_PORT');
if (!$wp_dir || !ctype_digit($port) || !is_file($wp_dir . '/wp-settings.php')) {
    fwrite(STDERR, "Set QUOTE_TEST_WP_DIR and the disposable local QUOTE_TEST_DB_PORT.\n");
    exit(1);
}
define('ABSPATH', $wp_dir . '/');
define('DB_NAME', 'quote_tests');
define('DB_USER', 'quote_fixture');
define('DB_PASSWORD', 'quote_ci_only');
define('DB_HOST', '127.0.0.1:' . $port);
define('DB_CHARSET', 'utf8mb4');
define('DB_COLLATE', '');
define('WP_HOME', 'https://quote-tests.invalid');
define('WP_SITEURL', WP_HOME);
define('DISABLE_WP_CRON', true);
define('WP_HTTP_BLOCK_EXTERNAL', true);
$_SERVER['HTTP_HOST'] = 'quote-tests.invalid';
$_SERVER['REQUEST_URI'] = '/';
$_SERVER['REMOTE_ADDR'] = '192.0.2.22';
$_SERVER['HTTPS'] = 'on';
$table_prefix = 'quote_qa_';
if ($argv[1] === 'install') {
    define('WP_INSTALLING', true);
}
require ABSPATH . 'wp-settings.php';

/* No requests or mail ever leave the fixture. */
add_filter('pre_http_request', function () {
    return new WP_Error('ci_request_blocked', 'Network disabled in the WordPress fixture.');
}, PHP_INT_MAX);
add_filter('pre_wp_mail', '__return_true');

if ($argv[1] === 'install') {
    require_once ABSPATH . 'wp-admin/includes/upgrade.php';
    wp_install('Quote fixtures', 'quote-test-admin', 'nobody@example.test', false, '', wp_generate_password(32));
    exit(0);
}
require_once ABSPATH . 'wp-admin/includes/plugin.php';
$error = activate_plugin('edgeuno-quotes/edgeuno-quotes.php');
if (is_wp_error($error)) {
    throw new RuntimeException($error->get_error_message());
}

function quote_check($condition, $message) {
    if (!$condition) {
        throw new RuntimeException($message);
    }
}
function api_request($method, $route, $body = null, $origin = 'https://edgeuno.github.io') {
    $request = new WP_REST_Request($method, '/edgeuno-quotes/v1/' . $route);
    $request->set_header('origin', $origin);
    if ($body !== null) {
        $request->set_header('content-type', 'application/json');
        $request->set_body(wp_json_encode($body));
    }
    return rest_do_request($request);
}
function status_is($response, $code, $message) {
    quote_check($response->get_status() === $code, $message . ' [expected ' . $code . ', received ' . $response->get_status() . ']');
}

$status = api_request('GET', 'status');
status_is($status, 200, 'Intake is available after activation');
quote_check($status->get_data()['accepting'] === true, 'Intake status must acknowledge readiness');

$quote = array(
    'requestId' => wp_generate_uuid4(),
    'firstName' => 'Fixture', 'lastName' => 'Buyer', 'email' => 'buyer@example.test',
    'company' => 'Example fixtures', 'phone' => '+55 11 5555 0100',
    'topic' => 'sales', 'product' => 'ip-transit', 'market' => 'Brazil', 'site' => 'GRU1',
    'location' => '', 'capacity' => '100G', 'commit' => '', 'details' => '',
    'language' => 'pt-BR', 'consent' => true, 'websiteTrap' => '',
);
$table = $wpdb->prefix . 'edgeuno_quotes';
$count = function () use ($wpdb, $table) {
    return (int) $wpdb->get_var("SELECT COUNT(*) FROM $table");
};
quote_check($count() === 0, 'Fixture must start empty');
status_is(api_request('POST', 'requests', $quote, 'https://unrelated.example'), 403, 'Unrelated origin is rejected');
status_is(api_request('POST', 'requests', array_merge($quote, array('consent' => false))), 422, 'Consent is required');
status_is(api_request('POST', 'requests', array_merge($quote, array('email' => 'invalid'))), 422, 'Contact address is required');
quote_check($count() === 0, 'Rejected requests cannot create leads');

$created = api_request('POST', 'requests', $quote);
status_is($created, 201, 'First request is accepted');
$receipt = $created->get_data();
quote_check($receipt['received'] === true && preg_match('/^E1Q-[A-F0-9]{16}$/D', $receipt['reference']) === 1, 'Server returns a reference');
quote_check($count() === 1, 'Exactly one durable record backs the reference');
$stored = $wpdb->get_row($wpdb->prepare("SELECT reference, payload FROM $table WHERE request_key=%s", $quote['requestId']));
quote_check($stored && $receipt['reference'] === $stored->reference, 'Receipt matches the stored record');
$payload = json_decode($stored->payload, true);
foreach (array('phone', 'product', 'market', 'site', 'capacity', 'language') as $name) {
    quote_check($payload[$name] === $quote[$name], 'Buyer selection preserved: ' . $name);
}

$replayed = api_request('POST', 'requests', $quote);
status_is($replayed, 200, 'A retried request is idempotent');
quote_check($replayed->get_data() === $receipt && $count() === 1, 'An identical retry returns the existing reference');
status_is(api_request('POST', 'requests', array_merge($quote, array('capacity' => '400G'))), 409, 'Conflicting replay fails');
quote_check($count() === 1, 'Conflicting replay does not overwrite or duplicate the original');
quote_check(wp_next_scheduled('edgeuno_quotes_process_soon') !== false, 'Accepted request schedules delivery');
status_is(api_request('GET', 'requests'), 404, 'No public lead list');

echo "Verified WordPress activation, REST validation, durable receipt, context and idempotency.\n";

/* Simulate a transport failure and recovery. All notifications are intercepted. */
$attempts = array();
add_filter('pre_wp_mail', function ($previous, $mail) use (&$attempts) {
    $attempts[] = $mail;
    return count($attempts) > 1;
}, 100, 2);
$delivery_row = function () use ($wpdb, $table, $quote) {
    return $wpdb->get_row($wpdb->prepare("SELECT mail_state,mail_attempts,mail_next,crm_state FROM $table WHERE request_key=%s", $quote['requestId']));
};
do_action('edgeuno_quotes_process_queue');
$first_attempt = $delivery_row();
quote_check($first_attempt->mail_state === 'pending' && (int) $first_attempt->mail_attempts === 1 && (int) $first_attempt->mail_next > time(), 'Temporary mail failure schedules a retry');
quote_check(count($attempts) === 1, 'Exactly one notification was attempted');
quote_check(strpos($attempts[0]['message'], $receipt['reference']) !== false, 'Team notification carries the receipt reference');
quote_check(strpos($attempts[0]['message'], 'GRU1') !== false && strpos($attempts[0]['message'], $quote['phone']) !== false, 'Team notification carries the brief and phone');
quote_check($first_attempt->crm_state === 'pending', 'Unconfigured CRM cannot be marked sent');
do_action('edgeuno_quotes_process_queue');
quote_check(count($attempts) === 1, 'Queue respects backoff');
$wpdb->update($table, array('mail_next' => time() - 1), array('request_key' => $quote['requestId']));
do_action('edgeuno_quotes_process_queue');
quote_check(count($attempts) === 2 && $delivery_row()->mail_state === 'sent', 'Recovered transport marks exactly one completed notification');
do_action('edgeuno_quotes_process_queue');
quote_check(count($attempts) === 2, 'Completed mail is not retried');
echo "Verified queued mail, retry backoff, recovery and outstanding CRM delivery.\n";

/* Confirm separate, valid inquiries with the same buyer email get separate references. */
for ($i = 2; $i <= 10; $i++) {
    $parallel_quote = array_merge($quote, array('requestId' => wp_generate_uuid4()));
    $result = api_request('POST', 'requests', $parallel_quote);
    status_is($result, 201, 'A new buyer inquiry is retained separately');
}
status_is(api_request('POST', 'requests', array_merge($quote, array('requestId' => wp_generate_uuid4()))), 429, 'Email quota limits additional new requests');
status_is(api_request('POST', 'requests', $quote), 200, 'Rate-limit exhaustion does not hide an existing receipt');
quote_check($count() === 10, 'Blocked request did not create a record');
echo "Verified email rate limits, distinct inquiries and replay after limit.\n";
