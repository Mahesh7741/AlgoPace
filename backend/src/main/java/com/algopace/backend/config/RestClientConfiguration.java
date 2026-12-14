package com.algopace.backend.config;

import java.time.Duration;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

@Configuration
@EnableConfigurationProperties(SupabaseProperties.class)
public class RestClientConfiguration {

	@Bean
	@Qualifier("supabaseAuthRestClient")
	RestClient supabaseAuthRestClient(SupabaseProperties properties) {
		return RestClient.builder()
				.baseUrl(trimTrailingSlash(properties.url()) + "/auth/v1")
				.defaultHeader("apikey", properties.anonKey())
				.requestFactory(requestFactory())
				.build();
	}

	@Bean
	@Qualifier("supabaseDataRestClient")
	RestClient supabaseDataRestClient(SupabaseProperties properties) {
		return RestClient.builder()
				.baseUrl(trimTrailingSlash(properties.url()) + "/rest/v1")
				.defaultHeader("apikey", properties.anonKey())
				.requestFactory(requestFactory())
				.build();
	}

	private static SimpleClientHttpRequestFactory requestFactory() {
		var factory = new SimpleClientHttpRequestFactory();
		factory.setConnectTimeout(Duration.ofSeconds(5));
		factory.setReadTimeout(Duration.ofSeconds(15));
		return factory;
	}

	private static String trimTrailingSlash(String value) {
		return value.replaceAll("/+$", "");
	}
}
