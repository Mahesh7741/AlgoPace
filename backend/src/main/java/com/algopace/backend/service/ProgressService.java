package com.algopace.backend.service;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;

import com.algopace.backend.client.SupabaseRestClient;
import com.algopace.backend.model.ApiModels.CloudProgress;
import com.algopace.backend.model.ApiModels.DailyGoalInput;
import com.algopace.backend.model.ApiModels.PracticeRecord;
import com.algopace.backend.model.ApiModels.ProgressInput;
import com.algopace.backend.model.ApiModels.ProgressRow;
import com.algopace.backend.model.ApiModels.SettingsRow;

@Service
public class ProgressService {
	private final SupabaseRestClient supabase;

	public ProgressService(SupabaseRestClient supabase) {
		this.supabase = supabase;
	}

	public CloudProgress load(String token, UUID userId) {
		List<ProgressRow> rows = supabase.select(
				token,
				"user_progress",
				Map.of("user_id", "eq." + userId),
				ProgressRow.class);
		List<SettingsRow> settings = supabase.select(
				token,
				"user_settings",
				Map.of("user_id", "eq." + userId, "select", "daily_goal", "limit", "1"),
				SettingsRow.class);

		Map<String, PracticeRecord> records = new LinkedHashMap<>();
		for (ProgressRow row : rows) {
			records.put(row.questionId(), new PracticeRecord(
					row.questionId(),
					row.status(),
					row.attempts(),
					row.confidence(),
					row.notes() == null ? "" : row.notes(),
					row.lastPracticed() == null ? "" : row.lastPracticed().toString(),
					row.practiceDates() == null ? List.of() : row.practiceDates(),
					row.nextReview() == null ? "" : row.nextReview().toString(),
					row.leetcodeSlug() == null ? "" : row.leetcodeSlug()));
		}
		int dailyGoal = settings.isEmpty() ? 3 : settings.getFirst().dailyGoal();
		return new CloudProgress(records, dailyGoal);
	}

	public void save(String token, UUID userId, String questionId, ProgressInput input) {
		Map<String, Object> values = SupabaseRestClient.values(
				"user_id", userId,
				"question_id", questionId,
				"status", input.status(),
				"attempts", input.attempts(),
				"confidence", input.confidence(),
				"notes", input.notes(),
				"last_practiced", input.lastPracticed(),
				"practice_dates", input.practiceDates(),
				"next_review", input.nextReview(),
				"leetcode_slug", input.leetcodeSlug().isBlank() ? null : input.leetcodeSlug(),
				"updated_at", Instant.now().toString());
		supabase.upsert(
				token,
				"user_progress",
				Map.of("on_conflict", "user_id,question_id"),
				values);
	}

	public void saveDailyGoal(String token, UUID userId, DailyGoalInput input) {
		Map<String, Object> values = SupabaseRestClient.values(
				"user_id", userId,
				"daily_goal", input.dailyGoal(),
				"updated_at", Instant.now().toString());
		supabase.upsert(
				token,
				"user_settings",
				Map.of("on_conflict", "user_id"),
				values);
	}
}
