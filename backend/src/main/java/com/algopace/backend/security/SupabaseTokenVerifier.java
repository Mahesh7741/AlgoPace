package com.algopace.backend.security;

import java.util.Optional;
import java.util.UUID;

import org.springframework.http.HttpHeaders;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import com.algopace.backend.api.SupabaseUnavailableException;
import tools.jackson.databind.JsonNode;

public class SupabaseTokenVerifier {
	private final RestClient restClient;

	public SupabaseTokenVerifier(RestClient restClient) {
		this.restClient = restClient;
	}

	public Optional<SupabasePrincipal> verify(String accessToken) {
		try {
			JsonNode user = restClient.get()
					.uri("/user")
					.header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
					.retrieve()
					.body(JsonNode.class);
			if (user == null || user.get("id") == null || user.get("id").isNull()) {
				throw new SupabaseUnavailableException("Supabase Auth returned an invalid user response.");
			}
			String email = user.hasNonNull("email") ? user.get("email").asText() : null;
			return Optional.of(new SupabasePrincipal(UUID.fromString(user.get("id").asText()), email, accessToken));
		} catch (RestClientResponseException exception) {
			if (exception.getStatusCode().value() == 401 || exception.getStatusCode().value() == 403) {
				return Optional.empty();
			}
			throw new SupabaseUnavailableException("Supabase Auth could not verify the session.", exception);
		} catch (ResourceAccessException exception) {
			throw new SupabaseUnavailableException("Supabase Auth is temporarily unavailable.", exception);
		} catch (IllegalArgumentException exception) {
			throw new SupabaseUnavailableException("Supabase Auth returned an invalid user response.", exception);
		}
	}
}
