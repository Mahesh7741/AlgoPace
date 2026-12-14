package com.algopace.backend.client;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import com.algopace.backend.model.ApiModels.ProgressRow;
import tools.jackson.databind.ObjectMapper;

class SupabaseRestClientTest {
	@Test
	void forwardsTheUsersTokenToPostgrest() {
		UUID userId = UUID.fromString("520498df-e0f3-4f20-9d8b-724229944e74");
		RestClient.Builder builder = RestClient.builder()
				.baseUrl("https://example.supabase.co/rest/v1")
				.defaultHeader("apikey", "public-key");
		MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
		server.expect(requestTo("https://example.supabase.co/rest/v1/user_progress?user_id=eq." + userId))
				.andExpect(method(HttpMethod.GET))
				.andExpect(header("Authorization", "Bearer user-session-token"))
				.andExpect(header("apikey", "public-key"))
				.andRespond(withSuccess(
						"[{\"user_id\":\"" + userId + "\",\"question_id\":\"two-sum\",\"status\":\"solved\","
								+ "\"attempts\":2,\"confidence\":4,\"notes\":\"\",\"last_practiced\":\"2026-01-02\","
								+ "\"practice_dates\":[],\"next_review\":null,\"leetcode_slug\":null}]",
						MediaType.APPLICATION_JSON));

		var rows = new SupabaseRestClient(builder.build(), new ObjectMapper()).select(
				"user-session-token",
				"user_progress",
				Map.of("user_id", "eq." + userId),
				ProgressRow.class);

		assertThat(rows).hasSize(1);
		assertThat(rows.getFirst().questionId()).isEqualTo("two-sum");
		assertThat(rows.getFirst().status()).isEqualTo("solved");
		server.verify();
	}
}
