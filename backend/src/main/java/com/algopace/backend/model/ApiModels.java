package com.algopace.backend.model;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import tools.jackson.databind.PropertyNamingStrategies;
import tools.jackson.databind.annotation.JsonNaming;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public final class ApiModels {
	private ApiModels() {
	}

	@JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
	public record Sheet(
			UUID id,
			UUID ownerId,
			String name,
			String description,
			String visibility,
			boolean isSystem,
			String systemKey,
			String archivedAt) {
	}

	@JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
	public record SheetModule(
			UUID id,
			UUID sheetId,
			String name,
			int sortOrder,
			String archivedAt) {
	}

	@JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
	public record SheetPermission(
			UUID sheetId,
			UUID userId,
			String userEmail,
			String permission) {
	}

	@JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
	public record GrantedPermission(UUID userId, String userEmail, String permission) {
	}

	@JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
	public record Question(
			String id,
			UUID sheetId,
			String archivedAt,
			String title,
			String topic,
			String difficulty,
			String question,
			String approach,
			String solution,
			String timeComplexity,
			String spaceComplexity,
			String sourcePath,
			String leetcodeSlug,
			String leetcodeUrl,
			int topicOrder,
			int sortOrder) {
	}

	@JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
	public record ProgressRow(
			UUID userId,
			String questionId,
			String status,
			int attempts,
			int confidence,
			String notes,
			LocalDate lastPracticed,
			List<LocalDate> practiceDates,
			LocalDate nextReview,
			String leetcodeSlug) {
	}

	@JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
	public record SettingsRow(int dailyGoal) {
	}

	@JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
	public record SheetInput(
			@NotBlank @Size(max = 100) String name,
			@Size(max = 2000) String description,
			@NotBlank @Pattern(regexp = "private|public") String visibility) {
	}

	public record ModuleInput(
			@NotBlank @Size(max = 100) String name,
			@Min(0) int sortOrder) {
	}

	@JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
	public record QuestionInput(
			@NotBlank @Size(max = 300) String title,
			@NotBlank @Size(max = 100) String topic,
			@NotBlank @Pattern(regexp = "Easy|Medium|Hard|Unrated") String difficulty,
			@NotNull @Size(max = 20000) String question,
			@NotNull @Size(max = 20000) String approach,
			@NotNull @Size(max = 50000) String solution,
			@NotNull @Size(max = 100) String timeComplexity,
			@NotNull @Size(max = 100) String spaceComplexity,
			@NotNull @Size(max = 500) String sourcePath,
			@NotNull @Size(max = 300) String leetcodeSlug,
			@NotNull @Size(max = 2000) String leetcodeUrl) {
	}

	public record GrantPermissionInput(
			@NotBlank @Email @Size(max = 320) String email,
			@NotBlank @Pattern(regexp = "viewer|editor|blocked") String permission) {
	}

	public record PracticeRecord(
			String id,
			String status,
			int attempts,
			int confidence,
			String notes,
			String lastPracticed,
			List<LocalDate> practiceDates,
			String nextReview,
			String leetcodeSlug) {
	}

	public record ProgressInput(
			@NotBlank @Pattern(regexp = "not-started|in-progress|solved|review") String status,
			@Min(0) int attempts,
			@Min(0) @Max(5) int confidence,
			@NotNull @Size(max = 10000) String notes,
			LocalDate lastPracticed,
			@NotNull List<LocalDate> practiceDates,
			LocalDate nextReview,
			@NotNull @Size(max = 300) String leetcodeSlug) {
	}

	public record CloudProgress(Map<String, PracticeRecord> records, int dailyGoal) {
	}

	public record DailyGoalInput(@Min(1) @Max(20) int dailyGoal) {
	}

	public record CurrentUser(UUID id, String email) {
	}

	public record SheetWorkspace(
			List<Sheet> sheets,
			Sheet sheet,
			List<SheetModule> modules,
			List<SheetPermission> permissions,
			List<Question> questions,
			Map<String, PracticeRecord> records,
			int dailyGoal,
			boolean isAdmin,
			boolean canEditSheet,
			boolean canManageSheet) {
	}
}
