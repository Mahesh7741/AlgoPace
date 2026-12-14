package com.algopace.backend;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;

import tools.jackson.databind.ObjectMapper;
import com.algopace.backend.model.ApiModels.ProgressInput;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
		"algopace.supabase.url=https://example.supabase.co",
		"algopace.supabase.anon-key=test-publishable-key"
})
@AutoConfigureMockMvc
class AlgopaceBackendApplicationTests {
	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private ObjectMapper objectMapper;

	@Test
	void healthEndpointIsPublic() throws Exception {
		mockMvc.perform(get("/api/v1/health"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("ok"));
	}

	@Test
	void apiRequiresASupabaseSession() throws Exception {
		mockMvc.perform(get("/api/v1/sheets"))
				.andExpect(status().isUnauthorized())
				.andExpect(content().contentTypeCompatibleWith("application/json"))
				.andExpect(jsonPath("$.error").value("A valid Supabase access token is required."));
	}

	@Test
	void acceptsEmptyPracticeDatesFromTheExistingFrontend() throws Exception {
		ProgressInput input = objectMapper.readValue(
				"{\"status\":\"not-started\",\"attempts\":0,\"confidence\":0,\"notes\":\"\","
						+ "\"lastPracticed\":\"\",\"practiceDates\":[],\"nextReview\":\"\",\"leetcodeSlug\":\"\"}",
				ProgressInput.class);

		org.assertj.core.api.Assertions.assertThat(input.lastPracticed()).isNull();
		org.assertj.core.api.Assertions.assertThat(input.nextReview()).isNull();
	}
}
