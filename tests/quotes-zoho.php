<?php
// Run with "php tests/quotes-zoho.php". The transport below never makes network requests.
if ( PHP_SAPI !== 'cli' ) { http_response_code( 404 ); exit; }
define( 'ABSPATH', __DIR__ );
class WP_Error {
    public $code, $data;
    public function __construct( $code, $message, $data = array() ) { $this->code = $code; $this->data = $data; }
    public function get_error_code() { return $this->code; }
    public function get_error_data() { return $this->data; }
}
function is_wp_error( $value ) { return $value instanceof WP_Error; }
function wp_json_encode( $value ) { return json_encode( $value ); }
function get_transient( $key ) { return $GLOBALS['cache'][ $key ] ?? false; }
function set_transient( $key, $value, $ttl ) { $GLOBALS['cache'][ $key ] = $value; }
function delete_transient( $key ) { unset( $GLOBALS['cache'][ $key ] ); }
function wp_remote_retrieve_response_code( $value ) { return $value[0]; }
function wp_remote_retrieve_body( $value ) { return json_encode( $value[1] ); }
function check( $condition, $label ) {
    if ( ! $condition ) { throw new RuntimeException( 'FAIL: ' . $label ); }
}
function wp_safe_remote_request( $url, $args ) {
    $step = array_shift( $GLOBALS['steps'] );
    check( $step !== null, 'unexpected HTTP call' );
    check( $url === $step[0], 'unexpected HTTP destination' );
    $GLOBALS['sent'][] = $args;
    return $step[1];
}
function wp_safe_remote_post( $url, $args ) { return wp_safe_remote_request( $url, $args ); }
function queue_response( $url, $status, $data ) { $GLOBALS['steps'][] = array( $url, array( $status, $data ) ); }
require __DIR__ . '/../integrations/wordpress/edgeuno-quotes/zoho.php';

$settings = array(
    'REGION' => 'US', 'CLIENT_ID' => 'test-client', 'CLIENT_SECRET' => 'test-secret', 'REFRESH_TOKEN' => 'test-refresh',
    'REFERENCE_FIELD' => 'EdgeUno_Quote_Reference', 'ASSIGNMENT_RULE_ID' => '1234',
);
foreach ( array_merge( array_keys( $settings ), array( 'ENVIRONMENT' ) ) as $key ) { putenv( 'EDGEUNO_ZOHO_' . $key ); }
check( edgeuno_quotes_zoho_status() === 'disabled', 'disabled without credentials' );
putenv( 'EDGEUNO_ZOHO_CLIENT_ID=stub' );
check( edgeuno_quotes_zoho_status() === 'incomplete', 'partial configuration' );
foreach ( $settings as $key => $value ) { putenv( 'EDGEUNO_ZOHO_' . $key . '=' . $value ); }
check( edgeuno_quotes_zoho_status() === 'ready', 'complete configuration' );
$auth = 'https://accounts.zoho.com/oauth/v2/token';
$api = 'https://www.zohoapis.com/crm/v8/';
$meta = $api . 'settings/fields?module=Leads';
$field = $settings['REFERENCE_FIELD'];
$field_meta = array( 'api_name' => $field, 'custom_field' => true, 'data_type' => 'text', 'unique' => array( 'case_sensitive' => false ) );
$token = array( 'access_token' => 'test-access', 'api_domain' => 'https://www.zohoapis.com', 'expires_in' => 3600 );
$ref = 'E1Q-12345678';
$lead = array( 'firstName' => 'Sample', 'lastName' => 'User', 'company' => 'Example', 'email' => 'test@example.invalid',
    'topic' => 'sales', 'phone' => '+1 202 555 0100', 'market' => 'Brazil', 'site' => 'GRU1', 'capacity' => '100G' );
$globals = array( 'cache', 'steps', 'sent' );
foreach ( $globals as $name ) { $GLOBALS[ $name ] = array(); }
queue_response( $auth, 200, $token );
queue_response( $meta, 200, array( 'fields' => array( $field_meta ) ) );
queue_response( $api . 'Leads', 201, array( 'data' => array( array(
    'status' => 'success', 'code' => 'SUCCESS', 'details' => array( 'id' => '1234' ),
) ) ) );
check( edgeuno_quotes_zoho_send( $ref, $lead ) === true, 'record acknowledgement' );
$inserted_record = json_decode( $GLOBALS['sent'][2]['body'], true );
check( $inserted_record['lar_id'] === '1234' && $inserted_record['data'][0][ $field ] === $ref, 'assignment and reference' );
check( $inserted_record['data'][0]['Phone'] === $lead['phone'] && strpos( $inserted_record['data'][0]['Description'], 'GRU1' ) !== false, 'phone and project details' );
$duplicate = array( 'data' => array( array( 'status' => 'error', 'code' => 'DUPLICATE_DATA',
    'details' => array( 'api_name' => $field, 'id' => '5678' ) ) ) );
queue_response( $api . 'Leads', 400, $duplicate );
queue_response( $api . 'Leads/5678?fields=' . $field, 200, array( 'data' => array( array( 'id' => '5678', $field => $ref ) ) ) );
check( edgeuno_quotes_zoho_send( $ref, $lead ) === true, 'verified duplicate of same reference' );
$duplicate['data'][0]['details']['api_name'] = 'Email';
queue_response( $api . 'Leads', 400, $duplicate );
queue_response( $api . 'Leads/5678?fields=' . $field, 200, array( 'data' => array( array( 'id' => '5678', $field => 'E1Q-OTHER' ) ) ) );
$failure = edgeuno_quotes_zoho_send( $ref, $lead );
check( is_wp_error( $failure ) && ! $failure->get_error_data()['retryable'], 'unrelated duplicate needs review' );
queue_response( $api . 'Leads', 207, array( 'data' => array( array( 'code' => 'INVALID_DATA', 'status' => 'error' ) ) ) );
check( is_wp_error( edgeuno_quotes_zoho_send( $ref, $lead ) ), 'multi-status response is not an acknowledgement' );
queue_response( $api . 'Leads', 429, array( 'code' => 'TOO_MANY_REQUESTS' ) );
$failure = edgeuno_quotes_zoho_send( $ref, $lead );
check( is_wp_error( $failure ) && $failure->get_error_data()['retryable'], 'rate limit retries' );
$GLOBALS['cache'] = array();
queue_response( $auth, 200, $token );
$field_meta['unique'] = array();
queue_response( $meta, 200, array( 'fields' => array( $field_meta ) ) );
check( edgeuno_quotes_zoho_send( $ref, $lead )->get_error_code() === 'edgeuno_zoho_reference_field', 'non-unique reference blocked before insert' );
$GLOBALS['cache'] = array();
$token['api_domain'] = 'https://other.example.invalid';
queue_response( $auth, 200, $token );
check( edgeuno_quotes_zoho_send( $ref, $lead )->get_error_code() === 'edgeuno_zoho_domain', 'unexpected OAuth destination blocked' );
check( ! $GLOBALS['steps'], 'all expected HTTP calls consumed' );
echo "PASS: configuration, receipt, assignment, optional phone, matching and conflicting duplicates, metadata, retry and regional domain checks.\n";
