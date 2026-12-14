package com.algopace.backend.api;

public class SupabaseUnavailableException extends RuntimeException {
	public SupabaseUnavailableException(String message) {
		super(message);
	}

	public SupabaseUnavailableException(String message, Throwable cause) {
		super(message, cause);
	}
}
