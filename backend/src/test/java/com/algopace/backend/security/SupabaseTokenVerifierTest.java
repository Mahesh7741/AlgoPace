package com.algopace.backend.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class SupabaseTokenVerifierTest {
	@Test
	void verifiesTheBearerTokenWithSupabaseAuth() {
		String userId = "520498df-e0f3-4f20-9d8b-724229944e74";
		RestClient.Builder builder = RestClient.builder()
				.baseUrl("https://example.supabase.co/auth/v1")
				.defaultHeader("apikey", "public-key");
		MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
		server.expect(requestTo("https://example.supabase.co/auth/v1/user"))
				.andExpect(method(HttpMethod.GET))
				.andExpect(header("Authorization", "Bearer user-session-token"))
				.andExpect(header("apikey", "public-key"))
				.andRespond(withSuccess(
						"{\"id\":\"" + userId + "\",\"email\":\"learner@example.com\"}",
						MediaType.APPLICATION_JSON));

		var verified = new SupabaseTokenVerifier(builder.build()).verify("user-session-token");

		assertThat(verified).contains(new SupabasePrincipal(
				UUID.fromString(userId),
				"learner@example.com",
				"user-session-token"));
		server.verify();
	}
}
