package com.algopace.backend.service;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import com.algopace.backend.client.SupabaseRestClient;
import com.algopace.backend.model.ApiModels.ModuleInput;
import com.algopace.backend.model.ApiModels.SheetModule;

@ExtendWith(MockitoExtension.class)
class SheetServiceTest {
	@Mock
	private SupabaseRestClient supabase;

	@InjectMocks
	private SheetService sheetService;

	@Test
	void refusesModuleWritesWhenSupabaseSaysTheUserCannotEdit() {
		UUID sheetId = UUID.randomUUID();
		when(supabase.rpcBoolean("user-token", "can_edit_sheet", Map.of("p_sheet_id", sheetId)))
				.thenReturn(false);

		assertThatThrownBy(() -> sheetService.createModule(
				"user-token",
				sheetId,
				new ModuleInput("Arrays", 0)))
				.isInstanceOf(AccessDeniedException.class);

		verify(supabase, never()).insert(
				anyString(),
				anyString(),
				any(),
				eq(SheetModule.class));
	}
}
