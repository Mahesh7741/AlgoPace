package com.algopace.backend.service;

import static com.algopace.backend.client.SupabaseRestClient.values;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.web.util.UriUtils;

import com.algopace.backend.api.ResourceNotFoundException;
import com.algopace.backend.client.SupabaseRestClient;
import com.algopace.backend.model.ApiModels.ModuleInput;
import com.algopace.backend.model.ApiModels.Question;
import com.algopace.backend.model.ApiModels.QuestionInput;
import com.algopace.backend.model.ApiModels.GrantedPermission;
import com.algopace.backend.model.ApiModels.Sheet;
import com.algopace.backend.model.ApiModels.SheetInput;
import com.algopace.backend.model.ApiModels.SheetModule;
import com.algopace.backend.model.ApiModels.SheetPermission;

@Service
public class SheetService {
	private static final String SHEET_COLUMNS = "id,owner_id,name,description,visibility,is_system,system_key,archived_at";
	private static final String MODULE_COLUMNS = "id,sheet_id,name,sort_order,archived_at";
	private static final String PERMISSION_COLUMNS = "sheet_id,user_id,user_email,permission";

	private final SupabaseRestClient supabase;

	public SheetService(SupabaseRestClient supabase) {
		this.supabase = supabase;
	}

	public List<Sheet> listSheets(String token) {
		return supabase.select(
				token,
				"sheets",
				Map.of("select", SHEET_COLUMNS, "order", "is_system.desc,name.asc"),
				Sheet.class);
	}

	public Sheet findSheet(String token, UUID sheetId) {
		List<Sheet> sheets = supabase.select(
				token,
				"sheets",
				Map.of("select", SHEET_COLUMNS, "id", "eq." + sheetId, "limit", "1"),
				Sheet.class);
		if (sheets.isEmpty()) {
			throw new ResourceNotFoundException("Sheet not found.");
		}
		return sheets.getFirst();
	}

	public List<SheetModule> listModules(String token, UUID sheetId, boolean includeArchived) {
		Map<String, Object> query = values(
				"select", MODULE_COLUMNS,
				"sheet_id", "eq." + sheetId,
				"order", "sort_order.asc,name.asc");
		if (!includeArchived) {
			query.put("archived_at", "is.null");
		}
		return supabase.select(token, "sheet_modules", query, SheetModule.class);
	}

	public List<Question> listQuestions(String token, UUID sheetId, boolean includeArchived) {
		Map<String, Object> query = values(
				"sheet_id", "eq." + sheetId,
				"order", "topic_order.asc,sort_order.asc");
		if (!includeArchived) {
			query.put("archived_at", "is.null");
		}
		return supabase.select(token, "questions", query, Question.class);
	}

	public List<SheetPermission> listUserPermissions(String token, UUID userId) {
		return supabase.select(
				token,
				"sheet_permissions",
				Map.of("select", PERMISSION_COLUMNS, "user_id", "eq." + userId, "order", "user_email.asc"),
				SheetPermission.class);
	}

	public List<SheetPermission> listSheetPermissions(String token, UUID sheetId) {
		requireManager(token, sheetId);
		return supabase.select(
				token,
				"sheet_permissions",
				Map.of("select", PERMISSION_COLUMNS, "sheet_id", "eq." + sheetId, "order", "user_email.asc"),
				SheetPermission.class);
	}

	public boolean isAdmin(String token) {
		return supabase.rpcBoolean(token, "is_admin", Map.of());
	}

	public boolean canEdit(String token, UUID sheetId) {
		return supabase.rpcBoolean(token, "can_edit_sheet", Map.of("p_sheet_id", sheetId));
	}

	public boolean canManage(String token, UUID sheetId) {
		return supabase.rpcBoolean(token, "can_manage_sheet", Map.of("p_sheet_id", sheetId));
	}

	public Sheet createSheet(String token, UUID ownerId, SheetInput input) {
		Map<String, Object> values = values(
				"owner_id", ownerId,
				"name", input.name().trim(),
				"description", input.description() == null ? "" : input.description().trim(),
				"visibility", input.visibility());
		return first(supabase.insert(token, "sheets", values, Sheet.class), "Sheet creation returned no row.");
	}

	public void updateSheet(String token, UUID sheetId, SheetInput input) {
		requireManager(token, sheetId);
		supabase.patch(
				token,
				"sheets",
				Map.of("id", "eq." + sheetId),
				values(
						"name", input.name().trim(),
						"description", input.description() == null ? "" : input.description().trim(),
						"visibility", input.visibility(),
						"updated_at", Instant.now().toString()));
	}

	public SheetModule createModule(String token, UUID sheetId, ModuleInput input) {
		requireEditor(token, sheetId);
		Map<String, Object> row = values(
				"sheet_id", sheetId,
				"name", input.name().trim(),
				"sort_order", input.sortOrder());
		return first(supabase.insert(token, "sheet_modules", row, SheetModule.class), "Module creation returned no row.");
	}

	public void updateModule(String token, UUID sheetId, UUID moduleId, ModuleInput input) {
		requireEditor(token, sheetId);
		supabase.rpcVoid(
				token,
				"update_sheet_module",
				values(
						"p_module_id", moduleId,
						"p_name", input.name().trim(),
						"p_sort_order", input.sortOrder()));
	}

