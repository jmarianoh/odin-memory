export type THttpMethod = 'GET' | 'POST' | 'DELETE' | 'PATCH' | 'PUT';
export type THttpStatusCode =
	// 2xx Success
	| 200 // OK
	| 201 // Created
	| 202 // Accepted
	| 204 // No Content
	| 206 // Partial Content
	| 207 // Multi-Status

	// 4xx Client Errors
	| 400 // Bad Request
	| 401 // Unauthorized
	| 403 // Forbidden
	| 404 // Not Found
	| 405 // Method Not Allowed
	| 429 // Too Many Requests

	// 5xx Server Errors
	| 500 // Internal Server Error
	| 501 // Not Implemented
	| 502 // Bad Gateway
	| 503 // Service Unavailable
	| 504 // Gateway Timeout
	| 507; // Insufficient Storage;

export enum EBackendResponseType {
	Success = 'E',
	TechError = 'T',
	OperationalError = 'N',
}
