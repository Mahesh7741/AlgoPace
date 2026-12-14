package com.algopace.backend.api;

import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.http.converter.HttpMessageNotReadableException;

import com.algopace.backend.client.SupabaseApiException;

@RestControllerAdvice
public class ApiExceptionHandler {

	@ExceptionHandler(ResourceNotFoundException.class)
	ResponseEntity<Map<String, String>> notFound(ResourceNotFoundException exception) {
		return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", exception.getMessage()));
	}

	@ExceptionHandler(AccessDeniedException.class)
	ResponseEntity<Map<String, String>> forbidden(AccessDeniedException exception) {
		return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", exception.getMessage()));
	}

	@ExceptionHandler(SupabaseApiException.class)
	ResponseEntity<Map<String, String>> supabaseError(SupabaseApiException exception) {
		int status = exception.status() >= 500 ? HttpStatus.BAD_GATEWAY.value() : exception.status();
		return ResponseEntity.status(status).body(Map.of("error", exception.getMessage()));
	}

	@ExceptionHandler(SupabaseUnavailableException.class)
	ResponseEntity<Map<String, String>> supabaseUnavailable(SupabaseUnavailableException exception) {
		return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
				.body(Map.of("error", exception.getMessage()));
	}

	@ExceptionHandler(MethodArgumentNotValidException.class)
	ResponseEntity<Map<String, String>> invalidRequest(MethodArgumentNotValidException exception) {
		String message = exception.getBindingResult().getFieldErrors().stream()
				.findFirst()
				.map(error -> error.getField() + ": " + error.getDefaultMessage())
				.orElse("The request is invalid.");
		return ResponseEntity.badRequest().body(Map.of("error", message));
	}

	@ExceptionHandler(HttpMessageNotReadableException.class)
	ResponseEntity<Map<String, String>> unreadableRequest() {
		return ResponseEntity.badRequest().body(Map.of("error", "The request body is invalid."));
	}
}