	public void archiveModule(String token, UUID sheetId, UUID moduleId, boolean archived) {
		requireEditor(token, sheetId);
		supabase.patch(
				token,
				"sheet_modules",
				Map.of("id", "eq." + moduleId, "sheet_id", "eq." + sheetId),
				values("archived_at", archived ? Instant.now().toString() : null, "updated_at", Instant.now().toString()));
	}

	public void createQuestion(String token, UUID sheetId, int topicOrder, QuestionInput input) {
		requireEditor(token, sheetId);
		int nextSortOrder = nextSortOrder(token, sheetId, input.topic().trim(), null);
		Map<String, Object> row = questionValues(input, topicOrder, nextSortOrder);
		row.put("id", UUID.randomUUID().toString());
		row.put("sheet_id", sheetId);
		supabase.insert(token, "questions", row, Question.class);
	}

	public void updateQuestion(String token, UUID sheetId, String questionId, int topicOrder, QuestionInput input) {
		requireEditor(token, sheetId);
		List<Question> currentRows = supabase.select(
				token,
				"questions",
				Map.of(
						"select", "id,topic,sort_order",
						"id", "eq." + questionId,
						"sheet_id", "eq." + sheetId,
						"limit", "1"),
				Question.class);
		if (currentRows.isEmpty()) {
			throw new ResourceNotFoundException("Question not found.");
		}
		Question current = currentRows.getFirst();
		int sortOrder = current.topic().equals(input.topic().trim())
				? current.sortOrder()
				: nextSortOrder(token, sheetId, input.topic().trim(), questionId);
		Map<String, Object> values = questionValues(input, topicOrder, sortOrder);
		values.put("updated_at", Instant.now().toString());
		supabase.patch(
				token,
				"questions",
				Map.of("id", "eq." + questionId, "sheet_id", "eq." + sheetId),
				values);
	}

	public void archiveQuestion(String token, UUID sheetId, String questionId, boolean archived) {
		requireEditor(token, sheetId);
		supabase.patch(
				token,
				"questions",
				Map.of("id", "eq." + questionId, "sheet_id", "eq." + sheetId),
				values("archived_at", archived ? Instant.now().toString() : null, "updated_at", Instant.now().toString()));
	}

	public List<SheetPermission> grantPermission(String token, UUID sheetId, String email, String permission) {
		requireManager(token, sheetId);
		return supabase.rpc(
				token,
				"grant_sheet_access",
				values("p_sheet_id", sheetId, "p_email", email.trim(), "p_permission", permission),
				GrantedPermission.class)
				.stream()
				.map(grant -> new SheetPermission(sheetId, grant.userId(), grant.userEmail(), grant.permission()))
				.toList();
	}

	public void revokePermission(String token, UUID sheetId, UUID userId) {
		requireManager(token, sheetId);
		supabase.delete(
				token,
				"sheet_permissions",
				Map.of("sheet_id", "eq." + sheetId, "user_id", "eq." + userId));
	}

	private void requireEditor(String token, UUID sheetId) {
		if (!canEdit(token, sheetId)) {
			throw new AccessDeniedException("You do not have permission to edit this sheet.");
		}
	}

	private void requireManager(String token, UUID sheetId) {
		if (!canManage(token, sheetId)) {
			throw new AccessDeniedException("Only the sheet owner can manage this sheet.");
		}
	}

	private int nextSortOrder(String token, UUID sheetId, String topic, String excludedQuestionId) {
		Map<String, Object> query = values(
				"select", "sort_order",
				"sheet_id", "eq." + sheetId,
				"topic", "eq." + topic,
				"order", "sort_order.desc",
				"limit", "1");
		if (excludedQuestionId != null) {
			query.put("id", "neq." + excludedQuestionId);
		}
		List<Question> rows = supabase.select(token, "questions", query, Question.class);
		return rows.isEmpty() ? 0 : rows.getFirst().sortOrder() + 1;
	}

	private static Map<String, Object> questionValues(QuestionInput input, int topicOrder, int sortOrder) {
		String title = input.title().trim();
		String sourcePath = input.sourcePath().trim().isEmpty() ? "User-created question" : input.sourcePath().trim();
		String leetcodeUrl = input.leetcodeUrl().trim();
		if (leetcodeUrl.isEmpty()) {
			leetcodeUrl = "https://leetcode.com/problemset/?search="
					+ UriUtils.encodeQueryParam(title, StandardCharsets.UTF_8);
		}
		return values(
				"title", title,
				"topic", input.topic().trim(),
				"difficulty", input.difficulty(),
				"question", input.question(),
				"approach", input.approach(),
				"solution", input.solution(),
				"time_complexity", input.timeComplexity(),
				"space_complexity", input.spaceComplexity(),
				"source_path", sourcePath,
				"leetcode_slug", input.leetcodeSlug().trim(),
				"leetcode_url", leetcodeUrl,
				"topic_order", topicOrder,
				"sort_order", sortOrder);
	}

	private static <T> T first(List<T> rows, String message) {
		if (rows.isEmpty()) {
			throw new IllegalStateException(message);
		}
		return rows.getFirst();
	}
}
