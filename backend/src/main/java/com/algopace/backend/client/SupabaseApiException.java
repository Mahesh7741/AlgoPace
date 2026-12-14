package com.algopace.backend.client;

public class SupabaseApiException extends RuntimeException {
	private final int status;

	public SupabaseApiException(int status, String message) {
		super(message);
		this.status = status;
	}

	public int status() {
		return status;
	}
}
