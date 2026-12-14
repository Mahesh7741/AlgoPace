package com.algopace.backend.client;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.util.UriBuilder;

import com.algopace.backend.api.SupabaseUnavailableException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Component
public class SupabaseRestClient {
	private final RestClient restClient;
	private final ObjectMapper objectMapper;

	public SupabaseRestClient(
			@Qualifier("supabaseDataRestClient") RestClient restClient,
			ObjectMapper objectMapper) {
		this.restClient = restClient;
		this.objectMapper = objectMapper;
	}

	public <T> List<T> select(String token, String resource, Map<String, ?> query, Class<T> rowType) {
		JsonNode body = execute(() -> restClient.get()
				.uri(uriBuilder -> buildUri(uriBuilder, resource, query))
				.headers(headers -> headers.setBearerAuth(token))
				.retrieve()
				.body(JsonNode.class));
		if (body == null || !body.isArray()) {
			throw new SupabaseUnavailableException("Supabase returned an invalid database response.");
		}
		List<T> rows = new ArrayList<>(body.size());
		body.forEach(row -> rows.add(objectMapper.convertValue(row, rowType)));
		return rows;
	}

	public <T> List<T> insert(String token, String resource, Object values, Class<T> rowType) {
		return writeRows(token, resource, values, rowType, "return=representation");
	}

	public void upsert(String token, String resource, Map<String, ?> query, Object values) {
		execute(() -> restClient.post()
				.uri(uriBuilder -> buildUri(uriBuilder, resource, query))
				.headers(headers -> {
					headers.setBearerAuth(token);
					headers.set("Prefer", "resolution=merge-duplicates,return=minimal");
				})
				.body(values)
				.retrieve()
				.toBodilessEntity());
	}

	public <T> List<T> rpc(String token, String function, Object arguments, Class<T> rowType) {
		JsonNode body = execute(() -> restClient.post()
				.uri("/rpc/{function}", function)
				.headers(headers -> {
					headers.setBearerAuth(token);
					headers.set("Prefer", "return=representation");
				})
				.body(arguments)
				.retrieve()
				.body(JsonNode.class));
		if (body == null) {
			return List.of();
		}
		if (body.isArray()) {
			List<T> rows = new ArrayList<>(body.size());
			body.forEach(row -> rows.add(objectMapper.convertValue(row, rowType)));
			return rows;
		}
		return List.of(objectMapper.convertValue(body, rowType));
	}

	public boolean rpcBoolean(String token, String function, Object arguments) {
		JsonNode body = execute(() -> restClient.post()
				.uri("/rpc/{function}", function)
				.headers(headers -> headers.setBearerAuth(token))
				.body(arguments)
				.retrieve()
				.body(JsonNode.class));
		if (body == null || !body.isBoolean()) {
			throw new SupabaseUnavailableException("Supabase returned an invalid permission response.");
		}
		return body.booleanValue();
	}

	public void rpcVoid(String token, String function, Object arguments) {
		execute(() -> restClient.post()
				.uri("/rpc/{function}", function)
				.headers(headers -> {
					headers.setBearerAuth(token);
					headers.set("Prefer", "return=minimal");
				})
				.body(arguments)
				.retrieve()
				.toBodilessEntity());
	}

	public void patch(String token, String resource, Map<String, ?> query, Object values) {
		execute(() -> restClient.patch()
				.uri(uriBuilder -> buildUri(uriBuilder, resource, query))
				.headers(headers -> {
					headers.setBearerAuth(token);
					headers.set("Prefer", "return=minimal");
				})
				.body(values)
				.retrieve()
				.toBodilessEntity());
	}

	public void delete(String token, String resource, Map<String, ?> query) {
		execute(() -> restClient.delete()
				.uri(uriBuilder -> buildUri(uriBuilder, resource, query))
				.headers(headers -> headers.setBearerAuth(token))
				.retrieve()
				.toBodilessEntity());
	}

	private <T> List<T> writeRows(String token, String resource, Object values, Class<T> rowType, String prefer) {
		JsonNode body = execute(() -> restClient.post()
				.uri(uriBuilder -> buildUri(uriBuilder, resource, Map.of()))
				.headers(headers -> {
					headers.setBearerAuth(token);
					headers.set("Prefer", prefer);
				})
				.body(values)
				.retrieve()
				.body(JsonNode.class));
		if (body == null || !body.isArray()) {
			throw new SupabaseUnavailableException("Supabase returned an invalid database response.");
		}
		List<T> rows = new ArrayList<>(body.size());
		body.forEach(row -> rows.add(objectMapper.convertValue(row, rowType)));
		return rows;
	}

	private static java.net.URI buildUri(UriBuilder uriBuilder, String resource, Map<String, ?> query) {
		UriBuilder builder = uriBuilder.path("/" + resource);
		query.forEach((key, value) -> builder.queryParam(key, value));
		return builder.build();
	}

	private <T> T execute(Supplier<T> request) {
		try {
			return request.get();
		} catch (RestClientResponseException exception) {
			throw new SupabaseApiException(
					exception.getStatusCode().value(),
					extractMessage(exception.getResponseBodyAsString(StandardCharsets.UTF_8)));
		} catch (ResourceAccessException exception) {
			throw new SupabaseUnavailableException("Supabase is temporarily unavailable.", exception);
		}
	}

	private String extractMessage(String responseBody) {
		try {
			JsonNode error = objectMapper.readTree(responseBody);
			if (error != null && error.hasNonNull("message")) {
				return error.get("message").asText();
			}
		} catch (JacksonException exception) {
			return "Supabase rejected the database request.";
		}
		return "Supabase rejected the database request.";
	}

	public static Map<String, Object> values(Object... pairs) {
		if (pairs.length % 2 != 0) {
			throw new IllegalArgumentException("Values must be supplied as key-value pairs.");
		}
		Map<String, Object> values = new LinkedHashMap<>();
		for (int index = 0; index < pairs.length; index += 2) {
			values.put((String) pairs[index], pairs[index + 1]);
		}
		return values;
	}
}
